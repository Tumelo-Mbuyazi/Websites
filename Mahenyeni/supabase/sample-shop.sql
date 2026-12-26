-- Optional example data for a fresh development store after scripts 01 to 09.
-- Do not run this on a live store. The rates and estimates are provisional.
begin;

do $check$
begin
  if exists (select 1 from mahenyeni.orders)
    or exists (select 1 from mahenyeni.store_settings where revision <> 0 or config <> '{}'::jsonb)
    or exists (select 1 from mahenyeni.products where price is not null or revision <> 1)
  then
    raise exception 'Sample data requires an untouched development database';
  end if;
end;
$check$;

update mahenyeni.products as p
set price = sample.price, revision = revision + 1, updated_at = now()
from (values
    (1, 149.00),
    (2, 899.00),
    (3, 249.00),
    (4, 179.00),
    (5, 149.00),
    (6, 349.00),
    (7, 49.00),
    (8, 449.00),
    (9, 249.00),
    (10, 299.00),
    (11, 2599.00),
    (12, 249.00),
    (13, 699.00),
    (14, 499.00),
    (15, 449.00),
    (16, 149.00),
    (17, 25.00),
    (18, 349.00),
    (19, 149.00),
    (20, 1099.00),
    (21, 299.00),
    (22, 199.00),
    (23, 89.00),
    (24, 1299.00),
    (25, 599.00),
    (26, 249.00),
    (27, 899.00),
    (28, 649.00),
    (29, 199.00),
    (30, 129.00),
    (32, 449.00),
    (33, 119.00),
    (34, 299.00),
    (35, 89.00),
    (36, 299.00),
    (37, 399.00)
) as sample(id, price)
where p.id = sample.id and p.price is null;

-- This draft listing stays out of the catalogue.
update mahenyeni.products
set hidden = true, revision = revision + 1, updated_at = now()
where id = 38;

update mahenyeni.store_settings
set config = jsonb_build_object('shipping', '{
  "zones": {},
  "methods": [
    {
      "id": "bob-standard",
      "eta": "2–5 working days",
      "fee": "89",
      "kind": "standard",
      "name": "Via Bob Go",
      "active": true
    },
    {
      "id": "tcg-standard",
      "eta": "2–4 working days",
      "fee": "99",
      "kind": "standard",
      "name": "The Courier Guy",
      "active": true
    },
    {
      "id": "bob-express",
      "eta": "1–2 working days",
      "fee": "149",
      "kind": "express",
      "name": "Via Bob Go",
      "active": true
    },
    {
      "id": "tcg-express",
      "eta": "1–2 working days",
      "fee": "159",
      "kind": "express",
      "name": "The Courier Guy",
      "active": true
    },
    {
      "id": "collect",
      "eta": "Confirm the time and location with us before travelling.",
      "fee": "0",
      "kind": "collection",
      "name": "Collect from Mahenyeni",
      "active": true
    }
  ],
  "freeFrom": "1000"
}'::jsonb),
    revision = revision + 1, updated_at = now()
where singleton and revision = 0;

commit;
