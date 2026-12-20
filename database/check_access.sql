-- Run as project administrator. All fixtures are rolled back.
begin;
insert into auth.users(id) values ('00000000-1111-4000-8000-000000000001'),('00000000-1111-4000-8000-000000000002'),('00000000-1111-4000-8000-000000000003');
set local role authenticated;
set local request.jwt.claim.sub='00000000-1111-4000-8000-000000000001';
insert into public.jobs(title,area,type,budget,description) values('Fixture','Example','Cleaning',150,'Test only');
insert into public.bookmarks(app,item) values ('food','steak');
insert into public.enquiries(body) values ('Fixture');
set local request.jwt.claim.sub='00000000-1111-4000-8000-000000000002';
do $$ begin
 if exists(select from public.bookmarks) or exists(select from public.enquiries) then raise exception 'Private rows disclosed'; end if;
 delete from public.jobs where title='Fixture';
 if found then raise exception 'Unauthorized delete'; end if;
end $$;
insert into public.applications(job,message) select id,'Test' from public.jobs where owner='00000000-1111-4000-8000-000000000001';
set local request.jwt.claim.sub='00000000-1111-4000-8000-000000000003';
do $$ begin
 if exists(select from public.applications) then raise exception 'Application visible to third party'; end if;
end $$;
set local request.jwt.claim.sub='00000000-1111-4000-8000-000000000001';
do $$ begin
 if (select count(*) from public.applications)<>1 then raise exception 'Owner cannot see application'; end if;
end $$;
set local role anon;
select sum(tickets) as visible_tickets,sum(late) as late_tickets,has_table_privilege('anon','public.jobs','SELECT') as guest_job_access from public.queue_metrics;
rollback;
