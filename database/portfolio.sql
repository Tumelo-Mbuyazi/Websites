-- Supabase Auth owns identities. The browser only receives a publishable key.
create table public.bookmarks (
  owner uuid default auth.uid() references auth.users on delete cascade,
  app text not null,
  item text not null,
  primary key(owner,app,item),
  check ((app='dogs' and item in ('Buddy','Max','Luna')) or
         (app='food' and item in ('chicken','muffins','tomato','steak','lasagna','spinach')))
);
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check(length(trim(title)) between 1 and 70),
  area text not null check(length(trim(area)) between 1 and 45),
  type text not null check(type in ('Plumbing','Electrical','Cleaning','Painting','Gardening','Repairs','Other')),
  budget integer not null check(budget between 1 and 1000000),
  description text not null check(length(trim(description)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index jobs_owner on public.jobs(owner);
create table public.applications (
  job uuid references public.jobs on delete cascade,
  applicant uuid default auth.uid() references auth.users on delete cascade,
  message text not null check(length(trim(message)) between 1 and 300),
  primary key(job,applicant)
);
create index by_applicant on public.applications(applicant);
create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  body text not null check(length(trim(body)) between 1 and 650),
  created_at timestamptz not null default now()
);
create index enquiries_owner on public.enquiries(owner);
alter table public.jobs enable row level security;
alter table public.applications enable row level security;
alter table public.bookmarks enable row level security;
alter table public.enquiries enable row level security;
revoke all on public.jobs,public.applications,public.bookmarks,public.enquiries from public,anon,authenticated;
grant select,delete on public.jobs,public.applications,public.bookmarks,public.enquiries to authenticated;
grant insert(title,area,type,budget,description) on public.jobs to authenticated;
grant insert(job,message) on public.applications to authenticated;
grant insert(app,item) on public.bookmarks to authenticated;
grant insert(body) on public.enquiries to authenticated;
create policy private_saves on public.bookmarks to authenticated using(owner=(select auth.uid())) with check(owner=(select auth.uid()));
create policy private_drafts on public.enquiries to authenticated using(owner=(select auth.uid())) with check(owner=(select auth.uid()));
create policy read_jobs on public.jobs for select to authenticated using(true);
create policy post_jobs on public.jobs for insert to authenticated with check(owner=(select auth.uid()));
create policy remove_posts on public.jobs for delete to authenticated using(owner=(select auth.uid()));
create policy apply_to_others on public.applications for insert to authenticated with check(
 applicant=(select auth.uid()) and exists(select 1 from public.jobs j where j.id=job and j.owner<>(select auth.uid())));
create policy read_application on public.applications for select to authenticated using(
 applicant=(select auth.uid()) or exists(select 1 from public.jobs j where j.id=job and j.owner=(select auth.uid())));
create policy withdraw on public.applications for delete to authenticated using(applicant=(select auth.uid()));

-- Synthetic support queue for QueueLens. Deterministic across rebuilds.
create table public.support_samples (
  ticket integer primary key, week integer not null, category text not null,
  minutes integer not null, target integer not null
);
insert into public.support_samples
select i,1+(i-1)/30,(array['Network','Software','Hardware','Access'])[1+i%4],
  6+(i*37+i/9*11)%95+(case when i%4=0 then 26 else 0 end),
  (array[90,90,120,60])[1+i%4]
from generate_series(1,360) i;
alter table public.support_samples enable row level security;
revoke all on public.support_samples from public,anon,authenticated;
grant select on public.support_samples to anon,authenticated;
create policy demo_read on public.support_samples for select to anon,authenticated using(true);
create view public.queue_metrics with (security_invoker=true) as
 select week,category,count(*) as tickets,sum(minutes) as total_minutes,
 count(*) filter(where minutes>target) as late
 from public.support_samples group by week,category;
revoke all on public.queue_metrics from public,anon,authenticated;
grant select on public.queue_metrics to anon,authenticated;
