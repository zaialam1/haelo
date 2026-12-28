-- Youth safety, eligibility, disclosure, deletion support, and owner review.
-- Additive. Does not delete existing accounts or historical practice data.
-- Existing users stay signed in but cannot practice until eligibility is completed.
-- Review before applying. Do not run against production from this workspace task.

-- ---------------------------------------------------------------------------
-- Profile eligibility fields
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists eligibility_status text not null default 'unverified',
  add column if not exists age_band text,
  add column if not exists birth_year smallint,
  add column if not exists birth_month smallint,
  add column if not exists eligibility_cleared_at timestamptz,
  add column if not exists recording_disclosure_accepted_at timestamptz,
  add column if not exists adult_attested_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_eligibility_status_check'
  ) then
    alter table public.profiles
      add constraint profiles_eligibility_status_check
      check (
        eligibility_status in (
          'unverified',
          'blocked_under_13',
          'awaiting_parent',
          'parent_approved',
          'cleared_18_plus'
        )
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_age_band_check'
  ) then
    alter table public.profiles
      add constraint profiles_age_band_check
      check (
        age_band is null
        or age_band in ('under_13', '13_17', '18_plus')
      );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_birth_month_check'
  ) then
    alter table public.profiles
      add constraint profiles_birth_month_check
      check (birth_month is null or birth_month between 1 and 12);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_birth_year_check'
  ) then
    alter table public.profiles
      add constraint profiles_birth_year_check
      check (birth_year is null or birth_year between 1900 and 2100);
  end if;
end $$;

comment on column public.profiles.eligibility_status is
  'Practice eligibility. Clients cannot set this. Unverified existing users keep their accounts but cannot record until screened.';
comment on column public.profiles.birth_year is
  'Birth year from neutral age screening. Not a full date of birth.';
comment on column public.profiles.birth_month is
  'Birth month from neutral age screening. Day is not collected.';

-- ---------------------------------------------------------------------------
-- Pre-auth eligibility tickets (guest / signup screening before anonymous auth)
-- ---------------------------------------------------------------------------
create table if not exists public.eligibility_tickets (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  age_band text not null
    check (age_band in ('under_13', '13_17', '18_plus')),
  birth_year smallint not null check (birth_year between 1900 and 2100),
  birth_month smallint not null check (birth_month between 1 and 12),
  status text not null
    check (
      status in (
        'blocked_under_13',
        'awaiting_parent',
        'parent_approved',
        'cleared_18_plus'
      )
    ),
  parent_email text,
  parent_token_hash text unique,
  parent_token_expires_at timestamptz,
  approved_at timestamptz,
  attached_user_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '14 days')
);

create index if not exists eligibility_tickets_status_idx
  on public.eligibility_tickets (status, created_at desc);

alter table public.eligibility_tickets enable row level security;
revoke all on table public.eligibility_tickets from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Parental consent requests for signed-in users
-- ---------------------------------------------------------------------------
create table if not exists public.parental_consent_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  parent_email text not null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  approved_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists parental_consent_requests_user_pending_idx
  on public.parental_consent_requests (user_id, created_at desc)
  where approved_at is null;

alter table public.parental_consent_requests enable row level security;
revoke all on table public.parental_consent_requests from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Owner review notes for reports (service role / admin actions only)
-- ---------------------------------------------------------------------------
alter table public.reports
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewer_note text;

alter table public.session_analyses
  drop constraint if exists session_analyses_safety_flag_check;
alter table public.session_analyses
  add constraint session_analyses_safety_flag_check
  check (
    safety_flag is null
    or safety_flag in (
      'self_harm',
      'abuse',
      'immediate_danger',
      'severe_distress',
      'moderation'
    )
  );

-- ---------------------------------------------------------------------------
-- Guard eligibility fields from client writes
-- ---------------------------------------------------------------------------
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
     )
     and coalesce(auth.role(), '') = 'authenticated' then
    raise exception 'eligibility fields cannot be changed by clients';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create extension if not exists pgcrypto with schema extensions;

create or replace function public.hash_eligibility_token(token text)
returns text
language sql
immutable
set search_path = public, extensions
as $$
  select encode(digest(convert_to(token, 'utf8'), 'sha256'), 'hex');
$$;

create or replace function public.age_band_from_birth(p_year integer, p_month integer)
returns text
language plpgsql
stable
as $$
declare
  years integer;
begin
  if p_year is null or p_month is null or p_month < 1 or p_month > 12 then
    return null;
  end if;
  years := extract(year from age(current_date, make_date(p_year, p_month, 1)))::integer;
  if years < 13 then
    return 'under_13';
  end if;
  if years < 18 then
    return '13_17';
  end if;
  return '18_plus';
end;
$$;

create or replace function public.is_practice_eligible_status(status text)
returns boolean
language sql
immutable
as $$
  select status in ('parent_approved', 'cleared_18_plus');
$$;

create or replace function public.current_user_practice_eligible()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and public.is_practice_eligible_status(p.eligibility_status)
  );
$$;

revoke all on function public.current_user_practice_eligible() from public;
grant execute on function public.current_user_practice_eligible() to authenticated;

create or replace function public.ensure_own_profile()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'unauthenticated';
  end if;
  insert into public.profiles (id, account_role)
  values (uid, 'user')
  on conflict (id) do nothing;
end;
$$;

revoke all on function public.ensure_own_profile() from public;
grant execute on function public.ensure_own_profile() to authenticated;

-- ---------------------------------------------------------------------------
-- Pre-auth screening ticket
-- ---------------------------------------------------------------------------
create or replace function public.create_eligibility_ticket(
  p_birth_year integer,
  p_birth_month integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  band text;
  ticket_status text;
  token text;
  digest text;
begin
  band := public.age_band_from_birth(p_birth_year, p_birth_month);
  if band is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_birth');
  end if;
  if p_birth_year > extract(year from current_date)::integer then
    return jsonb_build_object('ok', false, 'error', 'invalid_birth');
  end if;

  ticket_status := case band
    when 'under_13' then 'blocked_under_13'
    when '13_17' then 'awaiting_parent'
    else 'cleared_18_plus'
  end;

  token := replace(gen_random_uuid()::text, '-', '')
        || replace(gen_random_uuid()::text, '-', '');
  digest := public.hash_eligibility_token(token);

  insert into public.eligibility_tickets (
    token_hash, age_band, birth_year, birth_month, status
  ) values (
    digest, band, p_birth_year, p_birth_month, ticket_status
  );

  return jsonb_build_object(
    'ok', true,
    'token', token,
    'age_band', band,
    'status', ticket_status,
    'practice_eligible', public.is_practice_eligible_status(ticket_status)
  );
end;
$$;

revoke all on function public.create_eligibility_ticket(integer, integer) from public;
grant execute on function public.create_eligibility_ticket(integer, integer) to anon, authenticated;

create or replace function public.get_eligibility_ticket(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  rec public.eligibility_tickets%rowtype;
begin
  select * into rec
  from public.eligibility_tickets
  where token_hash = public.hash_eligibility_token(trim(coalesce(p_token, '')))
  limit 1;

  if rec.id is null or rec.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  return jsonb_build_object(
    'ok', true,
    'age_band', rec.age_band,
    'status', rec.status,
    'practice_eligible', public.is_practice_eligible_status(rec.status),
    'parent_email_set', rec.parent_email is not null
  );
end;
$$;

revoke all on function public.get_eligibility_ticket(text) from public;
grant execute on function public.get_eligibility_ticket(text) to anon, authenticated;

create or replace function public.request_ticket_parental_consent(
  p_token text,
  p_parent_email text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  rec public.eligibility_tickets%rowtype;
  email_clean text;
  parent_token text;
begin
  email_clean := lower(trim(coalesce(p_parent_email, '')));
  if email_clean !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_email');
  end if;

  select * into rec
  from public.eligibility_tickets
  where token_hash = public.hash_eligibility_token(trim(coalesce(p_token, '')))
  limit 1;

  if rec.id is null or rec.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if rec.status is distinct from 'awaiting_parent' then
    return jsonb_build_object('ok', false, 'error', 'invalid_status', 'status', rec.status);
  end if;

  parent_token := replace(gen_random_uuid()::text, '-', '')
               || replace(gen_random_uuid()::text, '-', '');

  update public.eligibility_tickets
  set
    parent_email = email_clean,
    parent_token_hash = public.hash_eligibility_token(parent_token),
    parent_token_expires_at = now() + interval '7 days'
  where id = rec.id;

  return jsonb_build_object(
    'ok', true,
    'parent_token', parent_token,
    'parent_email', email_clean,
    'expires_at', (now() + interval '7 days')
  );
end;
$$;

revoke all on function public.request_ticket_parental_consent(text, text) from public;
grant execute on function public.request_ticket_parental_consent(text, text) to anon, authenticated;

create or replace function public.approve_eligibility_parent_token(p_parent_token text)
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
    update public.eligibility_tickets
    set status = 'parent_approved', approved_at = now()
    where id = rec.id;
    if rec.attached_user_id is not null then
      perform set_config('haelo.bypass_profile_guard', 'on', true);
      update public.profiles
      set
        eligibility_status = 'parent_approved',
        eligibility_cleared_at = coalesce(eligibility_cleared_at, now()),
        updated_at = now()
      where id = rec.attached_user_id;
    end if;
    return jsonb_build_object('ok', true, 'status', 'parent_approved');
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

  update public.parental_consent_requests
  set approved_at = now()
  where id = signed_in.id;

  perform set_config('haelo.bypass_profile_guard', 'on', true);
  update public.profiles
  set
    eligibility_status = 'parent_approved',
    eligibility_cleared_at = coalesce(eligibility_cleared_at, now()),
    updated_at = now()
  where id = signed_in.user_id;

  return jsonb_build_object('ok', true, 'status', 'parent_approved');
end;
$$;

revoke all on function public.approve_eligibility_parent_token(text) from public;
grant execute on function public.approve_eligibility_parent_token(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Attach ticket / screen signed-in user
-- ---------------------------------------------------------------------------
create or replace function public.attach_eligibility_ticket(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  rec public.eligibility_tickets%rowtype;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  perform public.ensure_own_profile();

  select * into rec
  from public.eligibility_tickets
  where token_hash = public.hash_eligibility_token(trim(coalesce(p_token, '')))
  limit 1;

  if rec.id is null or rec.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'not_found');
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
  where id = rec.id;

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

create or replace function public.screen_own_eligibility(
  p_birth_year integer,
  p_birth_month integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  band text;
  next_status text;
  current_status text;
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
      'already_cleared', true,
      'practice_eligible', true
    );
  end if;

  band := public.age_band_from_birth(p_birth_year, p_birth_month);
  if band is null or p_birth_year > extract(year from current_date)::integer then
    return jsonb_build_object('ok', false, 'error', 'invalid_birth');
  end if;

  next_status := case band
    when 'under_13' then 'blocked_under_13'
    when '13_17' then 'awaiting_parent'
    else 'cleared_18_plus'
  end;

  perform set_config('haelo.bypass_profile_guard', 'on', true);
  update public.profiles
  set
    age_band = band,
    birth_year = p_birth_year,
    birth_month = p_birth_month,
    eligibility_status = next_status,
    eligibility_cleared_at = case
      when next_status = 'cleared_18_plus' then now()
      else eligibility_cleared_at
    end,
    adult_attested_at = case
      when band = '18_plus' then now()
      else adult_attested_at
    end,
    updated_at = now()
  where id = uid;

  return jsonb_build_object(
    'ok', true,
    'status', next_status,
    'age_band', band,
    'practice_eligible', public.is_practice_eligible_status(next_status)
  );
end;
$$;

revoke all on function public.screen_own_eligibility(integer, integer) from public;
grant execute on function public.screen_own_eligibility(integer, integer) to authenticated;

create or replace function public.request_own_parental_consent(p_parent_email text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  email_clean text;
  current_status text;
  token text;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  email_clean := lower(trim(coalesce(p_parent_email, '')));
  if email_clean !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_email');
  end if;

  perform public.ensure_own_profile();

  select eligibility_status into current_status
  from public.profiles
  where id = uid;

  if public.is_practice_eligible_status(current_status) then
    return jsonb_build_object('ok', false, 'error', 'already_cleared');
  end if;
  if current_status is distinct from 'awaiting_parent' then
    return jsonb_build_object('ok', false, 'error', 'invalid_status', 'status', current_status);
  end if;

  delete from public.parental_consent_requests
  where user_id = uid and approved_at is null;

  token := replace(gen_random_uuid()::text, '-', '')
        || replace(gen_random_uuid()::text, '-', '');

  insert into public.parental_consent_requests (
    user_id, parent_email, token_hash, expires_at
  ) values (
    uid, email_clean, public.hash_eligibility_token(token), now() + interval '7 days'
  );

  return jsonb_build_object(
    'ok', true,
    'token', token,
    'parent_email', email_clean,
    'expires_at', (now() + interval '7 days')
  );
end;
$$;

revoke all on function public.request_own_parental_consent(text) from public;
grant execute on function public.request_own_parental_consent(text) to authenticated;

create or replace function public.get_own_eligibility()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  rec public.profiles%rowtype;
  pending_email text;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  perform public.ensure_own_profile();

  select * into rec from public.profiles where id = uid;

  select parent_email into pending_email
  from public.parental_consent_requests
  where user_id = uid
    and approved_at is null
    and expires_at > now()
  order by created_at desc
  limit 1;

  return jsonb_build_object(
    'ok', true,
    'status', rec.eligibility_status,
    'age_band', rec.age_band,
    'practice_eligible', public.is_practice_eligible_status(rec.eligibility_status),
    'recording_disclosure_accepted', rec.recording_disclosure_accepted_at is not null,
    'adult', rec.age_band = '18_plus' or rec.adult_attested_at is not null,
    'pending_parent_email', pending_email
  );
end;
$$;

revoke all on function public.get_own_eligibility() from public;
grant execute on function public.get_own_eligibility() to authenticated;

create or replace function public.accept_recording_disclosure()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;
  if not public.current_user_practice_eligible() then
    return jsonb_build_object('ok', false, 'error', 'not_eligible');
  end if;

  perform set_config('haelo.bypass_profile_guard', 'on', true);
  update public.profiles
  set recording_disclosure_accepted_at = coalesce(recording_disclosure_accepted_at, now()),
      updated_at = now()
  where id = uid;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.accept_recording_disclosure() from public;
grant execute on function public.accept_recording_disclosure() to authenticated;

-- ---------------------------------------------------------------------------
-- Practice writes require eligibility
-- ---------------------------------------------------------------------------
drop policy if exists "Users can insert own sessions" on public.sessions;
create policy "Users can insert own sessions"
  on public.sessions
  for insert
  with check (
    auth.uid() = user_id
    and public.current_user_practice_eligible()
  );

drop policy if exists "Users can insert own session attempts" on public.session_attempts;
create policy "Users can insert own session attempts"
  on public.session_attempts
  for insert
  with check (
    exists (
      select 1 from public.sessions s
      where s.id = session_attempts.session_id
        and s.user_id = auth.uid()
    )
    and public.current_user_practice_eligible()
  );

drop policy if exists "Users can insert own reflections" on public.reflections;
create policy "Users can insert own reflections"
  on public.reflections
  for insert
  with check (
    auth.uid() = user_id
    and public.current_user_practice_eligible()
  );

drop policy if exists "Users can upload own reflection audio" on storage.objects;
create policy "Users can upload own reflection audio"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'reflections-audio'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.current_user_practice_eligible()
  );

-- ---------------------------------------------------------------------------
-- Grants for new RPCs (Data API)
-- ---------------------------------------------------------------------------
grant execute on function public.hash_eligibility_token(text) to service_role;
grant execute on function public.age_band_from_birth(integer, integer) to authenticated, anon, service_role;
grant execute on function public.is_practice_eligible_status(text) to authenticated, anon, service_role;
