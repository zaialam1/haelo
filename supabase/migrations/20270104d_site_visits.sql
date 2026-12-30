-- Anonymous visit totals: one number per day. No identifiers, IPs, or pages.
create table if not exists public.site_visit_counts (
  day date primary key,
  visits integer not null default 0 check (visits >= 0)
);
alter table public.site_visit_counts enable row level security;
revoke all on table public.site_visit_counts from public, anon, authenticated;
grant select, insert, update on table public.site_visit_counts to service_role;

-- Marks the day counting began.
insert into public.site_visit_counts (day) values ((now() at time zone 'America/Los_Angeles')::date)
on conflict (day) do nothing;

create or replace function public.record_site_visit()
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.site_visit_counts as c (day, visits)
  values ((now() at time zone 'America/Los_Angeles')::date, 1)
  on conflict (day) do update set visits = c.visits + 1;
$$;

create or replace function public.site_visit_stats()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('visits', coalesce(sum(visits), 0), 'visitsSince', min(day))
  from public.site_visit_counts;
$$;

revoke all on function public.record_site_visit() from public, anon, authenticated;
revoke all on function public.site_visit_stats() from public, anon, authenticated;
grant execute on function public.record_site_visit() to service_role;
grant execute on function public.site_visit_stats() to service_role;
