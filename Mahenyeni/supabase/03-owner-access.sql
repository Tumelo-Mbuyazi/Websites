-- One store owner. Public sign-up, profile fields and email domains grant no privileges.
begin;

create schema if not exists store_access;
revoke all on schema store_access from public;
grant usage on schema store_access to anon, authenticated;

-- Deleting the account leaves a locked slot. It cannot reactivate preview access.
create table if not exists store_access.owner (
  singleton boolean primary key default true check (singleton),
  user_id uuid unique references auth.users(id) on delete set null,
  assigned_at timestamptz not null default now()
);

alter table store_access.owner enable row level security;
create policy block_direct_owner_access on store_access.owner
  as restrictive for all to anon, authenticated using (false) with check (false);
revoke all on store_access.owner from public, anon, authenticated;

-- Only this private, parameterless check reads the protected Auth tables.
-- The caller cannot supply a user ID or choose which session to inspect.
create or replace function store_access.current_permission()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when not exists (select 1 from store_access.owner) then 'unassigned'
    when exists (
      select 1
      from store_access.owner as o
      join auth.users as u on u.id = o.user_id
      join auth.sessions as s on s.user_id = u.id
      where u.id = auth.uid()
        and s.id::text = (auth.jwt() ->> 'session_id')
        and (s.not_after is null or s.not_after > now())
        and u.email_confirmed_at is not null
        and u.deleted_at is null
        and (u.banned_until is null or u.banned_until < now())
    ) then 'owner'
    else 'denied'
  end
$$;

revoke all on function store_access.current_permission() from public, anon, authenticated;
grant execute on function store_access.current_permission() to anon, authenticated;

-- PostgREST validates the access token before this check. No account details leave SQL.
create or replace function public.mahenyeni_admin_state()
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select store_access.current_permission()
$$;

revoke all on function public.mahenyeni_admin_state() from public, anon, authenticated;
grant execute on function public.mahenyeni_admin_state() to anon, authenticated;

commit;
