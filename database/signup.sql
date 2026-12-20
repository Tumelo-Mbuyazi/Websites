create schema if not exists portfolio_private;
revoke all on schema portfolio_private from public,anon,authenticated;
create table portfolio_private.quota(slot timestamptz primary key, attempts int not null);
alter table portfolio_private.quota enable row level security;
create function portfolio_private.allow_registration() returns boolean
language plpgsql security invoker set search_path='' as $$
declare total int;
begin
  delete from portfolio_private.quota where slot<now()-interval '2 days';
  insert into portfolio_private.quota as q values(date_trunc('hour',now()),1)
  on conflict(slot) do update set attempts=q.attempts+1 returning attempts into total;
  return total<=40;
end $$;
create function public.allow_registration() returns boolean language sql security invoker set search_path=''
as $$select portfolio_private.allow_registration()$$;
revoke all on function public.allow_registration(),portfolio_private.allow_registration() from public,anon,authenticated;
grant usage on schema portfolio_private to service_role;
grant all on portfolio_private.quota to service_role;
grant execute on function public.allow_registration(),portfolio_private.allow_registration() to service_role;
