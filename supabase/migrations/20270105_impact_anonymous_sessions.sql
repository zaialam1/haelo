-- Keep an all-time anonymous session count after guest recordings are removed.
-- Counts stay aggregate only. No user ids, transcripts, or audio.
-- Historical guest recordings are included from leftover audio whose owner
-- was already removed. Guest accounts can start at most 3 sessions.

create table if not exists public.impact_anonymous_session_counts (
  id boolean primary key default true check (id),
  sessions integer not null default 0 check (sessions >= 0)
);

alter table public.impact_anonymous_session_counts enable row level security;
revoke all on table public.impact_anonymous_session_counts from public, anon, authenticated;
grant select, insert, update on table public.impact_anonymous_session_counts to service_role;

insert into public.impact_anonymous_session_counts (id, sessions)
select true, (
  select count(*)::int
  from public.sessions s
  join auth.users u on u.id = s.user_id
  where s.status = 'completed'
    and coalesce(u.is_anonymous, false)
    and coalesce(u.raw_app_meta_data ->> 'halo_test', '') <> 'true'
) + (
  with leftover as (
    select o.path_tokens[1] as owner_id, o.path_tokens[2] as session_id
    from storage.objects o
    where o.bucket_id = 'reflections-audio'
      and coalesce(o.is_delete_marker, false) = false
      and o.path_tokens[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      and o.path_tokens[2] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      and not exists (
        select 1 from auth.users u where u.id::text = o.path_tokens[1]
      )
      and not exists (
        select 1 from public.sessions s where s.id::text = o.path_tokens[2]
      )
  ),
  guest_leftover as (
    select owner_id
    from leftover
    group by owner_id
    having count(distinct session_id) <= 3
  )
  select count(distinct l.session_id)::int
  from leftover l
  join guest_leftover g on g.owner_id = l.owner_id
)
on conflict (id) do update
  set sessions = excluded.sessions
  where public.impact_anonymous_session_counts.sessions < excluded.sessions;

create or replace function public.halo_count_anonymous_session()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'completed'
     and old.status is distinct from 'completed'
     and exists (
       select 1
       from auth.users u
       where u.id = new.user_id
         and coalesce(u.is_anonymous, false)
         and coalesce(u.raw_app_meta_data ->> 'halo_test', '') <> 'true'
     )
  then
    insert into public.impact_anonymous_session_counts (id, sessions)
    values (true, 1)
    on conflict (id) do update
      set sessions = public.impact_anonymous_session_counts.sessions + 1;
  end if;
  return new;
end;
$$;

drop trigger if exists halo_count_anonymous_session on public.sessions;
create trigger halo_count_anonymous_session
  after update of status on public.sessions
  for each row
  execute function public.halo_count_anonymous_session();

create or replace function public.halo_release_converted_anonymous_sessions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  moved integer;
begin
  if coalesce(old.is_anonymous, false) and not coalesce(new.is_anonymous, false) then
    select count(*)::int into moved
    from public.sessions s
    where s.user_id = new.id
      and s.status = 'completed';

    update public.impact_anonymous_session_counts
    set sessions = greatest(sessions - moved, 0)
    where id = true;
  end if;
  return new;
end;
$$;

drop trigger if exists halo_release_converted_anonymous_sessions on auth.users;
create trigger halo_release_converted_anonymous_sessions
  after update of is_anonymous on auth.users
  for each row
  execute function public.halo_release_converted_anonymous_sessions();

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
    'guestSessions', coalesce((select sessions from public.impact_anonymous_session_counts where id = true), 0),
    'growth', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'added', added, 'total', total) order by day) from growth), '[]'::jsonb),
    'planets', coalesce((select jsonb_object_agg(planet, n) from (select planet, count(*) as n from done group by planet) p), '{}'::jsonb),
    'updatedAt', now()
  );
$$;

revoke all on function public.halo_count_anonymous_session() from public, anon, authenticated;
revoke all on function public.halo_release_converted_anonymous_sessions() from public, anon, authenticated;
revoke all on function public.impact_stats(text[]) from public, anon, authenticated;
grant execute on function public.impact_stats(text[]) to service_role;
