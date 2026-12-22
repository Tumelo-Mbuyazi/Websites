-- Preserve the chosen service on the order even if the shop edits its rates later.
-- Existing orders keep their original amounts and have no service snapshot.
begin;
alter table mahenyeni.orders add column if not exists shipping jsonb;

CREATE OR REPLACE FUNCTION public.mahenyeni_orders(op text, payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  o mahenyeni.orders%rowtype;
  p mahenyeni.products%rowtype;
  cfg jsonb;
  settings_version integer;
  service jsonb;
  kind text;
  subtotal numeric := 0;
  free_from numeric;
  province text := payload->'customer'->>'province';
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
  -- The overview needs only four counts, even on a large order ledger.
  if op='summary' then
    return (select jsonb_build_object(
      'requested', count(*) filter (where status='requested'),
      'confirmed', count(*) filter (where status='confirmed'),
      'processing', count(*) filter (where status='processing'),
      'shipped', count(*) filter (where status='shipped'))
      from mahenyeni.orders);
  end if;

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
    select config,revision into cfg,settings_version
      from mahenyeni.store_settings where singleton for share;
    quote_needed := false;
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
      subtotal := subtotal + amount * (line->>'qty')::int;
      cart := cart || jsonb_build_object('id',p.id,'name',p.name,'label',variant,
        'qty',(line->>'qty')::int,'price',amount);
    end loop;

    -- The browser reports the fee it showed. Only store data determines the charge.
    if cfg ? 'shipping' then
      if settings_version is distinct from (payload->>'revision')::int then
        raise exception 'Delivery options changed. Reload the shop and review your bag.';
      end if;
      if payload->>'method' = 'quote' then
        service := '{"id":"quote","kind":"quote","name":"Custom delivery","eta":"By arrangement"}'::jsonb;
      else
        select m into service from jsonb_array_elements(cfg->'shipping'->'methods') m
          where m->>'id'=payload->>'method' and (m->>'active')::boolean;
      end if;
      kind := service->>'kind';
      if service is null or kind is distinct from payload->>'kind' then
        raise exception 'Choose an available delivery option.';
      end if;
      o.shipping := jsonb_build_object('id',service->>'id','name',service->>'name',
        'kind',kind,'eta',service->>'eta');
      o.delivery := (service->>'fee')::numeric;
      if kind in ('standard','express') then
        o.delivery := o.delivery + coalesce((cfg->'shipping'->'zones'->>province)::numeric,0);
      end if;
      if kind='standard' then
        free_from := nullif(cfg->'shipping'->>'freeFrom','')::numeric;
        if subtotal >= free_from then o.delivery := 0; end if;
        if quote_needed and free_from is not null then
          o.shipping := o.shipping || jsonb_build_object('freeFrom',free_from);
        end if;
      end if;
    else
      -- A shop can retain its original single fee until it sets up services.
      if payload ? 'method' then raise exception 'Reload the store to review delivery.'; end if;
      o.delivery := nullif(cfg->>'deliveryFee','')::numeric;
    end if;
    if o.delivery is distinct from (payload->>'delivery')::numeric then
      raise exception 'Delivery charges changed. Reload the shop to review the new fee.';
    end if;
    quote_needed := quote_needed or o.delivery is null;

    cart := mahenyeni.adjust_order_stock(cart,case when quote_needed then 'check' else 'reserve' end);
    next_state := case when quote_needed then 'requested' else 'confirmed' end;
    insert into mahenyeni.orders(ticket,customer,items,delivery,status,shipping)
      values(code,payload->'customer',cart,o.delivery,next_state,o.shipping) returning * into o;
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
    -- Apply the original free-delivery offer once all unit prices are known.
    if o.shipping ? 'freeFrom' then
      select sum((i->>'price')::numeric*(i->>'qty')::int)
        into subtotal from jsonb_array_elements(o.items) i;
      if subtotal >= (o.shipping->>'freeFrom')::numeric then o.delivery := 0; end if;
    end if;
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
    if next_state='shipped' and coalesce(o.shipping->>'kind','') <> 'collection' then
      o.tracking := coalesce(payload->>'tracking','');
    end if;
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
