-- Follow-up hardening after 20270101.
-- Apply to halo-testing first. Production needs owner approval.
--
-- 1) Users cannot mint rewards, weekly progress, orbit analyses, or My Voice rows
-- 2) Rate-limit counters stay server-only
-- 3) Token hashing and Stardust credits are not client-callable
-- 4) Daily recording cap

-- ===========================================================================
-- 1) Reward and analysis writes are server-only
-- ===========================================================================

create or replace function public.protect_viewed_at_only()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  viewed timestamptz;
begin
  if coalesce(auth.role(), '') = 'authenticated' then
    viewed := new.viewed_at;
    new := old;
    new.viewed_at := viewed;
  end if;
  return new;
end;
$$;

drop policy if exists "Users can insert own celestial rewards" on public.user_celestial_rewards;
drop policy if exists "Users can update own celestial rewards" on public.user_celestial_rewards;
drop policy if exists "Users can mark own celestial rewards viewed" on public.user_celestial_rewards;
create policy "Users can mark own celestial rewards viewed"
  on public.user_celestial_rewards
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop trigger if exists user_celestial_rewards_viewed_at_only on public.user_celestial_rewards;
create trigger user_celestial_rewards_viewed_at_only
  before update on public.user_celestial_rewards
  for each row
  execute function public.protect_viewed_at_only();

drop policy if exists "Users can insert own milestones" on public.user_milestones;
drop policy if exists "Users can update own milestones" on public.user_milestones;
drop policy if exists "Users can mark own milestones viewed" on public.user_milestones;
create policy "Users can mark own milestones viewed"
  on public.user_milestones
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop trigger if exists user_milestones_viewed_at_only on public.user_milestones;
create trigger user_milestones_viewed_at_only
  before update on public.user_milestones
  for each row
  execute function public.protect_viewed_at_only();

drop policy if exists "Users can insert own gamification events" on public.gamification_event_log;

drop policy if exists "Users can insert own weekly voice progress" on public.weekly_voice_progress;
drop policy if exists "Users can update own weekly voice progress" on public.weekly_voice_progress;

drop policy if exists "Users can insert own weekly contributions" on public.weekly_voice_contributions;

drop policy if exists "Users can insert own gamification reveals" on public.user_gamification_reveals;
drop policy if exists "Users can update own gamification reveals" on public.user_gamification_reveals;
drop policy if exists "Users can mark own gamification reveals viewed" on public.user_gamification_reveals;
create policy "Users can mark own gamification reveals viewed"
  on public.user_gamification_reveals
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop trigger if exists user_gamification_reveals_viewed_at_only on public.user_gamification_reveals;
create trigger user_gamification_reveals_viewed_at_only
  before update on public.user_gamification_reveals
  for each row
  execute function public.protect_viewed_at_only();

drop policy if exists "Users can insert own orbit summative analyses" on public.orbit_summative_analyses;
drop policy if exists "Users can update own orbit summative analyses" on public.orbit_summative_analyses;
drop policy if exists "Users can delete own orbit summative analyses" on public.orbit_summative_analyses;

drop policy if exists "Users can insert own voice summary" on public.user_voice_summaries;
drop policy if exists "Users can update own voice summary" on public.user_voice_summaries;
drop policy if exists "Users can delete own voice summary" on public.user_voice_summaries;

revoke insert, update, delete on table public.user_celestial_rewards from anon, authenticated;
revoke insert, update, delete on table public.user_milestones from anon, authenticated;
revoke insert, update, delete on table public.gamification_event_log from anon, authenticated;
revoke insert, update, delete on table public.weekly_voice_progress from anon, authenticated;
revoke insert, update, delete on table public.weekly_voice_contributions from anon, authenticated;
revoke insert, update, delete on table public.user_gamification_reveals from anon, authenticated;
revoke insert, update, delete on table public.orbit_summative_analyses from anon, authenticated;
revoke insert, update, delete on table public.user_voice_summaries from anon, authenticated;

grant select, update on table public.user_celestial_rewards to authenticated;
grant select, update on table public.user_milestones to authenticated;
grant select, update on table public.user_gamification_reveals to authenticated;
grant select on table public.gamification_event_log to authenticated;
grant select on table public.weekly_voice_progress to authenticated;
grant select on table public.weekly_voice_contributions to authenticated;
grant select on table public.orbit_summative_analyses to authenticated;
grant select on table public.user_voice_summaries to authenticated;

grant select, insert, update, delete on table public.user_celestial_rewards to service_role;
grant select, insert, update, delete on table public.user_milestones to service_role;
grant select, insert, update, delete on table public.gamification_event_log to service_role;
grant select, insert, update, delete on table public.weekly_voice_progress to service_role;
grant select, insert, update, delete on table public.weekly_voice_contributions to service_role;
grant select, insert, update, delete on table public.user_gamification_reveals to service_role;
grant select, insert, update, delete on table public.orbit_summative_analyses to service_role;
grant select, insert, update, delete on table public.user_voice_summaries to service_role;
grant select, insert, update, delete on table public.notifications to service_role;
grant select, insert, update, delete on table public.user_preferences to service_role;
grant select on table public.sessions to service_role;
grant select on table public.session_attempts to service_role;
grant select on table public.session_analyses to service_role;
grant select, update on table public.user_orbit_progress to service_role;

-- ===========================================================================
-- 2) Client-callable hash and Stardust credit
-- ===========================================================================

revoke all on function public.hash_eligibility_token(text) from public;
revoke all on function public.hash_eligibility_token(text) from anon, authenticated;
grant execute on function public.hash_eligibility_token(text) to service_role;

revoke all on function public.credit_stardust(uuid, integer, text, text) from public;
revoke all on function public.credit_stardust(uuid, integer, text, text) from anon, authenticated;
grant execute on function public.credit_stardust(uuid, integer, text, text) to service_role;

revoke insert, update, delete, truncate on table public.user_stardust_wallets from anon, authenticated;
revoke insert, update, delete, truncate on table public.stardust_ledger from anon, authenticated;
grant select on table public.user_stardust_wallets to authenticated;
grant select on table public.stardust_ledger to authenticated;

-- ===========================================================================
-- 3) Server-only rate limits
-- ===========================================================================

create table if not exists public.api_rate_limits (
  bucket text not null,
  subject text not null,
  window_start timestamptz not null,
  hit_count integer not null default 0,
  primary key (bucket, subject, window_start)
);

alter table public.api_rate_limits enable row level security;

revoke all on table public.api_rate_limits from public, anon, authenticated;
grant select, insert, update, delete on table public.api_rate_limits to service_role;

create or replace function public.consume_rate_limit(
  p_bucket text,
  p_subject text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_window timestamptz;
  v_count integer;
begin
  if coalesce(auth.role(), '') is distinct from 'service_role' then
    return false;
  end if;
  if p_bucket is null or length(trim(p_bucket)) = 0 then
    return false;
  end if;
  if p_subject is null or length(trim(p_subject)) = 0 then
    return false;
  end if;
  if p_limit is null or p_limit < 1 or p_window_seconds is null or p_window_seconds < 1 then
    return false;
  end if;

  v_window := to_timestamp(
    floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds
  );

  insert into public.api_rate_limits (bucket, subject, window_start, hit_count)
  values (trim(p_bucket), trim(p_subject), v_window, 1)
  on conflict (bucket, subject, window_start)
  do update set hit_count = public.api_rate_limits.hit_count + 1
  returning hit_count into v_count;

  delete from public.api_rate_limits
  where window_start < now() - interval '2 days';

  return v_count <= p_limit;
end;
$$;

revoke all on function public.consume_rate_limit(text, text, integer, integer) from public;
revoke all on function public.consume_rate_limit(text, text, integer, integer) from anon, authenticated;
grant execute on function public.consume_rate_limit(text, text, integer, integer) to service_role;

-- ===========================================================================
-- 4) Daily recording cap
-- ===========================================================================

create or replace function public.enforce_daily_recording_cap()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
  recent integer;
begin
  select s.user_id into uid
  from public.sessions s
  where s.id = new.session_id;

  if uid is null then
    return new;
  end if;

  select count(*)::integer into recent
  from public.session_attempts a
  join public.sessions s on s.id = a.session_id
  where s.user_id = uid
    and a.created_at > now() - interval '24 hours';

  if recent >= 40 then
    raise exception 'daily recording limit reached';
  end if;

  return new;
end;
$$;

drop trigger if exists session_attempts_daily_cap on public.session_attempts;
create trigger session_attempts_daily_cap
  before insert on public.session_attempts
  for each row
  execute function public.enforce_daily_recording_cap();
