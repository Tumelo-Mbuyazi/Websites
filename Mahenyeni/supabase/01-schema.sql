-- Run in the intended Supabase project before switching the server.
begin;

create schema if not exists mahenyeni;
revoke all on schema mahenyeni from public, anon, authenticated;
grant usage on schema mahenyeni to service_role;

create table if not exists mahenyeni.departments (
  id smallint primary key,
  name text not null unique
);

create table if not exists mahenyeni.products (
  id bigint primary key check(id>0 and id<=9007199254740991),
  department_id smallint not null references mahenyeni.departments(id),
  name text not null check(length(trim(name)) between 1 and 80),
  product_type text not null,
  notes text not null default '',
  price numeric(9,2) check(price>=0),
  stock integer check(stock>=0),
  hidden boolean not null default false,
  collection text not null default '',
  photo text not null default '',
  revision integer not null default 1,
  updated_at timestamptz not null default now()
);

create table if not exists mahenyeni.variants (
  id bigint generated always as identity primary key,
  product_id bigint not null references mahenyeni.products(id) on delete cascade,
  label text not null check(length(trim(label)) between 1 and 100),
  price numeric(9,2) check(price>=0),
  stock integer check(stock>=0),
  position integer not null,
  unique(product_id,label)
);

create table if not exists mahenyeni.gallery (
  product_id bigint not null references mahenyeni.products(id) on delete cascade,
  position integer not null,
  photo text not null,
  primary key(product_id,position)
);

alter table mahenyeni.variants add column if not exists active boolean not null default true;
alter table mahenyeni.gallery add column if not exists active boolean not null default true;
create index if not exists products_department_idx on mahenyeni.products(department_id);

-- Only the store backend reads and writes this private schema.
alter table mahenyeni.departments enable row level security;
alter table mahenyeni.products enable row level security;
alter table mahenyeni.variants enable row level security;
alter table mahenyeni.gallery enable row level security;
grant select on mahenyeni.departments to service_role;
grant select,insert,update on mahenyeni.products to service_role;
grant select,insert,update,delete on mahenyeni.gallery,mahenyeni.variants to service_role;
grant usage on all sequences in schema mahenyeni to service_role;

-- With a product ID, fetch just that listing for editing. Otherwise return the full shop.
create or replace function public.mahenyeni_catalogue(wanted bigint default null)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'revision', p.revision,
        'name', p.name,
        'dept', p.department_id,
        'type', p.product_type,
        'notes', p.notes,
        'collection', p.collection,
        'hidden', p.hidden,
        'image', p.photo,
        'price', coalesce(p.price::text, ''),
        'stock', coalesce(p.stock::text, ''),
        'gallery', coalesce((
          select jsonb_agg(g.photo order by g.position)
          from mahenyeni.gallery g
          where g.product_id = p.id and g.active
        ), '[]'::jsonb),
        'variants', coalesce((
          select jsonb_agg(
            jsonb_build_object(
              'label', v.label,
              'price', coalesce(v.price::text, ''),
              'stock', coalesce(v.stock::text, '')
            ) order by v.position
          )
          from mahenyeni.variants v
          where v.product_id = p.id and v.active
        ), '[]'::jsonb)
      ) order by p.id desc
    ), '[]'::jsonb
  )
  from mahenyeni.products p
  where wanted is null or p.id = wanted
$$;

-- Save the product and its options and photos together in one transaction.
create or replace function public.mahenyeni_save(pid bigint, expected integer, item jsonb)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  -- A revision of zero means this is a new listing.
  if expected = 0 then
    insert into mahenyeni.products(id, department_id, name, product_type)
    values(pid, (item->>'dept')::smallint, item->>'name', item->>'type')
    on conflict(id) do nothing;

    if not found then
      return false;
    end if;
  end if;

  -- An existing listing must still have the revision the owner first opened.
  update mahenyeni.products set
    department_id = (item->>'dept')::smallint,
    name = item->>'name',
    product_type = item->>'type',
    price = nullif(item->>'price', '')::numeric,
    stock = nullif(item->>'stock', '')::integer,
    notes = coalesce(item->>'notes', ''),
    hidden = coalesce((item->>'hidden')::boolean, false),
    collection = coalesce(item->>'collection', ''),
    photo = coalesce(item->>'image', ''),
    revision = expected + 1,
    updated_at = now()
  where id = pid and (expected = 0 or revision = expected);

  if not found then
    return false;
  end if;

  -- Keep the submitted display order and retire options left out of the edit.
  update mahenyeni.variants set active = false where product_id = pid and active;

  insert into mahenyeni.variants(product_id, label, price, stock, position)
  select pid, v->>'label', nullif(v->>'price', '')::numeric, nullif(v->>'stock', '')::integer, n
  from jsonb_array_elements(item->'variants') with ordinality as x(v, n)
  on conflict(product_id, label) do update set
    price = excluded.price,
    stock = excluded.stock,
    position = excluded.position,
    active = true;

  -- Gallery photos are identified by their position within the product.
  update mahenyeni.gallery set active = false where product_id = pid and active;

  insert into mahenyeni.gallery(product_id, position, photo)
  select pid, n, url
  from jsonb_array_elements_text(item->'gallery') with ordinality as x(url, n)
  on conflict(product_id, position) do update set
    photo = excluded.photo,
    active = true;

  return true;
end $$;

revoke all on function
  public.mahenyeni_catalogue(bigint),
  public.mahenyeni_save(bigint, integer, jsonb)
from public, anon, authenticated;

grant execute on function
  public.mahenyeni_catalogue(bigint),
  public.mahenyeni_save(bigint, integer, jsonb)
to service_role;

commit;
