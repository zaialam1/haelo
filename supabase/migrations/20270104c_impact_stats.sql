-- Aggregate, read-only numbers for the private /impact dashboard.
-- Adds one function. No tables or rows change.
-- p_exclude holds emails or user ids. In an email, * matches any text.
create or replace function public.impact_stats(p_exclude text[])
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with excluded as (
    select
      lower(trim(e)) as entry,
      replace(replace(replace(replace(lower(trim(e)), '\', '\\'), '%', '\%'), '_', '\_'), '*', '%') as pattern
    from unnest(coalesce(p_exclude, '{}'::text[])) as e
    where trim(e) <> ''
  ),
  members as (
    select u.id, (u.email_confirmed_at at time zone 'America/Los_Angeles')::date as joined
    from auth.users u
    where coalesce(u.is_anonymous, false) = false
      and u.email_confirmed_at is not null
      and u.deleted_at is null
      and coalesce(u.raw_app_meta_data ->> 'halo_test', '') <> 'true'
      and not exists (
        select 1 from excluded x
        where x.entry = u.id::text or lower(u.email) like x.pattern
      )
  ),
  done as (
    select s.user_id, s.planet
    from public.sessions s
    join members m on m.id = s.user_id
    where s.status = 'completed'
  ),
  days as (
    select d::date as day
    from generate_series(
      (select min(joined) from members)::timestamp,
      greatest((now() at time zone 'America/Los_Angeles')::date, (select max(joined) from members))::timestamp,
      interval '1 day'
    ) d
  ),
  growth as (
    select days.day, count(m.id) as added, sum(count(m.id)) over (order by days.day) as total
    from days left join members m on m.joined = days.day
    group by days.day
  )
  select jsonb_build_object(
    'users', (select count(*) from members),
    'activeUsers', (select count(distinct user_id) from done),
    'sessions', (select count(*) from done),
    'growth', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'added', added, 'total', total) order by day) from growth), '[]'::jsonb),
    'planets', coalesce((select jsonb_object_agg(planet, n) from (select planet, count(*) as n from done group by planet) p), '{}'::jsonb),
    'updatedAt', now()
  );
$$;

revoke all on function public.impact_stats(text[]) from public, anon, authenticated;
grant execute on function public.impact_stats(text[]) to service_role;
