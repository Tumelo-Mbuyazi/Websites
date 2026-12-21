-- MANUAL FIRST HANDOVER ONLY. This is not a migration.
-- After inviting the intended owner, verify BOTH fields in Supabase Auth.
-- Replace the two placeholders below before running this in the SQL Editor.
-- The store owner is tied to a Supabase user ID, never to a signup order.
-- The preview dashboard stops working as soon as this transaction commits.
begin;

do $$
declare
  intended_email text := 'replace-with-confirmed-address@example.invalid';
  intended_id uuid := '00000000-0000-0000-0000-000000000000';
begin
  insert into store_access.owner (user_id)
  select id from auth.users
  where id = intended_id
    and lower(email) = lower(trim(intended_email))
    and deleted_at is null
    and invited_at is not null
    and intended_id <> '00000000-0000-0000-0000-000000000000';

  if not found then
    raise exception 'Check the invited user ID and email. No owner assigned.';
  end if;
end;
$$;

commit;
