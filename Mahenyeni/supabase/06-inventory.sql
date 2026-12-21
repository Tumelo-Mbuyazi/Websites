-- All supplier data, costs and stock events are owner-only. Keep them out
-- of the shopper catalogue, even when the owner is also browsing the store.
begin;

create table mahenyeni.partners (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('brand','supplier')),
  name text not null check (length(trim(name)) between 1 and 80),
  contact text not null default '',
  email text not null default '',
  phone text not null default '',
  notes text not null default '',
  revision integer not null default 1
);
create unique index partner_names on mahenyeni.partners(kind, lower(trim(name)));

create table mahenyeni.product_details (
  product_id bigint primary key references mahenyeni.products(id) on delete cascade,
  brand bigint references mahenyeni.partners(id),
  supplier bigint references mahenyeni.partners(id),
  unit_cost numeric(9,2) check (unit_cost >= 0),
  threshold integer check (threshold between 0 and 999999)
);
create index details_brand on mahenyeni.product_details(brand);
create index details_supplier on mahenyeni.product_details(supplier);

-- Snapshot the name and supplier so removal or renaming cannot rewrite history.
-- NULL is an untracked quantity. Zero is a known empty balance.
create table mahenyeni.stock_movements (
  id bigint generated always as identity primary key,
  happened_at timestamptz not null default now(),
  product_id bigint not null,
  product text not null,
  label text not null,
  reason text not null check(reason in
    ('opening','edit','receive','remove','count','reserve','restore','delete')),
  previous integer,
  balance integer,
  unit_cost numeric(9,2),
  supplier text,
  note text not null default ''
);
create index movement_product on mahenyeni.stock_movements(product_id,id desc);
create index active_order_items on mahenyeni.orders using gin(items jsonb_path_ops)
  where status not in ('cancelled','delivered');

alter table mahenyeni.partners enable row level security;
alter table mahenyeni.product_details enable row level security;
alter table mahenyeni.stock_movements enable row level security;
create policy private_partners on mahenyeni.partners as restrictive
  for all to anon,authenticated using(false) with check(false);
create policy private_details on mahenyeni.product_details as restrictive
  for all to anon,authenticated using(false) with check(false);
create policy private_movements on mahenyeni.stock_movements as restrictive
  for all to anon,authenticated using(false) with check(false);

revoke all on mahenyeni.partners, mahenyeni.product_details,
  mahenyeni.stock_movements from public,anon,authenticated;
grant select, insert, update, delete on mahenyeni.partners, mahenyeni.product_details to service_role;
grant select, insert on mahenyeni.stock_movements to service_role;
grant delete on mahenyeni.products to service_role;
grant usage on sequence mahenyeni.partners_id_seq, mahenyeni.stock_movements_id_seq to service_role;

-- Active options are the stock lines. Never count the product total twice.
create function mahenyeni.balances(pid bigint)
returns table(label text, units integer) language sql stable security invoker set search_path='' as $$
  select v.label,v.stock from mahenyeni.variants v where v.product_id=pid and v.active
  union all
  select '',p.stock from mahenyeni.products p where p.id=pid and not exists (
    select 1 from mahenyeni.variants v where v.product_id=p.id and v.active
  )
$$;

insert into mahenyeni.stock_movements(product_id,product,label,reason,balance)
select p.id,p.name,b.label,'opening',b.units from mahenyeni.products p
cross join lateral mahenyeni.balances(p.id) b where b.units is not null;

-- Do not let a rerun of the starter data recreate a deleted product ID.
create function mahenyeni.prevent_reuse()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
  if exists(select 1 from mahenyeni.stock_movements
            where product_id=new.id and reason='delete') then return null; end if;
  return new;
end;
$$;
create trigger retired_product_id before insert on mahenyeni.products
for each row execute function mahenyeni.prevent_reuse();

-- The order RPC updates history once per transition, after adjusting stock.
-- Its transaction commits the inventory change and the journal together.
create function mahenyeni.log_order_stock()
returns trigger language plpgsql security invoker set search_path='' as $$
declare
  item jsonb;
  operation text;
  units integer;
  pid bigint;
begin
  if new.status='confirmed' and (old.status='quoted' or old.history='[]'::jsonb) then
    operation:='reserve';
  elsif new.status='cancelled' and old.status in ('confirmed','processing') then
    operation:='restore';
  else return new;
  end if;
  for item in select value from jsonb_array_elements(new.items) loop
    if (item->>'tracked')::boolean is not true then continue; end if;
    pid:=(item->>'id')::bigint;
    select b.units into units from mahenyeni.balances(pid) b where b.label=item->>'label';
    insert into mahenyeni.stock_movements
      (product_id,product,label,reason,previous,balance,unit_cost,supplier,note)
    select pid,item->>'name',item->>'label',operation,
      units + (case when operation='reserve' then 1 else -1 end)*(item->>'qty')::int,
      units,d.unit_cost,s.name,new.number
    from mahenyeni.products p left join mahenyeni.product_details d on d.product_id=p.id
    left join mahenyeni.partners s on s.id=d.supplier where p.id=pid;
  end loop;
  return new;
end;
$$;
create trigger journal_orders after update of status on mahenyeni.orders
for each row execute function mahenyeni.log_order_stock();

-- Reuse the tested catalogue writer. Compare its before and after balances
-- once, ignoring the temporary deactivation used to reorder options.
alter function public.mahenyeni_save(bigint,integer,jsonb) set schema mahenyeni;
create function public.mahenyeni_save(pid bigint, expected integer, item jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
declare
  old_lines jsonb;
  bid bigint;
  sid bigint;
begin
  perform 1 from mahenyeni.products where id=pid for update;
  select coalesce(jsonb_agg(b),'[]') into old_lines from mahenyeni.balances(pid) b;
  if not mahenyeni.mahenyeni_save(pid,expected,item) then return false; end if;

  -- Keep open orders cancellable and quote options available for acceptance.
  if exists(
    select 1 from mahenyeni.orders o cross join lateral jsonb_array_elements(o.items) i
    where o.status not in ('cancelled','delivered')
      and o.items @> jsonb_build_array(jsonb_build_object('id',pid))
      and (i->>'id')::bigint=pid and not exists (
        select 1 from mahenyeni.balances(pid) b
        where b.label=i->>'label' and (b.units is not null or (i->>'tracked')::boolean is not true)
      )
  ) then raise exception 'Open orders still use this stock option.'; end if;

  if item ? 'unitCost' then
    bid:=nullif(item->>'brand','')::bigint;
    sid:=nullif(item->>'supplier','')::bigint;
    if (bid is not null and not exists(select 1 from mahenyeni.partners where id=bid and kind='brand'))
      or (sid is not null and not exists(select 1 from mahenyeni.partners where id=sid and kind='supplier'))
      then raise exception 'Brand or supplier no longer available.'; end if;
    insert into mahenyeni.product_details(product_id,brand,supplier,unit_cost,threshold)
      values(pid,bid,sid,nullif(item->>'unitCost','')::numeric,nullif(item->>'threshold','')::integer)
    on conflict(product_id) do update set brand=excluded.brand,supplier=excluded.supplier,
      unit_cost=excluded.unit_cost,threshold=excluded.threshold;
  end if;

  insert into mahenyeni.stock_movements(product_id,product,label,reason,previous,balance,unit_cost,supplier)
  select pid,item->>'name',coalesce(n.label,o.label),
    case when expected=0 then 'opening' else 'edit' end,o.units,n.units,d.unit_cost,s.name
  from jsonb_to_recordset(old_lines) o(label text,units integer)
  full join mahenyeni.balances(pid) n on n.label=o.label
  left join mahenyeni.product_details d on d.product_id=pid
  left join mahenyeni.partners s on s.id=d.supplier
  where n.units is distinct from o.units;
  return true;
exception when raise_exception or foreign_key_violation then
  return false;
end;
$$;

create function public.mahenyeni_inventory(op text,payload jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  pid bigint := (payload->>'id')::bigint;
  expected integer := (payload->>'revision')::integer;
  p mahenyeni.products%rowtype;
  kind_name text:=payload->>'kind';
  opt text:=payload->>'label';
  units integer;
  final_units integer;
  quantity integer;
  new_cost numeric;
  cfg jsonb;
  offers jsonb;
begin
  if op='list' then
    return jsonb_build_object(
      'partners',coalesce((select jsonb_agg(t order by lower(t.name)) from mahenyeni.partners t),'[]'),
      'details',coalesce((select jsonb_agg(t) from mahenyeni.product_details t),'[]'));
  elsif op='history' then
    return jsonb_build_object('entries',coalesce((
      select jsonb_agg(t order by t.id desc) from mahenyeni.stock_movements t
      where pid is null or t.product_id=pid
    ),'[]'));
  elsif op in ('partner','unlink') then
    if kind_name not in ('brand','supplier') then raise exception 'Invalid directory.'; end if;
    if op='unlink' then
      delete from mahenyeni.partners where id=pid and revision=expected and kind=kind_name;
    elsif pid=0 then
      insert into mahenyeni.partners(kind,name,contact,email,phone,notes)
      values(kind_name,payload->>'name',payload->>'contact',payload->>'email',
             payload->>'phone',payload->>'notes');
    else
      update mahenyeni.partners set name=payload->>'name',contact=payload->>'contact',
        email=payload->>'email',phone=payload->>'phone',notes=payload->>'notes',revision=revision+1
      where id=pid and kind=kind_name and revision=expected;
    end if;
    if not found then raise exception 'This entry changed. Refresh before editing.'; end if;
    return jsonb_build_object('saved',true);
  end if;

  -- Match the checkout lock order. Check revisions after acquiring the lock.
  if op='delete' then
    select config into cfg from mahenyeni.store_settings where singleton for update;
  end if;
  select * into p from mahenyeni.products where id=pid for update;
  if not found or p.revision<>expected then
    raise exception 'Product changed. Refresh before trying again.';
  end if;
  if op='delete' then
    if p.name is distinct from payload->>'name' then raise exception 'Check the product name.'; end if;
    if exists(select 1 from mahenyeni.orders where status not in ('cancelled','delivered')
        and items @> jsonb_build_array(jsonb_build_object('id',pid))) then
      raise exception 'An open order or quote still uses this product. Hide it or resolve the order first.';
    end if;

    insert into mahenyeni.stock_movements(product_id,product,label,reason,previous,unit_cost,supplier,note)
    select pid,p.name,b.label,'delete',b.units,d.unit_cost,s.name,'Product deleted'
    from mahenyeni.balances(pid) b
    left join mahenyeni.product_details d on d.product_id=pid
    left join mahenyeni.partners s on s.id=d.supplier;

    -- Discard discounts which target only this listing.
    select coalesce(jsonb_agg(o order by n),'[]') into offers
    from jsonb_array_elements(cfg->'offers') with ordinality as entries(o,n)
    where not (o->>'scope'='product' and (o->>'target')::bigint=pid);
    if cfg ? 'offers' and offers<>cfg->'offers' then
      update mahenyeni.store_settings set config=jsonb_set(cfg,'{offers}',offers),
        revision=revision+1,updated_at=now() where singleton;
    end if;
    delete from mahenyeni.products where id=pid;
    return jsonb_build_object('saved',true);
  end if;

  if op not in ('receive','count','remove') then raise exception 'Choose a stock operation.'; end if;
  select b.units into units from mahenyeni.balances(pid) b where b.label=opt;
  if not found then raise exception 'Option changed. Refresh your inventory.'; end if;
  quantity:=(payload->>'quantity')::int;
  if quantity is null or quantity not between 0 and 999999 or (quantity=0 and op<>'count') then
    raise exception 'Check the quantity.';
  end if;
  if units is null and op<>'count' then raise exception 'Set an opening count first.'; end if;
  final_units:=case op when 'count' then quantity when 'receive' then units+quantity else units-quantity end;
  if final_units not between 0 and 999999 then raise exception 'Result must be between 0 and 999999 units.'; end if;
  if op='receive' then
    new_cost:=nullif(payload->>'unitCost','')::numeric;
    if new_cost is not null then
      insert into mahenyeni.product_details(product_id,unit_cost) values(pid,new_cost)
      on conflict(product_id) do update set unit_cost=excluded.unit_cost;
    end if;
  end if;
  if opt<>'' then
    update mahenyeni.variants set stock=final_units where product_id=pid and label=opt and active;
  end if;
  update mahenyeni.products set stock=case when opt='' then final_units else (
    select case when count(v.stock)=count(*) then sum(v.stock)::integer end
    from mahenyeni.variants v where v.product_id=pid and v.active
  ) end,revision=revision+1,updated_at=now() where id=pid;

  insert into mahenyeni.stock_movements(product_id,product,label,reason,previous,balance,unit_cost,supplier,note)
  select pid,p.name,opt,op,units,final_units,d.unit_cost,s.name,coalesce(payload->>'note','')
  from mahenyeni.products t left join mahenyeni.product_details d on d.product_id=t.id
  left join mahenyeni.partners s on s.id=d.supplier where t.id=pid;
  return jsonb_build_object('saved',true);
exception
  when raise_exception then return jsonb_build_object('error',sqlerrm);
  when unique_violation then return jsonb_build_object('error','This name is already in use.');
  when foreign_key_violation then return jsonb_build_object('error','Reassign the linked products first.');
end;
$$;

revoke all on function mahenyeni.prevent_reuse(), mahenyeni.log_order_stock(),
  mahenyeni.balances(bigint), public.mahenyeni_save(bigint,integer,jsonb),
  public.mahenyeni_inventory(text,jsonb) from public,anon,authenticated;
grant execute on function mahenyeni.prevent_reuse(), mahenyeni.log_order_stock(),
  mahenyeni.balances(bigint), public.mahenyeni_save(bigint,integer,jsonb),
  public.mahenyeni_inventory(text,jsonb) to service_role;
commit;
