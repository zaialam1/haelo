-- Security hardening after the youth-safety launch.
-- Apply to halo-testing first. Do not apply to production without owner approval.
--
-- 1) Parental consent tokens stay server-side
-- 2) Session analysis writes are service-role only; safety flags stick
-- 3) Guest session cap, adult professional signup, ticket reuse
-- 4) Recording-notice timestamp, feedback/cosmetic ownership, recommendation probe

-- ===========================================================================
-- 1) Parent tokens are not returned to the requester
-- ===========================================================================

create or replace function public.request_ticket_parental_consent(
  p_token text,
  p_parent_email text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Tokens are issued by the Next.js server with the service role.
  -- Direct client calls must not receive the approval secret.
  return jsonb_build_object('ok', false, 'error', 'server_only');
end;
$$;

revoke all on function public.request_ticket_parental_consent(text, text) from public;
revoke all on function public.request_ticket_parental_consent(text, text) from anon, authenticated;

create or replace function public.request_own_parental_consent(p_parent_email text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  return jsonb_build_object('ok', false, 'error', 'server_only');
end;
$$;

revoke all on function public.request_own_parental_consent(text) from public;
revoke all on function public.request_own_parental_consent(text) from anon, authenticated;

grant select, update on table public.eligibility_tickets to service_role;
grant select, insert, delete on table public.parental_consent_requests to service_role;
grant select on table public.profiles to service_role;
grant select, update on table public.professional_profiles to service_role;
grant select, update on table public.reports to service_role;

-- ===========================================================================
-- 2) Session analyses: owners can read, only the server can write
-- ===========================================================================

drop policy if exists "Users can insert own session analyses" on public.session_analyses;
drop policy if exists "Users can update own session analyses" on public.session_analyses;
drop policy if exists "Users can delete own session analyses" on public.session_analyses;

revoke insert, update, delete on table public.session_analyses from authenticated, anon;
grant select on table public.session_analyses to authenticated;
grant select, insert, update, delete on table public.session_analyses to service_role;
grant select, update on table public.session_attempts to service_role;
grant select, update on table public.sessions to service_role;

create or replace function public.session_analyses_protect_safety_flag()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'UPDATE'
     and old.safety_flag is not null
     and new.safety_flag is distinct from old.safety_flag
     and coalesce(auth.role(), '') is distinct from 'service_role' then
    new.safety_flag := old.safety_flag;
  end if;
  return new;
end;
$$;

drop trigger if exists session_analyses_protect_safety_flag on public.session_analyses;
create trigger session_analyses_protect_safety_flag
  before update on public.session_analyses
  for each row
  execute function public.session_analyses_protect_safety_flag();

create or replace function public.session_attempts_protect_transcript()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') = 'authenticated' then
    if new.transcript is distinct from old.transcript
       or new.transcript_status is distinct from old.transcript_status then
      raise exception 'transcript fields cannot be changed by clients';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists session_attempts_protect_transcript on public.session_attempts;
create trigger session_attempts_protect_transcript
  before update on public.session_attempts
  for each row
  execute function public.session_attempts_protect_transcript();

-- ===========================================================================
-- 3) Guest session cap
-- ===========================================================================

create or replace function public.current_user_can_insert_session()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  is_anon boolean := false;
  session_count integer := 0;
begin
  if auth.uid() is null then
    return false;
  end if;
  if not public.current_user_recording_allowed() then
    return false;
  end if;

  select coalesce(u.is_anonymous, false)
    into is_anon
  from auth.users u
  where u.id = auth.uid();

  if not coalesce(is_anon, false) then
    return true;
  end if;

  select count(*)::integer
    into session_count
  from public.sessions s
  where s.user_id = auth.uid();

  return session_count < 3;
end;
$$;

revoke all on function public.current_user_can_insert_session() from public;
grant execute on function public.current_user_can_insert_session() to authenticated;

drop policy if exists "Users can insert own sessions" on public.sessions;
create policy "Users can insert own sessions"
  on public.sessions
  for insert
  with check (
    auth.uid() = user_id
    and public.current_user_can_insert_session()
  );

-- ===========================================================================
-- 4) Eligibility attach, recording notice, professional age
-- ===========================================================================

create or replace function public.attach_eligibility_ticket(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  rec public.eligibility_tickets%rowtype;
  current_status text;
  is_anon boolean := false;
  created_at timestamptz;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  perform public.ensure_own_profile();

  select eligibility_status into current_status
  from public.profiles
  where id = uid;

  if public.is_practice_eligible_status(current_status) then
    return jsonb_build_object(
      'ok', true,
      'status', current_status,
      'age_band', (select age_band from public.profiles where id = uid),
      'practice_eligible', true,
      'already_cleared', true
    );
  end if;

  if current_status is distinct from 'unverified' then
    return jsonb_build_object('ok', false, 'error', 'already_screened');
  end if;

  select coalesce(u.is_anonymous, false), u.created_at
    into is_anon, created_at
  from auth.users u
  where u.id = uid;

  if not is_anon then
    if created_at is null or created_at < now() - interval '2 hours' then
      return jsonb_build_object('ok', false, 'error', 'existing_account');
    end if;
  end if;

  select * into rec
  from public.eligibility_tickets
  where token_hash = public.hash_eligibility_token(trim(coalesce(p_token, '')))
  limit 1;

  if rec.id is null or rec.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if rec.attached_user_id is not null and rec.attached_user_id is distinct from uid then
    return jsonb_build_object('ok', false, 'error', 'already_attached');
  end if;

  perform set_config('haelo.bypass_profile_guard', 'on', true);
  update public.profiles
  set
    age_band = rec.age_band,
    birth_year = rec.birth_year,
    birth_month = rec.birth_month,
    eligibility_status = rec.status,
    eligibility_cleared_at = case
      when public.is_practice_eligible_status(rec.status) then coalesce(eligibility_cleared_at, now())
      else eligibility_cleared_at
    end,
    adult_attested_at = case
      when rec.age_band = '18_plus' then coalesce(adult_attested_at, now())
      else adult_attested_at
    end,
    updated_at = now()
  where id = uid;

  update public.eligibility_tickets
  set attached_user_id = uid
  where id = rec.id
    and (attached_user_id is null or attached_user_id = uid);

  return jsonb_build_object(
    'ok', true,
    'status', rec.status,
    'age_band', rec.age_band,
    'practice_eligible', public.is_practice_eligible_status(rec.status)
  );
end;
$$;

revoke all on function public.attach_eligibility_ticket(text) from public;
grant execute on function public.attach_eligibility_ticket(text) to authenticated;

create or replace function public.profiles_guard_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if coalesce(current_setting('haelo.bypass_profile_guard', true), '') = 'on' then
    new.updated_at := now();
    return new;
  end if;

  if new.account_role is distinct from old.account_role
     and coalesce(auth.role(), '') = 'authenticated' then
    raise exception 'account_role cannot be changed by clients';
  end if;

  if old.username_normalized is not null
     and new.username_normalized is distinct from old.username_normalized
     and coalesce(auth.role(), '') = 'authenticated' then
    raise exception 'username cannot be changed once set';
  end if;

  if (
       new.eligibility_status is distinct from old.eligibility_status
       or new.age_band is distinct from old.age_band
       or new.birth_year is distinct from old.birth_year
       or new.birth_month is distinct from old.birth_month
       or new.eligibility_cleared_at is distinct from old.eligibility_cleared_at
       or new.adult_attested_at is distinct from old.adult_attested_at
       or new.recording_disclosure_accepted_at is distinct from old.recording_disclosure_accepted_at
     )
     and coalesce(auth.role(), '') = 'authenticated' then
    raise exception 'eligibility fields cannot be changed by clients';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.complete_professional_signup(
  p_display_name text,
  p_professional_type text,
  p_organization_name text default null,
  p_raw_username text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  normalized text;
  claim_result jsonb;
  org text;
  status text;
  band text;
  eligibility text;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  perform public.ensure_own_profile();

  select age_band, eligibility_status
    into band, eligibility
  from public.profiles
  where id = uid;

  if band is distinct from '18_plus'
     or not public.is_practice_eligible_status(eligibility) then
    return jsonb_build_object('ok', false, 'error', 'not_adult');
  end if;

  if p_display_name is null or length(trim(p_display_name)) < 1 then
    return jsonb_build_object('ok', false, 'error', 'display_name_required');
  end if;

  if p_professional_type is null
     or p_professional_type not in (
       'school_counselor',
       'therapist',
       'psychologist',
       'educator',
       'coach_or_mentor',
       'other'
     ) then
    return jsonb_build_object('ok', false, 'error', 'invalid_professional_type');
  end if;

  insert into public.profiles (id, account_role)
  values (uid, 'user')
  on conflict (id) do nothing;

  perform set_config('haelo.bypass_profile_guard', 'on', true);

  update public.profiles
  set account_role = 'professional', updated_at = now()
  where id = uid;

  org := nullif(trim(coalesce(p_organization_name, '')), '');

  insert into public.professional_profiles (
    user_id,
    display_name,
    professional_type,
    organization_name,
    verification_status
  )
  values (
    uid,
    trim(p_display_name),
    p_professional_type,
    org,
    'pending'
  )
  on conflict (user_id) do update
  set
    display_name = excluded.display_name,
    professional_type = excluded.professional_type,
    organization_name = excluded.organization_name,
    updated_at = now()
  returning verification_status into status;

  if p_raw_username is not null and length(trim(p_raw_username)) > 0 then
    claim_result := public.claim_username(p_raw_username);
    if coalesce((claim_result->>'ok')::boolean, false) is not true
       and coalesce(claim_result->>'error', '') not in ('already_set') then
      return jsonb_build_object(
        'ok', false,
        'error', coalesce(claim_result->>'error', 'username_failed'),
        'claim', claim_result
      );
    end if;
    normalized := coalesce(
      claim_result->>'username',
      public.normalize_haelo_username(p_raw_username)
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'username', normalized,
    'verification_status', coalesce(status, 'pending')
  );
end;
$$;

revoke all on function public.complete_professional_signup(text, text, text, text) from public;
grant execute on function public.complete_professional_signup(text, text, text, text) to authenticated;

-- ===========================================================================
-- 5) Feedback, cosmetics, recommendation probe
-- ===========================================================================

drop policy if exists "Users can insert own analysis feedback" on public.analysis_feedback;
create policy "Users can insert own analysis feedback"
  on public.analysis_feedback
  for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.sessions s
      where s.id = analysis_feedback.session_id
        and s.user_id = auth.uid()
    )
  );

drop policy if exists "Users can update own analysis feedback" on public.analysis_feedback;
create policy "Users can update own analysis feedback"
  on public.analysis_feedback
  for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.sessions s
      where s.id = analysis_feedback.session_id
        and s.user_id = auth.uid()
    )
  );

drop policy if exists "Users can insert own slot assignments" on public.universe_slot_assignments;
create policy "Users can insert own slot assignments"
  on public.universe_slot_assignments
  for insert
  with check (
    auth.uid() = user_id
    and (
      cosmetic_key is null
      or exists (
        select 1 from public.user_cosmetics c
        where c.user_id = auth.uid()
          and c.cosmetic_key = universe_slot_assignments.cosmetic_key
      )
    )
  );

drop policy if exists "Users can update own slot assignments" on public.universe_slot_assignments;
create policy "Users can update own slot assignments"
  on public.universe_slot_assignments
  for update
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (
      cosmetic_key is null
      or exists (
        select 1 from public.user_cosmetics c
        where c.user_id = auth.uid()
          and c.cosmetic_key = universe_slot_assignments.cosmetic_key
      )
    )
  );

create or replace function public.can_send_orbit_recommendation(
  sender_id uuid,
  recipient_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    sender_id is not null
    and recipient_id is not null
    and sender_id = auth.uid()
    and sender_id <> recipient_id
    and public.is_verified_professional(sender_id)
    and exists (
      select 1
      from public.connections c
      where c.status = 'accepted'
        and (
          (c.requester_user_id = sender_id and c.recipient_user_id = recipient_id)
          or (c.requester_user_id = recipient_id and c.recipient_user_id = sender_id)
        )
    );
$$;

revoke all on function public.can_send_orbit_recommendation(uuid, uuid) from public;
grant execute on function public.can_send_orbit_recommendation(uuid, uuid) to authenticated;
