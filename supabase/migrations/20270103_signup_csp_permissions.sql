-- Follow-up hardening after 20270102.
-- Apply to halo-testing first. Production needs owner approval.
-- Public signup stays enabled. This migration does not disable Auth signup.
--
-- 1) New Auth users are rate-limited at the database
-- 2) Username availability is server-only
-- 3) Notification inserts are server-only
-- 4) Parent links can be inspected without approving
-- 5) Extra table privileges that clients do not need are removed

-- ===========================================================================
-- 1) Auth insert caps. Legitimate signup and guest try stay available.
-- ===========================================================================

create or replace function public.enforce_new_auth_user_rate()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_bucket text;
  v_limit integer;
  v_window integer := 600;
  v_window_start timestamptz;
  v_count integer;
begin
  if coalesce(new.is_anonymous, false) then
    v_bucket := 'auth_anonymous_insert';
    v_limit := 80;
  else
    v_bucket := 'auth_email_insert';
    v_limit := 40;
  end if;

  v_window_start := to_timestamp(
    floor(extract(epoch from now()) / v_window) * v_window
  );

  insert into public.api_rate_limits (bucket, subject, window_start, hit_count)
  values (v_bucket, 'global', v_window_start, 1)
  on conflict (bucket, subject, window_start)
  do update set hit_count = public.api_rate_limits.hit_count + 1
  returning hit_count into v_count;

  if v_count > v_limit then
    raise exception 'signup rate limit exceeded'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_new_auth_user_rate() from public, anon, authenticated;

drop trigger if exists halo_enforce_new_auth_user_rate on auth.users;
create trigger halo_enforce_new_auth_user_rate
  before insert on auth.users
  for each row
  execute function public.enforce_new_auth_user_rate();

-- ===========================================================================
-- 2) Username checks go through the rate-limited server action
-- ===========================================================================

revoke all on function public.check_username_availability(text) from public;
revoke all on function public.check_username_availability(text) from anon, authenticated;
grant execute on function public.check_username_availability(text) to service_role;

-- ===========================================================================
-- 3) Users can read and clear their notifications. Only the server inserts.
-- ===========================================================================

drop policy if exists "Users can insert own gamification notifications"
  on public.notifications;

revoke insert on table public.notifications from anon, authenticated;
grant select, update, delete on table public.notifications to authenticated;
grant select, insert, update, delete on table public.notifications to service_role;

-- ===========================================================================
-- 4) Inspect a parent token without consuming it
-- ===========================================================================

create or replace function public.inspect_eligibility_parent_token(p_parent_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  rec public.eligibility_tickets%rowtype;
  signed_in public.parental_consent_requests%rowtype;
  token_clean text := trim(coalesce(p_parent_token, ''));
  digest text;
begin
  if length(token_clean) < 32 then
    return jsonb_build_object('ok', false, 'error', 'invalid_token');
  end if;
  digest := public.hash_eligibility_token(token_clean);

  select * into rec
  from public.eligibility_tickets
  where parent_token_hash = digest
  limit 1;

  if rec.id is not null then
    if rec.approved_at is not null or rec.status = 'parent_approved' then
      return jsonb_build_object('ok', true, 'status', 'parent_approved', 'already_approved', true);
    end if;
    if rec.parent_token_expires_at is null or rec.parent_token_expires_at <= now() then
      return jsonb_build_object('ok', false, 'error', 'expired');
    end if;
    return jsonb_build_object('ok', true, 'status', rec.status);
  end if;

  select * into signed_in
  from public.parental_consent_requests
  where token_hash = digest
  limit 1;

  if signed_in.id is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_token');
  end if;
  if signed_in.approved_at is not null then
    return jsonb_build_object('ok', true, 'status', 'parent_approved', 'already_approved', true);
  end if;
  if signed_in.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'expired');
  end if;

  return jsonb_build_object('ok', true, 'status', 'awaiting_parent');
end;
$$;

revoke all on function public.inspect_eligibility_parent_token(text) from public;
grant execute on function public.inspect_eligibility_parent_token(text) to anon, authenticated;

-- ===========================================================================
-- 5) Drop unused table privileges. RLS still decides remaining access.
-- ===========================================================================

do $$
declare
  rec record;
begin
  for rec in
    select tablename
    from pg_tables
    where schemaname = 'public'
  loop
    execute format(
      'revoke truncate, trigger, references on table public.%I from anon, authenticated',
      rec.tablename
    );
    execute format(
      'revoke all on table public.%I from anon',
      rec.tablename
    );
  end loop;
end $$;

revoke insert, update, delete on table public.session_analyses from anon, authenticated;
grant select on table public.session_analyses to authenticated;
