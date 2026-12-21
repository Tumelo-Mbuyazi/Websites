-- Keep guest capabilities, addresses and the order ledger private to the server.
begin;

create table mahenyeni.orders (
  number text primary key default ('MH-' || upper(left(replace(gen_random_uuid()::text,'-',''),12))),
  ticket uuid not null unique,
  customer jsonb not null,
  items jsonb not null,
  delivery numeric(12,2) check (delivery >= 0),
  total numeric(15,2),
  status text not null check (status in
    ('requested','quoted','confirmed','processing','shipped','delivered','cancelled')),
  history jsonb not null default '[]',
  tracking text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index orders_newest on mahenyeni.orders(created_at desc);
alter table mahenyeni.orders enable row level security;
create policy no_browser_orders on mahenyeni.orders as restrictive
  for all to anon, authenticated using (false) with check (false);
revoke all on mahenyeni.orders from public, anon, authenticated;
grant select, insert, update on mahenyeni.orders to service_role;

-- Lock in product order. Only restore quantities tracked at confirmation.
CREATE OR REPLACE FUNCTION mahenyeni.adjust_order_stock(lines jsonb, action text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  entry record;
  line jsonb;
  p mahenyeni.products%rowtype;
  v mahenyeni.variants%rowtype;
  units integer;
  qty integer;
  opt text;
  delta integer;
  cfg jsonb;
begin
  select config into cfg from mahenyeni.store_settings where singleton;
  for entry in
    select value, ordinality from jsonb_array_elements(lines) with ordinality
    order by (value->>'id')::bigint, value->>'label'
  loop
    line := entry.value;
    qty := (line->>'qty')::integer;
    opt := line->>'label';
    select * into strict p from mahenyeni.products where id=(line->>'id')::bigint for update;
    if action <> 'restore' and (p.hidden or
       coalesce((cfg->'categories'->(p.department_id::int)->>'hidden')::boolean,false)) then
      raise exception 'An item is no longer available.';
    end if;

    if action='restore' and not (line->>'tracked')::boolean then continue; end if;
    if opt <> '' then
      select * into v from mahenyeni.variants
        where product_id=p.id and label=opt for update;
      if not found or (not v.active and action<>'restore') then
        raise exception 'A product option changed. Please contact the store.';
      end if;
      units := v.stock;
    else
      if exists (select 1 from mahenyeni.variants where product_id=p.id and active) then
        raise exception 'The product options changed. Please contact the store.';
      end if;
      units := p.stock;
    end if;

    if action<>'restore' and units < qty then
      raise exception 'Not enough stock for %. Review the quantity.',p.name;
    end if;
    if action='check' then continue; end if;
    if action='reserve' then
      lines := jsonb_set(lines,array[(entry.ordinality-1)::text,'tracked'],to_jsonb(units is not null));
    end if;
    if units is null then continue; end if;

    delta := case when action='restore' then qty else -qty end;
    if opt<>'' then
      update mahenyeni.variants set stock=stock+delta where id=v.id;
      select case when count(stock)=count(*) then sum(stock) end into units
        from mahenyeni.variants where product_id=p.id and active;
    else
      units := units+delta;
    end if;
    update mahenyeni.products set stock=units, revision=revision+1, updated_at=now() where id=p.id;
  end loop;
  return lines;
end;
$function$;
revoke all on function mahenyeni.adjust_order_stock(jsonb,text) from public,anon,authenticated;
grant execute on function mahenyeni.adjust_order_stock(jsonb,text) to service_role;

-- All transitions are atomic, including the initial order and any stock updates.
CREATE OR REPLACE FUNCTION public.mahenyeni_orders(op text, payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  o mahenyeni.orders%rowtype;
  p mahenyeni.products%rowtype;
  cfg jsonb;
  cart jsonb := '[]';
  line jsonb;
  variant text;
  amount numeric;
  discount integer;
  quote_needed boolean;
  next_state text;
  idx integer;
  code uuid;
  is_admin boolean := op in ('list','quote','advance','void');
begin
  if op='list' then
    return jsonb_build_object('orders',coalesce((
      select jsonb_agg(to_jsonb(t)-'ticket' order by t.created_at desc)
      from mahenyeni.orders t
    ), '[]'::jsonb));
  end if;

  if is_admin then
    select * into o from mahenyeni.orders where number=payload->>'number' for update;
  else
    code := (payload->>'ticket')::uuid;
    if op='checkout' then
      -- Serialise retries using the same checkout ID, including concurrent taps.
      perform pg_advisory_xact_lock(hashtextextended(code::text, 0));
    end if;
    select * into o from mahenyeni.orders where ticket=code for update;
  end if;

  if op='checkout' and o.number is null then
    if jsonb_array_length(payload->'items') not between 1 and 50 then
      raise exception 'Please review the items in your bag.';
    end if;
    select config into cfg from mahenyeni.store_settings where singleton for share;
    o.delivery := nullif(cfg->>'deliveryFee','')::numeric;
    if o.delivery is distinct from (payload->>'delivery')::numeric then
      raise exception 'Delivery charges changed. Reload the shop to review the new fee.';
    end if;
    quote_needed := o.delivery is null;
    for line in select value from jsonb_array_elements(payload->'items')
        order by (value->>'id')::bigint, value->>'label'
    loop
      select * into p from mahenyeni.products where id=(line->>'id')::bigint for update;
      if not found or p.hidden or (line->>'qty')::int not between 1 and 999 then
        raise exception 'An item or quantity is unavailable.';
      end if;
      variant := line->>'label';
      amount := p.price;
      if variant<>'' then
        select coalesce(v.price,p.price) into amount from mahenyeni.variants v
          where product_id=p.id and label=variant and active;
        if not found then raise exception 'An option is no longer available.'; end if;
      end if;

      -- Match the storefront rule. Discounts never stack. Round each unit to cents.
      select coalesce(max((offer->>'percent')::int),0) into discount
      from jsonb_array_elements(cfg->'offers') offer
      where (offer->>'active')::boolean and (
        offer->>'scope'='all' or
        (offer->>'scope'='category' and (offer->>'target')::bigint=p.department_id) or
        (offer->>'scope'='product' and (offer->>'target')::bigint=p.id)
      );
      amount := round(amount * (100-discount) / 100,2);
      if amount is distinct from (line->>'price')::numeric then
        raise exception 'A price changed. Reload the shop and review your bag.';
      end if;
      quote_needed := quote_needed or amount is null;
      cart := cart || jsonb_build_object('id',p.id,'name',p.name,'label',variant,
        'qty',(line->>'qty')::int,'price',amount);
    end loop;

    cart := mahenyeni.adjust_order_stock(cart,case when quote_needed then 'check' else 'reserve' end);
    next_state := case when quote_needed then 'requested' else 'confirmed' end;
    insert into mahenyeni.orders(ticket,customer,items,delivery,status)
      values(code,payload->'customer',cart,o.delivery,next_state) returning * into o;
  elsif o.number is null then
    raise exception 'Order not found. Check the private order code.';
  elsif op in ('track','checkout') then
    return to_jsonb(o)-'customer'-'ticket';
  elsif op='quote' and o.status='requested' then
    for idx in 0..jsonb_array_length(o.items)-1 loop
      if o.items->idx->>'price' is null then
        amount := (payload->'prices'->>idx)::numeric;
        if amount is null or amount<0 then raise exception 'Enter every missing price.'; end if;
        o.items := jsonb_set(o.items,array[idx::text,'price'],to_jsonb(round(amount,2)));
      end if;
    end loop;
    o.delivery := coalesce(o.delivery,(payload->>'delivery')::numeric);
    if o.delivery is null or o.delivery<0 then raise exception 'Enter the delivery fee.'; end if;
    next_state := 'quoted';
  elsif op='accept' and o.status='quoted' then
    o.items := mahenyeni.adjust_order_stock(o.items,'reserve');
    next_state := 'confirmed';
  elsif op in ('cancel','void') and (o.status in ('requested','quoted','confirmed')
      or (op='void' and o.status='processing')) then
    if o.status in ('confirmed','processing') then
      o.items := mahenyeni.adjust_order_stock(o.items,'restore');
    end if;
    next_state := 'cancelled';
  elsif op='advance' and o.status=payload->>'expected' and o.status in ('confirmed','processing','shipped') then
    next_state := case o.status when 'confirmed' then 'processing'
      when 'processing' then 'shipped' else 'delivered' end;
    if next_state='shipped' then o.tracking := coalesce(payload->>'tracking',''); end if;
  else
    raise exception 'This order has changed. Refresh the order to continue.';
  end if;

  if next_state in ('quoted','confirmed') then
    select o.delivery+sum((i->>'price')::numeric*(i->>'qty')::int)
      into o.total from jsonb_array_elements(o.items) i;
  end if;
  update mahenyeni.orders set items=o.items, delivery=o.delivery,total=o.total,
    status=next_state, tracking=o.tracking,updated_at=now(),
    history=o.history||jsonb_build_object('status',next_state,'at',now())
    where number=o.number returning * into o;
  return to_jsonb(o)-'customer'-'ticket';
exception when raise_exception then
  -- Changes inside the block roll back together on stock or status conflicts.
  return jsonb_build_object('error',sqlerrm);
end;
$function$;
revoke all on function public.mahenyeni_orders(text,jsonb) from public,anon,authenticated;
grant execute on function public.mahenyeni_orders(text,jsonb) to service_role;
commit;
