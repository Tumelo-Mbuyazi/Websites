-- Owner-managed storefront configuration. Inventory rows keep stable department IDs.
begin;

create table mahenyeni.store_settings (
  singleton boolean primary key default true check (singleton),
  revision integer not null default 0,
  config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table mahenyeni.store_settings enable row level security;
create policy block_browser_settings on mahenyeni.store_settings
  as restrictive for all to anon, authenticated using (false) with check (false);
revoke all on mahenyeni.store_settings from public, anon, authenticated;
grant select, update on mahenyeni.store_settings to service_role;
grant insert, update on mahenyeni.departments to service_role;
insert into mahenyeni.store_settings default values;

-- The existing authenticated catalogue gateway can check handover without
-- forwarding the browser identity or storing any account details.
grant usage on schema store_access to service_role;
grant execute on function store_access.current_permission() to service_role;

create function public.mahenyeni_preview()
returns boolean language sql stable security invoker set search_path = '' as $$
  select store_access.current_permission() = 'unassigned'
$$;

create function public.mahenyeni_settings()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'revision', revision,
    'config', config,
    'names', (select jsonb_agg(d.name order by d.id) from mahenyeni.departments d)
  )
  from mahenyeni.store_settings where singleton
$$;

-- One atomic edit covers the settings and any added or renamed departments.
create function public.mahenyeni_configure(expected integer, settings jsonb)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  update mahenyeni.store_settings
  set config = settings, revision = revision + 1, updated_at = now()
  where singleton and revision = expected;
  if not found then return false; end if;

  if jsonb_array_length(settings->'categories') < (select count(*) from mahenyeni.departments)
    then raise exception 'Cannot remove existing category IDs'; end if;

  -- Free old names inside this transaction so two categories can exchange names.
  update mahenyeni.departments set name = '__changing_' || id || '_' || gen_random_uuid();
  insert into mahenyeni.departments(id,name)
    select (n-1)::smallint, category->>'name'
    from jsonb_array_elements(settings->'categories') with ordinality as entries(category,n)
    on conflict (id) do update set name = excluded.name;
  return true;
end;
$$;

revoke all on function public.mahenyeni_preview(), public.mahenyeni_settings(),
  public.mahenyeni_configure(integer,jsonb) from public, anon, authenticated;
grant execute on function public.mahenyeni_preview(), public.mahenyeni_settings(),
  public.mahenyeni_configure(integer,jsonb) to service_role;

commit;
