-- Halo testing setup for project ref dooxlthlsuzoxvitckhl
-- Run only in the halo-testing SQL editor.
-- Do not run this against production.
-- No production users, recordings, transcripts, or private data are included.

-- >>> BEGIN 20260803_create_reflections.sql
-- Reflections: voice sessions tied to a topic planet.
-- Run this in the Supabase SQL editor (or via CLI) before relying on inserts.

create table if not exists public.reflections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  topic_id text not null,
  subtopic_id text,
  prompt_text text not null,
  recorded_at timestamptz not null default now(),
  audio_url text,
  duration_seconds integer,
  confidence real check (confidence is null or (confidence >= 0 and confidence <= 1)),
  meaningfulness real check (
    meaningfulness is null or (meaningfulness >= 0 and meaningfulness <= 1)
  ),
  growth_signal boolean,
  stood_out text,
  voice_notes text[],
  theme_label text,
  created_at timestamptz not null default now()
);

create index if not exists reflections_user_topic_recorded_idx
  on public.reflections (user_id, topic_id, recorded_at asc);

alter table public.reflections enable row level security;

create policy "Users can select own reflections"
  on public.reflections
  for select
  using (auth.uid() = user_id);

create policy "Users can insert own reflections"
  on public.reflections
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update own reflections"
  on public.reflections
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own reflections"
  on public.reflections
  for delete
  using (auth.uid() = user_id);
-- <<< END 20260803_create_reflections.sql

-- >>> BEGIN 20260804_extend_reflections_sessions.sql
-- Extend reflections for question bank + session modes.
-- Run in Supabase SQL editor (or via CLI) after 20260803_create_reflections.sql.

alter table public.reflections
  add column if not exists question_id text,
  add column if not exists session_type text,
  add column if not exists session_id uuid,
  add column if not exists question_ids text[],
  add column if not exists prompt_texts text[],
  add column if not exists question_timestamps jsonb;

alter table public.reflections
  drop constraint if exists reflections_session_type_check;

alter table public.reflections
  add constraint reflections_session_type_check
  check (
    session_type is null
    or session_type in ('main', 'focus', 'daily')
  );

create index if not exists reflections_user_session_idx
  on public.reflections (user_id, session_id);

create index if not exists reflections_user_session_type_recorded_idx
  on public.reflections (user_id, session_type, recorded_at desc);
-- <<< END 20260804_extend_reflections_sessions.sql

-- >>> BEGIN 20260804_reflections_audio_storage.sql
-- Private bucket for reflection voice clips.
-- Path convention: {user_id}/{session_id}/{clip_id}.webm
-- Run in Supabase SQL editor after reflections table migrations.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'reflections-audio',
  'reflections-audio',
  false,
  52428800,
  array['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/mpeg', 'audio/wav']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Drop existing policies if re-running
drop policy if exists "Users can upload own reflection audio" on storage.objects;
drop policy if exists "Users can read own reflection audio" on storage.objects;
drop policy if exists "Users can update own reflection audio" on storage.objects;
drop policy if exists "Users can delete own reflection audio" on storage.objects;

create policy "Users can upload own reflection audio"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'reflections-audio'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can read own reflection audio"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'reflections-audio'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can update own reflection audio"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'reflections-audio'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'reflections-audio'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can delete own reflection audio"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'reflections-audio'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
-- <<< END 20260804_reflections_audio_storage.sql

-- >>> BEGIN 20260804_reflections_transcript.sql
-- Optional speech transcript for reflection playback panel.
-- Run in Supabase SQL editor after reflections table migrations.

alter table public.reflections
  add column if not exists transcript text;
-- <<< END 20260804_reflections_transcript.sql

-- >>> BEGIN 20260805_create_sessions.sql
-- Practice sessions + attempts for planet recording flow.
-- Complements reflections (legacy Speak multi-clip). Journey reads both.
-- Audio reuses private bucket reflections-audio:
--   path: {user_id}/{session_id}/{attempt_id}.{ext}

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  planet text not null
    check (planet in ('express', 'stand', 'connect', 'explore')),
  prompt_id text not null,
  prompt_text_snapshot text not null,
  status text not null default 'in_progress'
    check (status in ('in_progress', 'completed')),
  source text not null default 'planet'
    check (source in ('planet', 'daily')),
  user_reflection text,
  -- Reserved for future Haelo analysis (null until analysis ships).
  analysis_status text
    check (
      analysis_status is null
      or analysis_status in ('pending', 'ready', 'failed')
    ),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists sessions_user_completed_idx
  on public.sessions (user_id, completed_at asc)
  where status = 'completed';

create index if not exists sessions_user_planet_completed_idx
  on public.sessions (user_id, planet, completed_at desc)
  where status = 'completed';

create index if not exists sessions_user_status_idx
  on public.sessions (user_id, status);

alter table public.sessions enable row level security;

create policy "Users can select own sessions"
  on public.sessions
  for select
  using (auth.uid() = user_id);

create policy "Users can insert own sessions"
  on public.sessions
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update own sessions"
  on public.sessions
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own sessions"
  on public.sessions
  for delete
  using (auth.uid() = user_id);

-- One saved recording per attempt; attempt_number=1 for first save,
-- attempt_number=2 reserved for future Try Again.
create table if not exists public.session_attempts (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  attempt_number integer not null check (attempt_number >= 1),
  storage_path text not null,
  mime_type text not null,
  file_size_bytes integer,
  duration_seconds integer not null check (duration_seconds >= 0),
  created_at timestamptz not null default now(),
  unique (session_id, attempt_number)
);

create index if not exists session_attempts_session_idx
  on public.session_attempts (session_id, attempt_number asc);

alter table public.session_attempts enable row level security;

create policy "Users can select own session attempts"
  on public.session_attempts
  for select
  using (
    exists (
      select 1
      from public.sessions s
      where s.id = session_attempts.session_id
        and s.user_id = auth.uid()
    )
  );

create policy "Users can insert own session attempts"
  on public.session_attempts
  for insert
  with check (
    exists (
      select 1
      from public.sessions s
      where s.id = session_attempts.session_id
        and s.user_id = auth.uid()
    )
  );

create policy "Users can update own session attempts"
  on public.session_attempts
  for update
  using (
    exists (
      select 1
      from public.sessions s
      where s.id = session_attempts.session_id
        and s.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.sessions s
      where s.id = session_attempts.session_id
        and s.user_id = auth.uid()
    )
  );

create policy "Users can delete own session attempts"
  on public.session_attempts
  for delete
  using (
    exists (
      select 1
      from public.sessions s
      where s.id = session_attempts.session_id
        and s.user_id = auth.uid()
    )
  );
-- <<< END 20260805_create_sessions.sql

-- >>> BEGIN 20260806_session_attune_flow.sql
-- Haelo post-recording flow: transcripts, structured analysis, reflections.
-- Extends sessions + session_attempts; adds session_analyses.

-- ---------------------------------------------------------------------------
-- sessions: reflection choices + authenticity (comparison)
-- analysis_status already exists: null | pending | ready | failed
-- ---------------------------------------------------------------------------

alter table public.sessions
  add column if not exists feeling_reflection text
    check (
      feeling_reflection is null
      or feeling_reflection in ('held_back', 'in_between', 'said_it')
    );

alter table public.sessions
  add column if not exists sounded_like_you text
    check (
      sounded_like_you is null
      or sounded_like_you in ('not_really', 'mostly', 'yes')
    );

alter table public.sessions
  add column if not exists authenticity_choice text
    check (
      authenticity_choice is null
      or authenticity_choice in ('first', 'second', 'mix')
    );

-- ---------------------------------------------------------------------------
-- session_attempts: transcript per attempt
-- ---------------------------------------------------------------------------

alter table public.session_attempts
  add column if not exists transcript text;

alter table public.session_attempts
  add column if not exists transcript_status text
    check (
      transcript_status is null
      or transcript_status in (
        'not_started',
        'pending',
        'ready',
        'failed',
        'unavailable'
      )
    );

update public.session_attempts
set transcript_status = 'not_started'
where transcript_status is null;

alter table public.session_attempts
  alter column transcript_status set default 'not_started';

-- ---------------------------------------------------------------------------
-- session_analyses: one structured analysis row per session
-- ---------------------------------------------------------------------------

create table if not exists public.session_analyses (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null unique references public.sessions (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'ready', 'failed')),
  strength_title text,
  strength_description text,
  observation_title text,
  observation_description text,
  -- [{ "text": "...", "startTime"?: number, "endTime"?: number }]
  evidence jsonb,
  experiment_title text,
  experiment_instruction text,
  comparison_observation text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists session_analyses_session_idx
  on public.session_analyses (session_id);

alter table public.session_analyses enable row level security;

create policy "Users can select own session analyses"
  on public.session_analyses
  for select
  using (
    exists (
      select 1
      from public.sessions s
      where s.id = session_analyses.session_id
        and s.user_id = auth.uid()
    )
  );

create policy "Users can insert own session analyses"
  on public.session_analyses
  for insert
  with check (
    exists (
      select 1
      from public.sessions s
      where s.id = session_analyses.session_id
        and s.user_id = auth.uid()
    )
  );

create policy "Users can update own session analyses"
  on public.session_analyses
  for update
  using (
    exists (
      select 1
      from public.sessions s
      where s.id = session_analyses.session_id
        and s.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.sessions s
      where s.id = session_analyses.session_id
        and s.user_id = auth.uid()
    )
  );

create policy "Users can delete own session analyses"
  on public.session_analyses
  for delete
  using (
    exists (
      select 1
      from public.sessions s
      where s.id = session_analyses.session_id
        and s.user_id = auth.uid()
    )
  );
-- <<< END 20260806_session_attune_flow.sql

-- >>> BEGIN 20260806_journey_metrics.sql
-- Journey visualization metrics (internal 1–100 scores).
-- Stored with session analysis so Journey never re-calls the LLM on load.
-- Numeric scores are never shown in the post-session analysis UI.

alter table public.session_analyses
  add column if not exists journey_metrics jsonb,
  add column if not exists journey_metrics_version text,
  add column if not exists journey_metrics_prompt_version text,
  add column if not exists journey_metrics_model text,
  add column if not exists journey_metrics_scored_at timestamptz;

comment on column public.session_analyses.journey_metrics is
  'Array of { metric, score, level, status } for Journey Y-position. Internal only.';

comment on column public.session_analyses.journey_metrics_version is
  'Rubric/mapping version used when scores were written.';

comment on column public.session_analyses.journey_metrics_prompt_version is
  'Prompt calibration version used when scores were written.';

comment on column public.session_analyses.journey_metrics_model is
  'Model id used when journey metrics were scored.';
-- <<< END 20260806_journey_metrics.sql

-- >>> BEGIN 20260806_profiles_connections.sql
-- Profiles (Haelo username + account role), professional connections,
-- and reusable in-app notifications. Foundation for future Orbit recommendations.

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text,
  username_normalized text,
  account_role text not null default 'user'
    check (account_role in ('user', 'professional')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_normalized_format check (
    username_normalized is null
    or username_normalized ~ '^[a-z0-9]([a-z0-9_]{1,18}[a-z0-9])?$'
  ),
  constraint profiles_username_pair check (
    (username is null and username_normalized is null)
    or (
      username is not null
      and username_normalized is not null
      and lower(username) = username_normalized
    )
  )
);

-- Case-insensitive uniqueness via normalized column.
create unique index if not exists profiles_username_normalized_uidx
  on public.profiles (username_normalized)
  where username_normalized is not null;

create index if not exists profiles_account_role_idx
  on public.profiles (account_role);

alter table public.profiles enable row level security;

-- Users can read only their own profile (no teen directory).
create policy "Users can select own profile"
  on public.profiles
  for select
  using (auth.uid() = id);

-- Backfill-safe: user may create their own default profile row if missing.
create policy "Users can insert own profile"
  on public.profiles
  for insert
  with check (
    auth.uid() = id
    and account_role = 'user'
    and username is null
    and username_normalized is null
  );

create policy "Users can update own profile fields"
  on public.profiles
  for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Keep account_role immutable for clients; username settable only when unset.
-- Service role / SQL editor may change account_role for verified professionals.
create or replace function public.profiles_guard_update()
returns trigger
language plpgsql
as $$
begin
  if new.account_role is distinct from old.account_role
     and coalesce(auth.role(), '') = 'authenticated' then
    raise exception 'account_role cannot be changed by clients';
  end if;

  if old.username_normalized is not null
     and new.username_normalized is distinct from old.username_normalized
     and coalesce(auth.role(), '') = 'authenticated' then
    raise exception 'username cannot be changed once set';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_guard_update on public.profiles;
create trigger profiles_guard_update
  before update on public.profiles
  for each row
  execute function public.profiles_guard_update();

-- Auto-create a profile row for every new auth user.
create or replace function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, account_role)
  values (new.id, 'user')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row
  execute function public.handle_new_user_profile();

-- Backfill profiles for existing auth users.
insert into public.profiles (id, account_role)
select id, 'user'
from auth.users
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Reserved usernames (DB-side enforcement; keep in sync with app list)
-- ---------------------------------------------------------------------------

create or replace function public.is_reserved_username(candidate text)
returns boolean
language sql
immutable
as $$
  select lower(candidate) = any (array[
    'admin',
    'administrator',
    'haelo',
    'support',
    'help',
    'moderator',
    'system',
    'official',
    'staff',
    'counselor',
    'counsellor',
    'professional',
    'root',
    'null',
    'undefined'
  ]);
$$;

-- ---------------------------------------------------------------------------
-- Username helpers (secure RPCs — no profile directory exposure)
-- ---------------------------------------------------------------------------

create or replace function public.normalize_haelo_username(raw text)
returns text
language sql
immutable
as $$
  select nullif(lower(trim(both from regexp_replace(coalesce(raw, ''), '^@+', ''))), '');
$$;

create or replace function public.is_valid_haelo_username(candidate text)
returns boolean
language sql
immutable
as $$
  select
    candidate is not null
    and candidate ~ '^[a-z0-9]([a-z0-9_]{1,18}[a-z0-9])?$'
    and char_length(candidate) between 3 and 20
    and not public.is_reserved_username(candidate);
$$;

-- Availability check for claiming a name (works signed-out for signup).
-- Returns: 'available' | 'invalid' | 'reserved' | 'taken'
create or replace function public.check_username_availability(raw_username text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized text;
  existing_id uuid;
begin
  normalized := public.normalize_haelo_username(raw_username);

  if normalized is null
     or char_length(normalized) < 3
     or char_length(normalized) > 20
     or normalized !~ '^[a-z0-9]([a-z0-9_]{1,18}[a-z0-9])?$' then
    return 'invalid';
  end if;

  if public.is_reserved_username(normalized) then
    return 'reserved';
  end if;

  select id into existing_id
  from public.profiles
  where username_normalized = normalized
  limit 1;

  if existing_id is not null
     and (auth.uid() is null or existing_id <> auth.uid()) then
    return 'taken';
  end if;

  return 'available';
end;
$$;

revoke all on function public.check_username_availability(text) from public;
grant execute on function public.check_username_availability(text) to anon, authenticated;

-- Atomically claim a username (once). Race-safe via unique index.
create or replace function public.claim_username(raw_username text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized text;
  availability text;
  updated_rows int;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  availability := public.check_username_availability(raw_username);
  if availability <> 'available' then
    return jsonb_build_object('ok', false, 'error', availability);
  end if;

  normalized := public.normalize_haelo_username(raw_username);

  update public.profiles
  set
    username = normalized,
    username_normalized = normalized,
    updated_at = now()
  where id = auth.uid()
    and username_normalized is null;

  get diagnostics updated_rows = row_count;

  if updated_rows = 0 then
    -- Already has a username, or profile missing.
    if exists (
      select 1 from public.profiles
      where id = auth.uid() and username_normalized is not null
    ) then
      return jsonb_build_object('ok', false, 'error', 'already_set');
    end if;

    insert into public.profiles (id, username, username_normalized, account_role)
    values (auth.uid(), normalized, normalized, 'user')
    on conflict (id) do update
      set
        username = excluded.username,
        username_normalized = excluded.username_normalized,
        updated_at = now()
      where public.profiles.username_normalized is null;

    get diagnostics updated_rows = row_count;
    if updated_rows = 0 then
      return jsonb_build_object('ok', false, 'error', 'already_set');
    end if;
  end if;

  return jsonb_build_object('ok', true, 'username', normalized);
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'taken');
end;
$$;

revoke all on function public.claim_username(text) from public;
grant execute on function public.claim_username(text) to authenticated;

-- Professional-only exact username lookup. Returns minimal fields.
create or replace function public.search_haelo_username(raw_username text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized text;
  caller_role text;
  found_id uuid;
  found_username text;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  select account_role into caller_role
  from public.profiles
  where id = auth.uid();

  if caller_role is distinct from 'professional' then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  normalized := public.normalize_haelo_username(raw_username);
  if normalized is null or not public.is_valid_haelo_username(normalized) then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  select id, username into found_id, found_username
  from public.profiles
  where username_normalized = normalized
    and account_role = 'user'
  limit 1;

  if found_id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if found_id = auth.uid() then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  return jsonb_build_object(
    'ok', true,
    'user', jsonb_build_object(
      'id', found_id,
      'username', found_username
    )
  );
end;
$$;

revoke all on function public.search_haelo_username(text) from public;
grant execute on function public.search_haelo_username(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Professional connections
-- ---------------------------------------------------------------------------

create table if not exists public.professional_connections (
  id uuid primary key default gen_random_uuid(),
  professional_user_id uuid not null references public.profiles (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'removed')),
  requested_at timestamptz not null default now(),
  responded_at timestamptz,
  removed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint professional_connections_distinct_users check (
    professional_user_id <> user_id
  ),
  constraint professional_connections_pair_unique unique (
    professional_user_id,
    user_id
  )
);

create index if not exists professional_connections_professional_status_idx
  on public.professional_connections (professional_user_id, status);

create index if not exists professional_connections_user_status_idx
  on public.professional_connections (user_id, status);

alter table public.professional_connections enable row level security;

create or replace function public.is_professional_account(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = uid
      and account_role = 'professional'
  );
$$;

revoke all on function public.is_professional_account(uuid) from public;
grant execute on function public.is_professional_account(uuid) to authenticated;

-- Participants can see their own connection rows.
create policy "Participants can select own connections"
  on public.professional_connections
  for select
  using (
    auth.uid() = professional_user_id
    or auth.uid() = user_id
  );

-- Only professionals may create requests as themselves.
create policy "Professionals can insert connection requests"
  on public.professional_connections
  for insert
  with check (
    auth.uid() = professional_user_id
    and public.is_professional_account(auth.uid())
    and status = 'pending'
  );

-- Users respond / remove; professionals may not forge acceptance.
create policy "Users can update own connection responses"
  on public.professional_connections
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Professionals may re-request after cooldown (status → pending) on their rows.
create policy "Professionals can update own connection requests"
  on public.professional_connections
  for update
  using (
    auth.uid() = professional_user_id
    and public.is_professional_account(auth.uid())
  )
  with check (
    auth.uid() = professional_user_id
    and public.is_professional_account(auth.uid())
  );

create or replace function public.professional_connections_guard()
returns trigger
language plpgsql
as $$
declare
  cooldown interval := interval '7 days';
begin
  new.updated_at := now();

  if tg_op = 'INSERT' then
    if not public.is_professional_account(new.professional_user_id) then
      raise exception 'only professionals can create connection requests';
    end if;
    if not exists (
      select 1 from public.profiles
      where id = new.user_id and account_role = 'user'
    ) then
      raise exception 'connection target must be a Haelo user';
    end if;
    new.status := 'pending';
    new.requested_at := coalesce(new.requested_at, now());
    new.responded_at := null;
    new.removed_at := null;
    return new;
  end if;

  -- UPDATE
  if auth.uid() = old.user_id then
    -- Teen may accept / decline pending, or remove accepted.
    if old.status = 'pending' and new.status in ('accepted', 'declined') then
      new.responded_at := now();
      new.removed_at := null;
      return new;
    end if;
    if old.status = 'accepted' and new.status = 'removed' then
      new.removed_at := now();
      return new;
    end if;
    raise exception 'invalid connection status transition for user';
  end if;

  if auth.uid() = old.professional_user_id then
    -- Professional may re-open declined/removed after cooldown → pending.
    if old.status in ('declined', 'removed') and new.status = 'pending' then
      if old.status = 'declined'
         and old.responded_at is not null
         and old.responded_at > now() - cooldown then
        raise exception 'connection request cooldown active';
      end if;
      if old.status = 'removed'
         and old.removed_at is not null
         and old.removed_at > now() - cooldown then
        raise exception 'connection request cooldown active';
      end if;
      new.requested_at := now();
      new.responded_at := null;
      new.removed_at := null;
      return new;
    end if;
    -- Professional may cancel their own pending request → removed.
    if old.status = 'pending' and new.status = 'removed' then
      new.removed_at := now();
      return new;
    end if;
    raise exception 'invalid connection status transition for professional';
  end if;

  raise exception 'not allowed to update this connection';
end;
$$;

drop trigger if exists professional_connections_guard on public.professional_connections;
create trigger professional_connections_guard
  before insert or update on public.professional_connections
  for each row
  execute function public.professional_connections_guard();

-- Authorization helper for future Orbit recommendations.
create or replace function public.can_professional_recommend_to(
  professional_id uuid,
  target_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.professional_connections c
    join public.profiles p on p.id = c.professional_user_id
    where c.professional_user_id = professional_id
      and c.user_id = target_user_id
      and c.status = 'accepted'
      and p.account_role = 'professional'
  );
$$;

revoke all on function public.can_professional_recommend_to(uuid, uuid) from public;
grant execute on function public.can_professional_recommend_to(uuid, uuid) to authenticated;

-- Connection list with counterpart username only (no private profile fields).
create or replace function public.list_my_connections()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    return '[]'::jsonb;
  end if;

  return coalesce(
    (
      select jsonb_agg(row_data order by sort_ts desc)
      from (
        select
          jsonb_build_object(
            'id', c.id,
            'professional_user_id', c.professional_user_id,
            'user_id', c.user_id,
            'status', c.status,
            'requested_at', c.requested_at,
            'responded_at', c.responded_at,
            'removed_at', c.removed_at,
            'created_at', c.created_at,
            'updated_at', c.updated_at,
            'counterpart_username', p.username
          ) as row_data,
          c.updated_at as sort_ts
        from public.professional_connections c
        join public.profiles p
          on p.id = case
            when c.professional_user_id = uid then c.user_id
            else c.professional_user_id
          end
        where (c.professional_user_id = uid or c.user_id = uid)
          and c.status in ('pending', 'accepted')
      ) ranked
    ),
    '[]'::jsonb
  );
end;
$$;

revoke all on function public.list_my_connections() from public;
grant execute on function public.list_my_connections() to authenticated;

-- Pending connection request details for the recipient (Universe notification).
create or replace function public.get_pending_connection_request(connection_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  c public.professional_connections%rowtype;
  pro_username text;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  select * into c
  from public.professional_connections
  where id = connection_id;

  if not found or c.user_id <> uid or c.status <> 'pending' then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  select username into pro_username
  from public.profiles
  where id = c.professional_user_id;

  return jsonb_build_object(
    'ok', true,
    'connection', jsonb_build_object(
      'id', c.id,
      'status', c.status,
      'professional_user_id', c.professional_user_id,
      'professional_username', pro_username,
      'requested_at', c.requested_at
    )
  );
end;
$$;

revoke all on function public.get_pending_connection_request(uuid) from public;
grant execute on function public.get_pending_connection_request(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Notifications (reusable foundation)
-- ---------------------------------------------------------------------------

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null
    check (type in ('connection_request')),
  reference_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

create index if not exists notifications_user_unread_idx
  on public.notifications (user_id)
  where read_at is null;

create index if not exists notifications_reference_idx
  on public.notifications (type, reference_id);

alter table public.notifications enable row level security;

create policy "Users can select own notifications"
  on public.notifications
  for select
  using (auth.uid() = user_id);

create policy "Users can update own notifications"
  on public.notifications
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Inserts via security definer trigger / functions only (no direct client insert).
create or replace function public.create_connection_request_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    insert into public.notifications (user_id, type, reference_id)
    values (new.user_id, 'connection_request', new.id);
  elsif tg_op = 'UPDATE'
       and new.status = 'pending'
       and old.status is distinct from 'pending' then
    insert into public.notifications (user_id, type, reference_id)
    values (new.user_id, 'connection_request', new.id);
  elsif tg_op = 'UPDATE'
       and old.status = 'pending'
       and new.status is distinct from 'pending' then
    delete from public.notifications
    where type = 'connection_request'
      and reference_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists connection_request_notification on public.professional_connections;
create trigger connection_request_notification
  after insert or update on public.professional_connections
  for each row
  execute function public.create_connection_request_notification();
-- <<< END 20260806_profiles_connections.sql

-- >>> BEGIN 20260806_username_availability_anon.sql
-- Allow username availability checks during signup (before a session exists).
-- Still returns only a status string — never profile rows.

create or replace function public.check_username_availability(raw_username text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized text;
  existing_id uuid;
begin
  normalized := public.normalize_haelo_username(raw_username);

  if normalized is null
     or char_length(normalized) < 3
     or char_length(normalized) > 20
     or normalized !~ '^[a-z0-9]([a-z0-9_]{1,18}[a-z0-9])?$' then
    return 'invalid';
  end if;

  if public.is_reserved_username(normalized) then
    return 'reserved';
  end if;

  select id into existing_id
  from public.profiles
  where username_normalized = normalized
  limit 1;

  -- During signup there is no auth.uid(); after login, allow keeping your own name.
  if existing_id is not null
     and (auth.uid() is null or existing_id <> auth.uid()) then
    return 'taken';
  end if;

  return 'available';
end;
$$;

revoke all on function public.check_username_availability(text) from public;
grant execute on function public.check_username_availability(text) to anon, authenticated;
-- <<< END 20260806_username_availability_anon.sql

-- >>> BEGIN 20260806_orbits.sql
-- Orbits: guided situational sequences separate from normal planet progression.
-- Content definitions live in version-controlled TypeScript.
-- This migration stores user progress, summative analyses, and session tagging.

-- ---------------------------------------------------------------------------
-- Extend sessions for Orbit-sourced recordings (reuse recording pipeline).
-- ---------------------------------------------------------------------------

alter table public.sessions
  drop constraint if exists sessions_source_check;

alter table public.sessions
  add constraint sessions_source_check
  check (source in ('planet', 'daily', 'orbit'));

alter table public.sessions
  add column if not exists orbit_key text;

alter table public.sessions
  add column if not exists orbit_question_key text;

alter table public.sessions
  add column if not exists user_orbit_progress_id uuid;

alter table public.sessions
  add column if not exists orbit_version integer;

create index if not exists sessions_user_orbit_progress_idx
  on public.sessions (user_orbit_progress_id)
  where source = 'orbit';

create index if not exists sessions_user_orbit_key_idx
  on public.sessions (user_id, orbit_key)
  where source = 'orbit';

-- ---------------------------------------------------------------------------
-- User Orbit progress (resumable, versioned against content).
-- ---------------------------------------------------------------------------

create table if not exists public.user_orbit_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  orbit_key text not null,
  status text not null default 'not_started'
    check (status in ('not_started', 'in_progress', 'completed')),
  current_question_index integer not null default 1
    check (current_question_index >= 1 and current_question_index <= 6),
  started_at timestamptz,
  last_activity_at timestamptz,
  completed_at timestamptz,
  summative_analysis_id uuid,
  orbit_version integer not null default 1,
  -- Snapshot of title at start so Journey history survives content edits.
  orbit_title_snapshot text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, orbit_key)
);

create index if not exists user_orbit_progress_user_status_idx
  on public.user_orbit_progress (user_id, status);

create index if not exists user_orbit_progress_user_activity_idx
  on public.user_orbit_progress (user_id, last_activity_at desc nulls last);

alter table public.user_orbit_progress enable row level security;

create policy "Users can select own orbit progress"
  on public.user_orbit_progress
  for select
  using (auth.uid() = user_id);

create policy "Users can insert own orbit progress"
  on public.user_orbit_progress
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update own orbit progress"
  on public.user_orbit_progress
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own orbit progress"
  on public.user_orbit_progress
  for delete
  using (auth.uid() = user_id);

-- Link sessions.user_orbit_progress_id → progress (after table exists).
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'sessions_user_orbit_progress_id_fkey'
  ) then
    alter table public.sessions
      add constraint sessions_user_orbit_progress_id_fkey
      foreign key (user_orbit_progress_id)
      references public.user_orbit_progress (id)
      on delete set null;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Summative Orbit analysis (generated after all 6 questions complete).
-- ---------------------------------------------------------------------------

create table if not exists public.orbit_summative_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  orbit_key text not null,
  user_orbit_progress_id uuid not null
    references public.user_orbit_progress (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'ready', 'failed')),
  -- Structured sections; schema may evolve over time.
  analysis_json jsonb,
  practice_prompt text,
  model_metadata jsonb,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (user_orbit_progress_id)
);

create index if not exists orbit_summative_analyses_user_idx
  on public.orbit_summative_analyses (user_id, created_at desc);

alter table public.orbit_summative_analyses enable row level security;

create policy "Users can select own orbit summative analyses"
  on public.orbit_summative_analyses
  for select
  using (auth.uid() = user_id);

create policy "Users can insert own orbit summative analyses"
  on public.orbit_summative_analyses
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update own orbit summative analyses"
  on public.orbit_summative_analyses
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own orbit summative analyses"
  on public.orbit_summative_analyses
  for delete
  using (auth.uid() = user_id);

-- Optional FK from progress → analysis (circular; set after both exist).
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'user_orbit_progress_summative_analysis_id_fkey'
  ) then
    alter table public.user_orbit_progress
      add constraint user_orbit_progress_summative_analysis_id_fkey
      foreign key (summative_analysis_id)
      references public.orbit_summative_analyses (id)
      on delete set null;
  end if;
end $$;
-- <<< END 20260806_orbits.sql

-- >>> BEGIN 20260807_professional_profiles.sql
-- Professional profile extension for Haelo professional accounts.
-- account_role remains on public.profiles ('user' | 'professional').
-- UI copy may say "Personal" for role = user.

create table if not exists public.professional_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  display_name text not null,
  professional_type text not null
    check (
      professional_type in (
        'school_counselor',
        'therapist',
        'psychologist',
        'educator',
        'coach_or_mentor',
        'other'
      )
    ),
  organization_name text,
  verification_status text not null default 'verified'
    check (verification_status in ('pending', 'verified', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists professional_profiles_verification_idx
  on public.professional_profiles (verification_status);

alter table public.professional_profiles enable row level security;

-- Professionals can read their own professional profile.
create policy "Professionals can select own professional profile"
  on public.professional_profiles
  for select
  using (auth.uid() = user_id);

-- Updates to verification_status are blocked for clients (see trigger).
create policy "Professionals can update own professional profile fields"
  on public.professional_profiles
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- No direct client inserts — use complete_professional_signup RPC.
create or replace function public.professional_profiles_guard()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();

  if tg_op = 'UPDATE'
     and new.verification_status is distinct from old.verification_status
     and coalesce(auth.role(), '') = 'authenticated'
     and coalesce(current_setting('haelo.bypass_profile_guard', true), '') <> 'on'
  then
    raise exception 'verification_status cannot be changed by clients';
  end if;

  if tg_op = 'UPDATE'
     and new.user_id is distinct from old.user_id then
    raise exception 'user_id cannot be changed';
  end if;

  return new;
end;
$$;

drop trigger if exists professional_profiles_guard on public.professional_profiles;
create trigger professional_profiles_guard
  before update on public.professional_profiles
  for each row
  execute function public.professional_profiles_guard();

-- Allow trusted RPCs to set account_role / verification during provisioning.
create or replace function public.profiles_guard_update()
returns trigger
language plpgsql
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

  new.updated_at := now();
  return new;
end;
$$;

-- Atomically finish professional signup for the authenticated user.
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
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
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

  -- Ensure a base profile row exists.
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
    'verified'
  )
  on conflict (user_id) do update
  set
    display_name = excluded.display_name,
    professional_type = excluded.professional_type,
    organization_name = excluded.organization_name,
    verification_status = 'verified',
    updated_at = now();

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
    normalized := coalesce(claim_result->>'username', public.normalize_haelo_username(p_raw_username));
  end if;

  return jsonb_build_object(
    'ok', true,
    'username', normalized,
    'verification_status', 'verified'
  );
end;
$$;

revoke all on function public.complete_professional_signup(text, text, text, text) from public;
grant execute on function public.complete_professional_signup(text, text, text, text) to authenticated;

-- Helper: is this professional verified?
create or replace function public.is_verified_professional(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    join public.professional_profiles pp on pp.user_id = p.id
    where p.id = uid
      and p.account_role = 'professional'
      and pp.verification_status = 'verified'
  );
$$;

revoke all on function public.is_verified_professional(uuid) from public;
grant execute on function public.is_verified_professional(uuid) to authenticated;

-- Tighten connection search / requests to verified professionals going forward.
-- Keep is_professional_account for role checks; add verified gate for teen-facing actions.
create or replace function public.is_verified_professional_account(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_verified_professional(uid);
$$;

revoke all on function public.is_verified_professional_account(uuid) from public;
grant execute on function public.is_verified_professional_account(uuid) to authenticated;

-- Update search to require verified professional.
create or replace function public.search_haelo_username(raw_username text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized text;
  caller_role text;
  found_id uuid;
  found_username text;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  select account_role into caller_role
  from public.profiles
  where id = auth.uid();

  if caller_role is distinct from 'professional' then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  if not public.is_verified_professional(auth.uid()) then
    return jsonb_build_object('ok', false, 'error', 'verification_pending');
  end if;

  normalized := public.normalize_haelo_username(raw_username);
  if normalized is null or not public.is_valid_haelo_username(normalized) then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  select id, username into found_id, found_username
  from public.profiles
  where username_normalized = normalized
    and account_role = 'user'
  limit 1;

  if found_id is null or found_id = auth.uid() then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  return jsonb_build_object(
    'ok', true,
    'user', jsonb_build_object(
      'id', found_id,
      'username', found_username
    )
  );
end;
$$;

-- Connection insert policy: require verified professional.
drop policy if exists "Professionals can insert connection requests"
  on public.professional_connections;

create policy "Verified professionals can insert connection requests"
  on public.professional_connections
  for insert
  with check (
    auth.uid() = professional_user_id
    and public.is_verified_professional(auth.uid())
    and status = 'pending'
  );

drop policy if exists "Professionals can update own connection requests"
  on public.professional_connections;

create policy "Verified professionals can update own connection requests"
  on public.professional_connections
  for update
  using (
    auth.uid() = professional_user_id
    and public.is_verified_professional(auth.uid())
  )
  with check (
    auth.uid() = professional_user_id
    and public.is_verified_professional(auth.uid())
  );

-- Guard trigger: only verified professionals may create/reopen requests.
create or replace function public.professional_connections_guard()
returns trigger
language plpgsql
as $$
declare
  cooldown interval := interval '7 days';
begin
  new.updated_at := now();

  if tg_op = 'INSERT' then
    if not public.is_verified_professional(new.professional_user_id) then
      raise exception 'only verified professionals can create connection requests';
    end if;
    if not exists (
      select 1 from public.profiles
      where id = new.user_id and account_role = 'user'
    ) then
      raise exception 'connection target must be a Haelo user';
    end if;
    new.status := 'pending';
    new.requested_at := coalesce(new.requested_at, now());
    new.responded_at := null;
    new.removed_at := null;
    return new;
  end if;

  if auth.uid() = old.user_id then
    if old.status = 'pending' and new.status in ('accepted', 'declined') then
      new.responded_at := now();
      new.removed_at := null;
      return new;
    end if;
    if old.status = 'accepted' and new.status = 'removed' then
      new.removed_at := now();
      return new;
    end if;
    raise exception 'invalid connection status transition for user';
  end if;

  if auth.uid() = old.professional_user_id then
    if not public.is_verified_professional(auth.uid()) then
      raise exception 'only verified professionals can update connection requests';
    end if;
    if old.status in ('declined', 'removed') and new.status = 'pending' then
      if old.status = 'declined'
         and old.responded_at is not null
         and old.responded_at > now() - cooldown then
        raise exception 'connection request cooldown active';
      end if;
      if old.status = 'removed'
         and old.removed_at is not null
         and old.removed_at > now() - cooldown then
        raise exception 'connection request cooldown active';
      end if;
      new.requested_at := now();
      new.responded_at := null;
      new.removed_at := null;
      return new;
    end if;
    if old.status = 'pending' and new.status = 'removed' then
      new.removed_at := now();
      return new;
    end if;
    raise exception 'invalid connection status transition for professional';
  end if;

  raise exception 'not allowed to update this connection';
end;
$$;

create or replace function public.can_professional_recommend_to(
  professional_id uuid,
  target_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.professional_connections c
    join public.profiles p on p.id = c.professional_user_id
    join public.professional_profiles pp on pp.user_id = c.professional_user_id
    where c.professional_user_id = professional_id
      and c.user_id = target_user_id
      and c.status = 'accepted'
      and p.account_role = 'professional'
      and pp.verification_status = 'verified'
  );
$$;
-- <<< END 20260807_professional_profiles.sql

-- >>> BEGIN 20260807_remove_professional_verification_gate.sql
-- Remove professional verification gating.
-- All professionals (existing + new) are treated as active immediately.

-- Existing accounts: clear pending/rejected → verified
update public.professional_profiles
set
  verification_status = 'verified',
  updated_at = now()
where verification_status is distinct from 'verified';

-- New rows default to verified (column kept for possible future use).
alter table public.professional_profiles
  alter column verification_status set default 'verified';

-- Signup creates verified professionals.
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
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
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
    'verified'
  )
  on conflict (user_id) do update
  set
    display_name = excluded.display_name,
    professional_type = excluded.professional_type,
    organization_name = excluded.organization_name,
    verification_status = 'verified',
    updated_at = now();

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
    normalized := coalesce(claim_result->>'username', public.normalize_haelo_username(p_raw_username));
  end if;

  return jsonb_build_object(
    'ok', true,
    'username', normalized,
    'verification_status', 'verified'
  );
end;
$$;

-- Professional helpers: role is enough (no verification gate).
create or replace function public.is_verified_professional(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_professional_account(uid);
$$;

create or replace function public.search_haelo_username(raw_username text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized text;
  caller_role text;
  found_id uuid;
  found_username text;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  select account_role into caller_role
  from public.profiles
  where id = auth.uid();

  if caller_role is distinct from 'professional' then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  normalized := public.normalize_haelo_username(raw_username);
  if normalized is null or not public.is_valid_haelo_username(normalized) then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  select id, username into found_id, found_username
  from public.profiles
  where username_normalized = normalized
    and account_role = 'user'
  limit 1;

  if found_id is null or found_id = auth.uid() then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  return jsonb_build_object(
    'ok', true,
    'user', jsonb_build_object(
      'id', found_id,
      'username', found_username
    )
  );
end;
$$;

drop policy if exists "Verified professionals can insert connection requests"
  on public.professional_connections;
drop policy if exists "Professionals can insert connection requests"
  on public.professional_connections;

create policy "Professionals can insert connection requests"
  on public.professional_connections
  for insert
  with check (
    auth.uid() = professional_user_id
    and public.is_professional_account(auth.uid())
    and status = 'pending'
  );

drop policy if exists "Verified professionals can update own connection requests"
  on public.professional_connections;
drop policy if exists "Professionals can update own connection requests"
  on public.professional_connections;

create policy "Professionals can update own connection requests"
  on public.professional_connections
  for update
  using (
    auth.uid() = professional_user_id
    and public.is_professional_account(auth.uid())
  )
  with check (
    auth.uid() = professional_user_id
    and public.is_professional_account(auth.uid())
  );

create or replace function public.professional_connections_guard()
returns trigger
language plpgsql
as $$
declare
  cooldown interval := interval '7 days';
begin
  new.updated_at := now();

  if tg_op = 'INSERT' then
    if not public.is_professional_account(new.professional_user_id) then
      raise exception 'only professionals can create connection requests';
    end if;
    if not exists (
      select 1 from public.profiles
      where id = new.user_id and account_role = 'user'
    ) then
      raise exception 'connection target must be a Haelo user';
    end if;
    new.status := 'pending';
    new.requested_at := coalesce(new.requested_at, now());
    new.responded_at := null;
    new.removed_at := null;
    return new;
  end if;

  if auth.uid() = old.user_id then
    if old.status = 'pending' and new.status in ('accepted', 'declined') then
      new.responded_at := now();
      new.removed_at := null;
      return new;
    end if;
    if old.status = 'accepted' and new.status = 'removed' then
      new.removed_at := now();
      return new;
    end if;
    raise exception 'invalid connection status transition for user';
  end if;

  if auth.uid() = old.professional_user_id then
    if not public.is_professional_account(auth.uid()) then
      raise exception 'only professionals can update connection requests';
    end if;
    if old.status in ('declined', 'removed') and new.status = 'pending' then
      if old.status = 'declined'
         and old.responded_at is not null
         and old.responded_at > now() - cooldown then
        raise exception 'connection request cooldown active';
      end if;
      if old.status = 'removed'
         and old.removed_at is not null
         and old.removed_at > now() - cooldown then
        raise exception 'connection request cooldown active';
      end if;
      new.requested_at := now();
      new.responded_at := null;
      new.removed_at := null;
      return new;
    end if;
    if old.status = 'pending' and new.status = 'removed' then
      new.removed_at := now();
      return new;
    end if;
    raise exception 'invalid connection status transition for professional';
  end if;

  raise exception 'not allowed to update this connection';
end;
$$;

create or replace function public.can_professional_recommend_to(
  professional_id uuid,
  target_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.professional_connections c
    join public.profiles p on p.id = c.professional_user_id
    where c.professional_user_id = professional_id
      and c.user_id = target_user_id
      and c.status = 'accepted'
      and p.account_role = 'professional'
  );
$$;
-- <<< END 20260807_remove_professional_verification_gate.sql

-- >>> BEGIN 20260808_fix_connection_guard_rls.sql
-- Fix connection request inserts blocked by profiles RLS.
-- professional_connections_guard was not SECURITY DEFINER, so the exists()
-- check on the target profile could not see other users' rows and raised
-- "connection target must be a Haelo user" even for valid personal accounts.

create or replace function public.is_haelo_personal_user(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = uid
      and account_role = 'user'
  );
$$;

revoke all on function public.is_haelo_personal_user(uuid) from public;
grant execute on function public.is_haelo_personal_user(uuid) to authenticated;

create or replace function public.professional_connections_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  cooldown interval := interval '7 days';
begin
  new.updated_at := now();

  if tg_op = 'INSERT' then
    if not public.is_professional_account(new.professional_user_id) then
      raise exception 'only professionals can create connection requests';
    end if;
    if not public.is_haelo_personal_user(new.user_id) then
      raise exception 'connection target must be a Haelo user';
    end if;
    new.status := 'pending';
    new.requested_at := coalesce(new.requested_at, now());
    new.responded_at := null;
    new.removed_at := null;
    return new;
  end if;

  if auth.uid() = old.user_id then
    if old.status = 'pending' and new.status in ('accepted', 'declined') then
      new.responded_at := now();
      new.removed_at := null;
      return new;
    end if;
    if old.status = 'accepted' and new.status = 'removed' then
      new.removed_at := now();
      return new;
    end if;
    raise exception 'invalid connection status transition for user';
  end if;

  if auth.uid() = old.professional_user_id then
    if not public.is_professional_account(auth.uid()) then
      raise exception 'only professionals can update connection requests';
    end if;
    if old.status in ('declined', 'removed') and new.status = 'pending' then
      if old.status = 'declined'
         and old.responded_at is not null
         and old.responded_at > now() - cooldown then
        raise exception 'connection request cooldown active';
      end if;
      if old.status = 'removed'
         and old.removed_at is not null
         and old.removed_at > now() - cooldown then
        raise exception 'connection request cooldown active';
      end if;
      new.requested_at := now();
      new.responded_at := null;
      new.removed_at := null;
      return new;
    end if;
    if old.status = 'pending' and new.status = 'removed' then
      new.removed_at := now();
      return new;
    end if;
    raise exception 'invalid connection status transition for professional';
  end if;

  raise exception 'not allowed to update this connection';
end;
$$;
-- <<< END 20260808_fix_connection_guard_rls.sql

-- >>> BEGIN 20260808_orbit_recommendations.sql
-- Orbit recommendations: professional → connected personal user.
-- Also: extend notifications, link progress, reminder job helper.

-- Ensure personal-user helper exists before recommendation RPCs use it.
create or replace function public.is_haelo_personal_user(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = uid
      and account_role = 'user'
  );
$$;

revoke all on function public.is_haelo_personal_user(uuid) from public;
grant execute on function public.is_haelo_personal_user(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Notifications: allow recommendation types
-- ---------------------------------------------------------------------------

alter table public.notifications
  drop constraint if exists notifications_type_check;

alter table public.notifications
  add constraint notifications_type_check
  check (
    type in (
      'connection_request',
      'orbit_recommendation',
      'orbit_recommendation_reminder'
    )
  );

-- ---------------------------------------------------------------------------
-- orbit_recommendations
-- ---------------------------------------------------------------------------

create table if not exists public.orbit_recommendations (
  id uuid primary key default gen_random_uuid(),
  professional_user_id uuid not null references public.profiles (id) on delete cascade,
  recipient_user_id uuid not null references public.profiles (id) on delete cascade,
  connection_id uuid not null references public.professional_connections (id) on delete restrict,
  orbit_key text not null,
  orbit_version integer not null default 1,
  purpose text not null,
  personal_message text,
  status text not null default 'new'
    check (status in ('new', 'viewed', 'started', 'completed', 'dismissed')),
  created_at timestamptz not null default now(),
  viewed_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  dismissed_at timestamptz,
  reminder_sent_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint orbit_recommendations_distinct_users check (
    professional_user_id <> recipient_user_id
  ),
  constraint orbit_recommendations_purpose_len check (
    char_length(trim(purpose)) between 1 and 160
  ),
  constraint orbit_recommendations_message_len check (
    personal_message is null
    or char_length(trim(personal_message)) between 1 and 500
  )
);

create index if not exists orbit_recommendations_recipient_status_idx
  on public.orbit_recommendations (recipient_user_id, status, created_at desc);

create index if not exists orbit_recommendations_professional_idx
  on public.orbit_recommendations (professional_user_id, created_at desc);

create index if not exists orbit_recommendations_connection_idx
  on public.orbit_recommendations (connection_id);

-- At most one active (new/viewed/started) recommendation per pro+recipient+orbit.
create unique index if not exists orbit_recommendations_active_unique
  on public.orbit_recommendations (professional_user_id, recipient_user_id, orbit_key)
  where status in ('new', 'viewed', 'started');

alter table public.orbit_recommendations enable row level security;

-- Recipients read their own recommendations.
create policy "Recipients can select own recommendations"
  on public.orbit_recommendations
  for select
  using (auth.uid() = recipient_user_id);

-- Professionals read recommendations they sent (metadata only; no private teen data joined).
create policy "Professionals can select own sent recommendations"
  on public.orbit_recommendations
  for select
  using (
    auth.uid() = professional_user_id
    and public.is_professional_account(auth.uid())
  );

-- No direct client inserts/updates for professionals — use security definer RPCs.
-- Recipients may update lifecycle fields only via guarded RPC / trigger.

create or replace function public.orbit_recommendations_immutable_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' then
    if new.professional_user_id is distinct from old.professional_user_id
       or new.recipient_user_id is distinct from old.recipient_user_id
       or new.connection_id is distinct from old.connection_id
       or new.orbit_key is distinct from old.orbit_key
       or new.orbit_version is distinct from old.orbit_version
       or new.purpose is distinct from old.purpose
       or new.personal_message is distinct from old.personal_message
    then
      raise exception 'recommendation sender fields are immutable';
    end if;
    new.updated_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists orbit_recommendations_immutable_guard
  on public.orbit_recommendations;
create trigger orbit_recommendations_immutable_guard
  before update on public.orbit_recommendations
  for each row
  execute function public.orbit_recommendations_immutable_guard();

-- Recipient lifecycle updates (viewed / started / completed / dismissed).
create policy "Recipients can update own recommendation lifecycle"
  on public.orbit_recommendations
  for update
  using (auth.uid() = recipient_user_id)
  with check (auth.uid() = recipient_user_id);

-- ---------------------------------------------------------------------------
-- Link Orbit progress → recommendation (optional)
-- ---------------------------------------------------------------------------

alter table public.user_orbit_progress
  add column if not exists source_recommendation_id uuid
    references public.orbit_recommendations (id) on delete set null;

create index if not exists user_orbit_progress_source_recommendation_idx
  on public.user_orbit_progress (source_recommendation_id)
  where source_recommendation_id is not null;

-- ---------------------------------------------------------------------------
-- Create recommendation + notification (atomic)
-- ---------------------------------------------------------------------------

create or replace function public.create_orbit_recommendation(
  p_recipient_user_id uuid,
  p_orbit_key text,
  p_orbit_version integer,
  p_purpose text,
  p_personal_message text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  conn public.professional_connections%rowtype;
  purpose_clean text;
  message_clean text;
  rec public.orbit_recommendations%rowtype;
  existing_id uuid;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  if not public.is_professional_account(uid) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  if p_recipient_user_id is null or p_recipient_user_id = uid then
    return jsonb_build_object('ok', false, 'error', 'invalid_recipient');
  end if;

  if p_orbit_key is null or length(trim(p_orbit_key)) < 1 then
    return jsonb_build_object('ok', false, 'error', 'invalid_orbit');
  end if;

  if p_orbit_version is null or p_orbit_version < 1 then
    return jsonb_build_object('ok', false, 'error', 'invalid_orbit_version');
  end if;

  purpose_clean := trim(coalesce(p_purpose, ''));
  if char_length(purpose_clean) < 1 or char_length(purpose_clean) > 160 then
    return jsonb_build_object('ok', false, 'error', 'invalid_purpose');
  end if;

  message_clean := nullif(trim(coalesce(p_personal_message, '')), '');
  if message_clean is not null and char_length(message_clean) > 500 then
    return jsonb_build_object('ok', false, 'error', 'invalid_message');
  end if;

  if not public.is_haelo_personal_user(p_recipient_user_id) then
    return jsonb_build_object('ok', false, 'error', 'invalid_recipient');
  end if;

  select * into conn
  from public.professional_connections
  where professional_user_id = uid
    and user_id = p_recipient_user_id
    and status = 'accepted'
  limit 1;

  if conn.id is null then
    return jsonb_build_object('ok', false, 'error', 'not_connected');
  end if;

  if not public.can_professional_recommend_to(uid, p_recipient_user_id) then
    return jsonb_build_object('ok', false, 'error', 'not_connected');
  end if;

  select id into existing_id
  from public.orbit_recommendations
  where professional_user_id = uid
    and recipient_user_id = p_recipient_user_id
    and orbit_key = trim(p_orbit_key)
    and status in ('new', 'viewed', 'started')
  limit 1;

  if existing_id is not null then
    return jsonb_build_object(
      'ok', false,
      'error', 'duplicate_active',
      'recommendation_id', existing_id
    );
  end if;

  insert into public.orbit_recommendations (
    professional_user_id,
    recipient_user_id,
    connection_id,
    orbit_key,
    orbit_version,
    purpose,
    personal_message,
    status
  )
  values (
    uid,
    p_recipient_user_id,
    conn.id,
    trim(p_orbit_key),
    p_orbit_version,
    purpose_clean,
    message_clean,
    'new'
  )
  returning * into rec;

  insert into public.notifications (user_id, type, reference_id)
  values (p_recipient_user_id, 'orbit_recommendation', rec.id);

  return jsonb_build_object(
    'ok', true,
    'recommendation', jsonb_build_object(
      'id', rec.id,
      'orbit_key', rec.orbit_key,
      'status', rec.status,
      'created_at', rec.created_at
    )
  );
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'duplicate_active');
end;
$$;

revoke all on function public.create_orbit_recommendation(uuid, text, integer, text, text) from public;
grant execute on function public.create_orbit_recommendation(uuid, text, integer, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Recipient lifecycle helpers
-- ---------------------------------------------------------------------------

create or replace function public.mark_orbit_recommendation_viewed(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  rec public.orbit_recommendations%rowtype;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  select * into rec
  from public.orbit_recommendations
  where id = p_id and recipient_user_id = uid
  for update;

  if rec.id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if rec.status = 'new' then
    update public.orbit_recommendations
    set status = 'viewed', viewed_at = coalesce(viewed_at, now()), updated_at = now()
    where id = rec.id
    returning * into rec;
  end if;

  update public.notifications
  set read_at = coalesce(read_at, now())
  where user_id = uid
    and type in ('orbit_recommendation', 'orbit_recommendation_reminder')
    and reference_id = rec.id
    and read_at is null;

  return jsonb_build_object('ok', true, 'status', rec.status);
end;
$$;

revoke all on function public.mark_orbit_recommendation_viewed(uuid) from public;
grant execute on function public.mark_orbit_recommendation_viewed(uuid) to authenticated;

create or replace function public.mark_orbit_recommendation_started(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  rec public.orbit_recommendations%rowtype;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  select * into rec
  from public.orbit_recommendations
  where id = p_id and recipient_user_id = uid
  for update;

  if rec.id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if rec.status in ('dismissed', 'completed') then
    return jsonb_build_object('ok', false, 'error', 'invalid_status', 'status', rec.status);
  end if;

  if rec.status is distinct from 'started' then
    update public.orbit_recommendations
    set
      status = 'started',
      viewed_at = coalesce(viewed_at, now()),
      started_at = coalesce(started_at, now()),
      updated_at = now()
    where id = rec.id
    returning * into rec;
  end if;

  return jsonb_build_object('ok', true, 'status', rec.status);
end;
$$;

revoke all on function public.mark_orbit_recommendation_started(uuid) from public;
grant execute on function public.mark_orbit_recommendation_started(uuid) to authenticated;

create or replace function public.dismiss_orbit_recommendation(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  rec public.orbit_recommendations%rowtype;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  select * into rec
  from public.orbit_recommendations
  where id = p_id and recipient_user_id = uid
  for update;

  if rec.id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if rec.status in ('completed', 'dismissed') then
    return jsonb_build_object('ok', true, 'status', rec.status);
  end if;

  update public.orbit_recommendations
  set
    status = 'dismissed',
    dismissed_at = now(),
    updated_at = now()
  where id = rec.id
  returning * into rec;

  delete from public.notifications
  where user_id = uid
    and type in ('orbit_recommendation', 'orbit_recommendation_reminder')
    and reference_id = rec.id;

  return jsonb_build_object('ok', true, 'status', rec.status);
end;
$$;

revoke all on function public.dismiss_orbit_recommendation(uuid) from public;
grant execute on function public.dismiss_orbit_recommendation(uuid) to authenticated;

create or replace function public.complete_orbit_recommendation_for_progress(
  p_progress_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  progress public.user_orbit_progress%rowtype;
begin
  select * into progress
  from public.user_orbit_progress
  where id = p_progress_id;

  if progress.id is null then
    return;
  end if;

  -- Complete linked recommendation if present.
  if progress.source_recommendation_id is not null then
    update public.orbit_recommendations
    set
      status = 'completed',
      completed_at = coalesce(completed_at, now()),
      updated_at = now()
    where id = progress.source_recommendation_id
      and recipient_user_id = progress.user_id
      and status in ('new', 'viewed', 'started');
  end if;

  -- Also complete any active recommendation for this orbit+user (same orbit, any pro).
  update public.orbit_recommendations
  set
    status = 'completed',
    completed_at = coalesce(completed_at, now()),
    updated_at = now()
  where recipient_user_id = progress.user_id
    and orbit_key = progress.orbit_key
    and status in ('new', 'viewed', 'started');

  delete from public.notifications n
  using public.orbit_recommendations r
  where n.reference_id = r.id
    and n.user_id = progress.user_id
    and n.type in ('orbit_recommendation', 'orbit_recommendation_reminder')
    and r.recipient_user_id = progress.user_id
    and r.orbit_key = progress.orbit_key
    and r.status = 'completed';
end;
$$;

revoke all on function public.complete_orbit_recommendation_for_progress(uuid) from public;
-- Called from app server with user session; also grant authenticated for RPC use.
grant execute on function public.complete_orbit_recommendation_for_progress(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Detail fetch for recipient (includes professional username safely)
-- ---------------------------------------------------------------------------

create or replace function public.get_orbit_recommendation_detail(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  rec public.orbit_recommendations%rowtype;
  pro_username text;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  select * into rec
  from public.orbit_recommendations
  where id = p_id
    and (
      recipient_user_id = uid
      or (
        professional_user_id = uid
        and public.is_professional_account(uid)
      )
    );

  if rec.id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  select username into pro_username
  from public.profiles
  where id = rec.professional_user_id;

  return jsonb_build_object(
    'ok', true,
    'recommendation', jsonb_build_object(
      'id', rec.id,
      'professional_user_id', rec.professional_user_id,
      'recipient_user_id', rec.recipient_user_id,
      'connection_id', rec.connection_id,
      'orbit_key', rec.orbit_key,
      'orbit_version', rec.orbit_version,
      'purpose', rec.purpose,
      'personal_message', rec.personal_message,
      'status', rec.status,
      'created_at', rec.created_at,
      'viewed_at', rec.viewed_at,
      'started_at', rec.started_at,
      'completed_at', rec.completed_at,
      'dismissed_at', rec.dismissed_at,
      'reminder_sent_at', rec.reminder_sent_at,
      'updated_at', rec.updated_at,
      'professional_username', pro_username
    )
  );
end;
$$;

revoke all on function public.get_orbit_recommendation_detail(uuid) from public;
grant execute on function public.get_orbit_recommendation_detail(uuid) to authenticated;

-- Active recommendations for the signed-in recipient (with professional username).
create or replace function public.list_my_active_orbit_recommendations()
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

  return jsonb_build_object(
    'ok', true,
    'recommendations', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', rec.id,
            'professional_user_id', rec.professional_user_id,
            'recipient_user_id', rec.recipient_user_id,
            'connection_id', rec.connection_id,
            'orbit_key', rec.orbit_key,
            'orbit_version', rec.orbit_version,
            'purpose', rec.purpose,
            'personal_message', rec.personal_message,
            'status', rec.status,
            'created_at', rec.created_at,
            'viewed_at', rec.viewed_at,
            'started_at', rec.started_at,
            'completed_at', rec.completed_at,
            'dismissed_at', rec.dismissed_at,
            'reminder_sent_at', rec.reminder_sent_at,
            'updated_at', rec.updated_at,
            'professional_username', p.username
          )
          order by rec.created_at desc
        )
        from public.orbit_recommendations rec
        left join public.profiles p on p.id = rec.professional_user_id
        where rec.recipient_user_id = uid
          and rec.status in ('new', 'viewed')
      ),
      '[]'::jsonb
    )
  );
end;
$$;

revoke all on function public.list_my_active_orbit_recommendations() from public;
grant execute on function public.list_my_active_orbit_recommendations() to authenticated;

-- ---------------------------------------------------------------------------
-- One-time 7-day reminder (call from cron / Edge Function with service role)
-- ---------------------------------------------------------------------------

create or replace function public.process_orbit_recommendation_reminders(
  p_days integer default 7,
  p_limit integer default 100
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  created_count integer := 0;
begin
  for r in
    select rec.id as rec_id, rec.recipient_user_id
    from public.orbit_recommendations rec
    where rec.status in ('new', 'viewed')
      and rec.reminder_sent_at is null
      and rec.started_at is null
      and rec.dismissed_at is null
      and rec.created_at <= now() - make_interval(days => greatest(p_days, 1))
      and exists (
        select 1
        from public.professional_connections c
        where c.id = rec.connection_id
          and c.status = 'accepted'
      )
    order by rec.created_at asc
    limit greatest(p_limit, 1)
  loop
    update public.orbit_recommendations
    set reminder_sent_at = now(), updated_at = now()
    where id = r.rec_id
      and reminder_sent_at is null;

    if found then
      insert into public.notifications (user_id, type, reference_id)
      values (r.recipient_user_id, 'orbit_recommendation_reminder', r.rec_id);
      created_count := created_count + 1;
    end if;
  end loop;

  return jsonb_build_object('ok', true, 'reminders_created', created_count);
end;
$$;

revoke all on function public.process_orbit_recommendation_reminders(integer, integer) from public;
-- Invoke with service_role from cron / Edge Function (bypasses revoke for that role).

-- Keep is_haelo_personal_user grant (created at top of this migration).
-- <<< END 20260808_orbit_recommendations.sql

-- >>> BEGIN 20260808_schedule_orbit_reminders.sql
-- Schedule daily Orbit recommendation reminders in Supabase (pg_cron).
-- Run once in the Supabase SQL editor.
--
-- Requires pg_cron (enabled by default on many Supabase plans).
-- Runs every day at 14:00 UTC. Change the cron expression if you want.

create extension if not exists pg_cron with schema pg_catalog;

-- Remove prior job with the same name if re-running this script.
select cron.unschedule(jobid)
from cron.job
where jobname = 'orbit-recommendation-reminders';

select cron.schedule(
  'orbit-recommendation-reminders',
  '0 14 * * *',
  $$select public.process_orbit_recommendation_reminders(7, 100)$$
);

-- Confirm it was scheduled:
select jobid, jobname, schedule, command
from cron.job
where jobname = 'orbit-recommendation-reminders';
-- <<< END 20260808_schedule_orbit_reminders.sql

-- >>> BEGIN 20260809_user_voice_summaries.sql
-- My Voice: persisted longitudinal synthesis for the Universe center.
-- Private to the owner — professionals/connections must not read another user's row.

create table if not exists public.user_voice_summaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  summary_version integer not null default 1,
  generated_at timestamptz not null default now(),
  session_count_at_generation integer not null default 0
    check (session_count_at_generation >= 0),
  latest_session_at_generation timestamptz,
  completed_orbit_count_at_generation integer not null default 0
    check (completed_orbit_count_at_generation >= 0),
  -- Structured MyVoiceSummary sections (openingSynthesis, takingShape, …).
  synthesis_json jsonb not null,
  model_version text,
  prompt_version text not null default '1',
  status text not null default 'ready'
    check (status in ('ready', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id)
);

create index if not exists user_voice_summaries_user_generated_idx
  on public.user_voice_summaries (user_id, generated_at desc);

alter table public.user_voice_summaries enable row level security;

-- Owner-only access. No professional / connection policies on purpose.
create policy "Users can select own voice summary"
  on public.user_voice_summaries
  for select
  using (auth.uid() = user_id);

create policy "Users can insert own voice summary"
  on public.user_voice_summaries
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update own voice summary"
  on public.user_voice_summaries
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own voice summary"
  on public.user_voice_summaries
  for delete
  using (auth.uid() = user_id);

comment on table public.user_voice_summaries is
  'Cached My Voice longitudinal synthesis. Private to auth.uid() owner only.';
-- <<< END 20260809_user_voice_summaries.sql

-- >>> BEGIN 20260810_generalize_connections.sql
-- =============================================================================
-- Generalize Connections: mutual relationship between any two Haelo accounts
--
-- Migration strategy:
-- 1. Rename professional_connections → connections
-- 2. Rename professional_user_id → requester_user_id
-- 3. Rename user_id → recipient_user_id
-- 4. Preserve all existing pending/accepted/declined/removed rows (identity unchanged)
-- 5. Allow professional → personal AND professional → professional requests
-- 6. Role-based recommend authorization (sender must be verified professional)
-- 7. Unordered pair uniqueness (A↔B cannot exist twice in either direction)
-- 8. Either participant may remove an accepted connection
-- 9. Username search may return personal OR professional accounts (role included)
-- 10. Restore is_verified_professional to check verification_status
-- 11. Update orbit recommendation RPCs to use generalized connections
--
-- Privacy: accepted connection still grants NO access to Journey, recordings,
-- transcripts, analyses, My Voice, or Orbit responses.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Restore real verification helper (capability gate for search / connect / recommend)
-- ---------------------------------------------------------------------------

create or replace function public.is_verified_professional(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    join public.professional_profiles pp on pp.user_id = p.id
    where p.id = uid
      and p.account_role = 'professional'
      and pp.verification_status = 'verified'
  );
$$;

revoke all on function public.is_verified_professional(uuid) from public;
grant execute on function public.is_verified_professional(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Rename table + columns (preserves row data + FK from orbit_recommendations)
-- ---------------------------------------------------------------------------

alter table if exists public.professional_connections
  rename to connections;

alter table public.connections
  rename column professional_user_id to requester_user_id;

alter table public.connections
  rename column user_id to recipient_user_id;

-- Drop directed unique; add unordered pair uniqueness
alter table public.connections
  drop constraint if exists professional_connections_pair_unique;

alter table public.connections
  drop constraint if exists professional_connections_distinct_users;

alter table public.connections
  add constraint connections_distinct_users check (
    requester_user_id <> recipient_user_id
  );

create unique index if not exists connections_pair_unique_idx
  on public.connections (
    least(requester_user_id, recipient_user_id),
    greatest(requester_user_id, recipient_user_id)
  );

alter index if exists professional_connections_professional_status_idx
  rename to connections_requester_status_idx;

alter index if exists professional_connections_user_status_idx
  rename to connections_recipient_status_idx;

-- ---------------------------------------------------------------------------
-- RLS policies (drop old names, recreate on connections)
-- ---------------------------------------------------------------------------

drop policy if exists "Participants can select own connections" on public.connections;
drop policy if exists "Professionals can insert connection requests" on public.connections;
drop policy if exists "Users can update own connection responses" on public.connections;
drop policy if exists "Professionals can update own connection requests" on public.connections;

create policy "Participants can select own connections"
  on public.connections
  for select
  using (
    auth.uid() = requester_user_id
    or auth.uid() = recipient_user_id
  );

create policy "Professionals can insert connection requests"
  on public.connections
  for insert
  with check (
    auth.uid() = requester_user_id
    and public.is_verified_professional(auth.uid())
    and status = 'pending'
  );

-- Either participant may update (guard enforces allowed transitions)
create policy "Participants can update own connections"
  on public.connections
  for update
  using (
    auth.uid() = requester_user_id
    or auth.uid() = recipient_user_id
  )
  with check (
    auth.uid() = requester_user_id
    or auth.uid() = recipient_user_id
  );

-- ---------------------------------------------------------------------------
-- Connection guard — mutual model, pro→personal and pro→pro
-- ---------------------------------------------------------------------------

create or replace function public.connections_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  cooldown interval := interval '7 days';
  recipient_role text;
begin
  new.updated_at := now();

  if tg_op = 'INSERT' then
    if not public.is_verified_professional(new.requester_user_id) then
      raise exception 'only verified professionals can create connection requests';
    end if;

    select account_role into recipient_role
    from public.profiles
    where id = new.recipient_user_id;

    if recipient_role is null then
      raise exception 'connection target must be a Haelo account';
    end if;

    -- Personal↔Personal requests are not allowed via this professional tool.
    -- Recipients may be personal ('user') or professional.
    if recipient_role not in ('user', 'professional') then
      raise exception 'connection target must be a Haelo account';
    end if;

    new.status := 'pending';
    new.requested_at := coalesce(new.requested_at, now());
    new.responded_at := null;
    new.removed_at := null;
    return new;
  end if;

  -- Recipient: accept / decline pending, or remove accepted
  if auth.uid() = old.recipient_user_id then
    if old.status = 'pending' and new.status in ('accepted', 'declined') then
      new.responded_at := now();
      new.removed_at := null;
      return new;
    end if;
    if old.status = 'accepted' and new.status = 'removed' then
      new.removed_at := now();
      return new;
    end if;
    raise exception 'invalid connection status transition for recipient';
  end if;

  -- Requester: re-open after cooldown, cancel pending, or remove accepted
  if auth.uid() = old.requester_user_id then
    if old.status in ('declined', 'removed') and new.status = 'pending' then
      if not public.is_verified_professional(auth.uid()) then
        raise exception 'only verified professionals can create connection requests';
      end if;
      if old.status = 'declined'
         and old.responded_at is not null
         and old.responded_at > now() - cooldown then
        raise exception 'connection request cooldown active';
      end if;
      if old.status = 'removed'
         and old.removed_at is not null
         and old.removed_at > now() - cooldown then
        raise exception 'connection request cooldown active';
      end if;
      new.requested_at := now();
      new.responded_at := null;
      new.removed_at := null;
      return new;
    end if;
    if old.status = 'pending' and new.status = 'removed' then
      new.removed_at := now();
      return new;
    end if;
    if old.status = 'accepted' and new.status = 'removed' then
      new.removed_at := now();
      return new;
    end if;
    raise exception 'invalid connection status transition for requester';
  end if;

  raise exception 'not allowed to update this connection';
end;
$$;

drop trigger if exists professional_connections_guard on public.connections;
drop trigger if exists connections_guard on public.connections;
create trigger connections_guard
  before insert or update on public.connections
  for each row
  execute function public.connections_guard();

-- ---------------------------------------------------------------------------
-- Notifications (recipient_user_id)
-- ---------------------------------------------------------------------------

create or replace function public.create_connection_request_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    insert into public.notifications (user_id, type, reference_id)
    values (new.recipient_user_id, 'connection_request', new.id);
  elsif tg_op = 'UPDATE'
       and new.status = 'pending'
       and old.status is distinct from 'pending' then
    insert into public.notifications (user_id, type, reference_id)
    values (new.recipient_user_id, 'connection_request', new.id);
  elsif tg_op = 'UPDATE'
       and old.status = 'pending'
       and new.status is distinct from 'pending' then
    delete from public.notifications
    where type = 'connection_request'
      and reference_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists connection_request_notification on public.connections;
create trigger connection_request_notification
  after insert or update on public.connections
  for each row
  execute function public.create_connection_request_notification();

-- ---------------------------------------------------------------------------
-- Username search — personal OR professional; includes account_role
-- ---------------------------------------------------------------------------

create or replace function public.search_haelo_username(raw_username text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized text;
  found_id uuid;
  found_username text;
  found_role text;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  if not public.is_verified_professional(auth.uid()) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  normalized := public.normalize_haelo_username(raw_username);
  if normalized is null or not public.is_valid_haelo_username(normalized) then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  select id, username, account_role into found_id, found_username, found_role
  from public.profiles
  where username_normalized = normalized
    and account_role in ('user', 'professional')
  limit 1;

  if found_id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if found_id = auth.uid() then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  return jsonb_build_object(
    'ok', true,
    'user', jsonb_build_object(
      'id', found_id,
      'username', found_username,
      'account_role', found_role
    )
  );
end;
$$;

revoke all on function public.search_haelo_username(text) from public;
grant execute on function public.search_haelo_username(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Recommend authorization — verified pro + accepted mutual connection
-- ---------------------------------------------------------------------------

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

-- Backwards-compatible alias used by existing app / RPC callers
create or replace function public.can_professional_recommend_to(
  professional_id uuid,
  target_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.can_send_orbit_recommendation(professional_id, target_user_id);
$$;

revoke all on function public.can_professional_recommend_to(uuid, uuid) from public;
grant execute on function public.can_professional_recommend_to(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- list_my_connections — generalized columns + counterpart role
-- ---------------------------------------------------------------------------

create or replace function public.list_my_connections()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    return '[]'::jsonb;
  end if;

  return coalesce(
    (
      select jsonb_agg(row_data order by sort_ts desc)
      from (
        select
          jsonb_build_object(
            'id', c.id,
            'requester_user_id', c.requester_user_id,
            'recipient_user_id', c.recipient_user_id,
            'status', c.status,
            'requested_at', c.requested_at,
            'responded_at', c.responded_at,
            'removed_at', c.removed_at,
            'created_at', c.created_at,
            'updated_at', c.updated_at,
            'counterpart_username', p.username,
            'counterpart_account_role', p.account_role,
            -- Legacy keys for older clients during deploy overlap
            'professional_user_id', c.requester_user_id,
            'user_id', c.recipient_user_id
          ) as row_data,
          c.updated_at as sort_ts
        from public.connections c
        join public.profiles p
          on p.id = case
            when c.requester_user_id = uid then c.recipient_user_id
            else c.requester_user_id
          end
        where (c.requester_user_id = uid or c.recipient_user_id = uid)
          and c.status in ('pending', 'accepted')
      ) ranked
    ),
    '[]'::jsonb
  );
end;
$$;

revoke all on function public.list_my_connections() from public;
grant execute on function public.list_my_connections() to authenticated;

-- ---------------------------------------------------------------------------
-- Pending request details for recipient
-- ---------------------------------------------------------------------------

create or replace function public.get_pending_connection_request(connection_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  c public.connections%rowtype;
  requester_username text;
  requester_role text;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  select * into c
  from public.connections
  where id = connection_id;

  if not found or c.recipient_user_id <> uid or c.status <> 'pending' then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  select username, account_role into requester_username, requester_role
  from public.profiles
  where id = c.requester_user_id;

  return jsonb_build_object(
    'ok', true,
    'connection', jsonb_build_object(
      'id', c.id,
      'status', c.status,
      'requester_user_id', c.requester_user_id,
      'requester_username', requester_username,
      'requester_account_role', requester_role,
      'recipient_user_id', c.recipient_user_id,
      'requested_at', c.requested_at,
      -- Legacy keys
      'professional_user_id', c.requester_user_id,
      'professional_username', requester_username
    )
  );
end;
$$;

revoke all on function public.get_pending_connection_request(uuid) from public;
grant execute on function public.get_pending_connection_request(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- create_orbit_recommendation — allow pro recipients; mutual connection lookup
-- ---------------------------------------------------------------------------

create or replace function public.create_orbit_recommendation(
  p_recipient_user_id uuid,
  p_orbit_key text,
  p_orbit_version integer,
  p_purpose text,
  p_personal_message text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  conn public.connections%rowtype;
  purpose_clean text;
  message_clean text;
  rec public.orbit_recommendations%rowtype;
  existing_id uuid;
  recipient_exists boolean;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  if not public.is_verified_professional(uid) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  if p_recipient_user_id is null or p_recipient_user_id = uid then
    return jsonb_build_object('ok', false, 'error', 'invalid_recipient');
  end if;

  if p_orbit_key is null or length(trim(p_orbit_key)) < 1 then
    return jsonb_build_object('ok', false, 'error', 'invalid_orbit');
  end if;

  if p_orbit_version is null or p_orbit_version < 1 then
    return jsonb_build_object('ok', false, 'error', 'invalid_orbit_version');
  end if;

  purpose_clean := trim(coalesce(p_purpose, ''));
  if char_length(purpose_clean) < 1 or char_length(purpose_clean) > 160 then
    return jsonb_build_object('ok', false, 'error', 'invalid_purpose');
  end if;

  message_clean := nullif(trim(coalesce(p_personal_message, '')), '');
  if message_clean is not null and char_length(message_clean) > 500 then
    return jsonb_build_object('ok', false, 'error', 'invalid_message');
  end if;

  select exists (
    select 1 from public.profiles where id = p_recipient_user_id
  ) into recipient_exists;

  if not recipient_exists then
    return jsonb_build_object('ok', false, 'error', 'invalid_recipient');
  end if;

  if not public.can_send_orbit_recommendation(uid, p_recipient_user_id) then
    return jsonb_build_object('ok', false, 'error', 'not_connected');
  end if;

  select * into conn
  from public.connections
  where status = 'accepted'
    and (
      (requester_user_id = uid and recipient_user_id = p_recipient_user_id)
      or (requester_user_id = p_recipient_user_id and recipient_user_id = uid)
    )
  limit 1;

  if conn.id is null then
    return jsonb_build_object('ok', false, 'error', 'not_connected');
  end if;

  select id into existing_id
  from public.orbit_recommendations
  where professional_user_id = uid
    and recipient_user_id = p_recipient_user_id
    and orbit_key = trim(p_orbit_key)
    and status in ('new', 'viewed', 'started')
  limit 1;

  if existing_id is not null then
    return jsonb_build_object(
      'ok', false,
      'error', 'duplicate_active',
      'recommendation_id', existing_id
    );
  end if;

  insert into public.orbit_recommendations (
    professional_user_id,
    recipient_user_id,
    connection_id,
    orbit_key,
    orbit_version,
    purpose,
    personal_message,
    status
  )
  values (
    uid,
    p_recipient_user_id,
    conn.id,
    trim(p_orbit_key),
    p_orbit_version,
    purpose_clean,
    message_clean,
    'new'
  )
  returning * into rec;

  insert into public.notifications (user_id, type, reference_id)
  values (p_recipient_user_id, 'orbit_recommendation', rec.id);

  return jsonb_build_object(
    'ok', true,
    'recommendation', jsonb_build_object(
      'id', rec.id,
      'orbit_key', rec.orbit_key,
      'status', rec.status,
      'created_at', rec.created_at
    )
  );
end;
$$;

revoke all on function public.create_orbit_recommendation(uuid, text, integer, text, text) from public;
grant execute on function public.create_orbit_recommendation(uuid, text, integer, text, text) to authenticated;

-- Reminder job: look at connections table
create or replace function public.process_orbit_recommendation_reminders(
  p_days integer default 7,
  p_limit integer default 100
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  created_count integer := 0;
begin
  for r in
    select rec.id as rec_id, rec.recipient_user_id
    from public.orbit_recommendations rec
    where rec.status in ('new', 'viewed')
      and rec.reminder_sent_at is null
      and rec.started_at is null
      and rec.dismissed_at is null
      and rec.created_at <= now() - make_interval(days => greatest(p_days, 1))
      and exists (
        select 1
        from public.connections c
        where c.id = rec.connection_id
          and c.status = 'accepted'
      )
    order by rec.created_at asc
    limit greatest(p_limit, 1)
  loop
    update public.orbit_recommendations
    set reminder_sent_at = now(), updated_at = now()
    where id = r.rec_id
      and reminder_sent_at is null;

    if found then
      insert into public.notifications (user_id, type, reference_id)
      values (r.recipient_user_id, 'orbit_recommendation_reminder', r.rec_id);
      created_count := created_count + 1;
    end if;
  end loop;

  return jsonb_build_object('ok', true, 'reminders_created', created_count);
end;
$$;

revoke all on function public.process_orbit_recommendation_reminders(integer, integer) from public;
-- <<< END 20260810_generalize_connections.sql

-- >>> BEGIN 20260811_gamification.sql
-- Gamification foundation: weekly voice goals, celestial rewards, milestones,
-- idempotent event log, and experiment intent on sessions.
-- Soft progression only — no XP, coins, or leaderboards.

-- ---------------------------------------------------------------------------
-- Sessions: intentional "Try the Experiment" (attempt 2 with coaching intent)
-- ---------------------------------------------------------------------------

alter table public.sessions
  add column if not exists experiment_tried_at timestamptz;

comment on column public.sessions.experiment_tried_at is
  'Set when the user saves a second attempt via Try the Experiment (not a generic retry).';

-- ---------------------------------------------------------------------------
-- Idempotent event processing log
-- ---------------------------------------------------------------------------

create table if not exists public.gamification_event_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  event_key text not null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint gamification_event_log_user_event_key_unique unique (user_id, event_key)
);

create index if not exists gamification_event_log_user_created_idx
  on public.gamification_event_log (user_id, created_at desc);

alter table public.gamification_event_log enable row level security;

create policy "Users can select own gamification events"
  on public.gamification_event_log
  for select
  using (auth.uid() = user_id);

create policy "Users can insert own gamification events"
  on public.gamification_event_log
  for insert
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Weekly voice goal
-- ---------------------------------------------------------------------------

create table if not exists public.weekly_voice_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  week_key text not null,
  goal_count integer not null default 3
    check (goal_count > 0),
  completed_count integer not null default 0
    check (completed_count >= 0),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, week_key)
);

create index if not exists weekly_voice_progress_user_idx
  on public.weekly_voice_progress (user_id, week_key desc);

alter table public.weekly_voice_progress enable row level security;

create policy "Users can select own weekly voice progress"
  on public.weekly_voice_progress
  for select
  using (auth.uid() = user_id);

create policy "Users can insert own weekly voice progress"
  on public.weekly_voice_progress
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update own weekly voice progress"
  on public.weekly_voice_progress
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- One contribution per completed eligible session (idempotent weekly counting)
create table if not exists public.weekly_voice_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  week_key text not null,
  session_id uuid not null references public.sessions (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint weekly_voice_contributions_session_unique unique (session_id)
);

create index if not exists weekly_voice_contributions_user_week_idx
  on public.weekly_voice_contributions (user_id, week_key);

alter table public.weekly_voice_contributions enable row level security;

create policy "Users can select own weekly contributions"
  on public.weekly_voice_contributions
  for select
  using (auth.uid() = user_id);

create policy "Users can insert own weekly contributions"
  on public.weekly_voice_contributions
  for insert
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Celestial rewards (Universe decorations + future archive)
-- ---------------------------------------------------------------------------

create table if not exists public.user_celestial_rewards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  reward_key text not null,
  reward_type text not null,
  source_type text not null,
  source_id text,
  title text not null,
  description text,
  placement text not null default 'universe_background',
  planet text,
  reveal_priority text not null default 'deferred'
    check (reveal_priority in ('immediate', 'deferred')),
  unlocked_at timestamptz not null default now(),
  viewed_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  constraint user_celestial_rewards_user_reward_unique unique (user_id, reward_key)
);

create index if not exists user_celestial_rewards_user_unlocked_idx
  on public.user_celestial_rewards (user_id, unlocked_at desc);

create index if not exists user_celestial_rewards_user_unviewed_idx
  on public.user_celestial_rewards (user_id)
  where viewed_at is null;

create index if not exists user_celestial_rewards_source_idx
  on public.user_celestial_rewards (user_id, source_type, source_id);

alter table public.user_celestial_rewards enable row level security;

create policy "Users can select own celestial rewards"
  on public.user_celestial_rewards
  for select
  using (auth.uid() = user_id);

create policy "Users can insert own celestial rewards"
  on public.user_celestial_rewards
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update own celestial rewards"
  on public.user_celestial_rewards
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Milestones (qualitative recognition)
-- ---------------------------------------------------------------------------

create table if not exists public.user_milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  milestone_key text not null,
  title text not null,
  body text not null,
  category text not null
    check (category in ('exploration', 'skill', 'behavior')),
  source_metadata jsonb not null default '{}'::jsonb,
  unlocked_at timestamptz not null default now(),
  viewed_at timestamptz,
  constraint user_milestones_user_key_unique unique (user_id, milestone_key)
);

create index if not exists user_milestones_user_unlocked_idx
  on public.user_milestones (user_id, unlocked_at desc);

create index if not exists user_milestones_user_unviewed_idx
  on public.user_milestones (user_id)
  where viewed_at is null;

alter table public.user_milestones enable row level security;

create policy "Users can select own milestones"
  on public.user_milestones
  for select
  using (auth.uid() = user_id);

create policy "Users can insert own milestones"
  on public.user_milestones
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update own milestones"
  on public.user_milestones
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Pending reveals queue (evolution moments, discoveries, milestones)
-- ---------------------------------------------------------------------------

create table if not exists public.user_gamification_reveals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  reveal_key text not null,
  reveal_type text not null
    check (
      reveal_type in (
        'planet_evolution',
        'weekly_goal_complete',
        'celestial_discovery',
        'orbit_reward',
        'milestone',
        'experiment_ack'
      )
    ),
  priority text not null default 'deferred'
    check (priority in ('immediate', 'deferred')),
  title text not null,
  body text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  viewed_at timestamptz,
  constraint user_gamification_reveals_user_key_unique unique (user_id, reveal_key)
);

create index if not exists user_gamification_reveals_user_pending_idx
  on public.user_gamification_reveals (user_id, priority, created_at)
  where viewed_at is null;

alter table public.user_gamification_reveals enable row level security;

create policy "Users can select own gamification reveals"
  on public.user_gamification_reveals
  for select
  using (auth.uid() = user_id);

create policy "Users can insert own gamification reveals"
  on public.user_gamification_reveals
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update own gamification reveals"
  on public.user_gamification_reveals
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Notifications: gamification types (reuse existing system)
-- ---------------------------------------------------------------------------

alter table public.notifications
  drop constraint if exists notifications_type_check;

alter table public.notifications
  add constraint notifications_type_check
  check (
    type in (
      'connection_request',
      'orbit_recommendation',
      'orbit_recommendation_reminder',
      'celestial_discovery',
      'milestone_moment'
    )
  );

-- Allow users to insert their own soft gamification notifications
-- (connection / recommendation inserts remain security-definer only).
drop policy if exists "Users can insert own gamification notifications"
  on public.notifications;

create policy "Users can insert own gamification notifications"
  on public.notifications
  for insert
  with check (
    auth.uid() = user_id
    and type in ('celestial_discovery', 'milestone_moment')
  );
-- <<< END 20260811_gamification.sql

-- >>> BEGIN 20260812_launch_readiness.sql
-- =============================================================================
-- Launch readiness foundations:
-- 1. user_preferences — onboarding milestones + notification preferences
-- 2. user_blocks — directional blocks, enforced server-side (no professional bypass)
-- 3. reports — safety reports for future admin review (never visible to reported)
-- 4. analysis_feedback — "Was this useful?" on individual AI analyses
-- 5. user_feedback — general product feedback from Settings/Help
-- 6. notifications — add 'my_voice_updated' type
--
-- Privacy invariants preserved: connections/blocks/reports grant NO access to
-- recordings, transcripts, Journey, My Voice, analyses, or internal scores.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. user_preferences
-- ---------------------------------------------------------------------------

create table if not exists public.user_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  -- Map of onboarding milestone key -> ISO timestamp when seen.
  onboarding jsonb not null default '{}'::jsonb,
  -- Map of notification category -> boolean (true = enabled). Missing = enabled.
  -- Categories: weekly_encouragement, orbit_reminders, orbit_recommendations,
  -- milestones_discoveries. Critical account/security notices are never gated.
  notification_prefs jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_preferences enable row level security;

create policy "Users can select own preferences"
  on public.user_preferences
  for select
  using (auth.uid() = user_id);

create policy "Users can insert own preferences"
  on public.user_preferences
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update own preferences"
  on public.user_preferences
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 2. user_blocks
-- ---------------------------------------------------------------------------

create table if not exists public.user_blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_user_id uuid not null references public.profiles (id) on delete cascade,
  blocked_user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint user_blocks_distinct_users check (blocker_user_id <> blocked_user_id),
  constraint user_blocks_pair_unique unique (blocker_user_id, blocked_user_id)
);

create index if not exists user_blocks_blocked_idx
  on public.user_blocks (blocked_user_id);

alter table public.user_blocks enable row level security;

-- Blockers can see and lift their own blocks. Creation goes through the
-- block_user RPC (which also severs any existing connection), so there is
-- intentionally no client INSERT policy.
create policy "Users can select own blocks"
  on public.user_blocks
  for select
  using (auth.uid() = blocker_user_id);

create policy "Users can delete own blocks"
  on public.user_blocks
  for delete
  using (auth.uid() = blocker_user_id);

-- True when either user has blocked the other.
create or replace function public.is_block_between(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_blocks ub
    where (ub.blocker_user_id = a and ub.blocked_user_id = b)
       or (ub.blocker_user_id = b and ub.blocked_user_id = a)
  );
$$;

revoke all on function public.is_block_between(uuid, uuid) from public;
grant execute on function public.is_block_between(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Block user: create block + sever any existing connection (either direction).
-- Verified Professional status does NOT bypass blocking.
-- ---------------------------------------------------------------------------

create or replace function public.block_user(p_target uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  target_exists boolean;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  if p_target is null or p_target = uid then
    return jsonb_build_object('ok', false, 'error', 'invalid_target');
  end if;

  select exists (
    select 1 from public.profiles where id = p_target
  ) into target_exists;

  if not target_exists then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  insert into public.user_blocks (blocker_user_id, blocked_user_id)
  values (uid, p_target)
  on conflict (blocker_user_id, blocked_user_id) do nothing;

  -- Sever any live connection between the two accounts. The guard normally
  -- restricts transitions per participant; the block path bypasses it.
  perform set_config('haelo.bypass_connections_guard', 'on', true);

  update public.connections
  set status = 'removed',
      removed_at = now(),
      updated_at = now()
  where status in ('pending', 'accepted')
    and (
      (requester_user_id = uid and recipient_user_id = p_target)
      or (requester_user_id = p_target and recipient_user_id = uid)
    );

  perform set_config('haelo.bypass_connections_guard', 'off', true);

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.block_user(uuid) from public;
grant execute on function public.block_user(uuid) to authenticated;

create or replace function public.unblock_user(p_target uuid)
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

  delete from public.user_blocks
  where blocker_user_id = uid
    and blocked_user_id = p_target;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.unblock_user(uuid) from public;
grant execute on function public.unblock_user(uuid) to authenticated;

-- Blocked accounts list with usernames (profiles of others are not client-readable).
create or replace function public.list_my_blocks()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    return '[]'::jsonb;
  end if;

  return coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'blocked_user_id', ub.blocked_user_id,
          'username', p.username,
          'account_role', p.account_role,
          'created_at', ub.created_at
        )
        order by ub.created_at desc
      )
      from public.user_blocks ub
      join public.profiles p on p.id = ub.blocked_user_id
      where ub.blocker_user_id = uid
    ),
    '[]'::jsonb
  );
end;
$$;

revoke all on function public.list_my_blocks() from public;
grant execute on function public.list_my_blocks() to authenticated;

-- ---------------------------------------------------------------------------
-- Enforce blocks in the connections guard (insert + re-open paths) and add
-- the bypass hook used by block_user.
-- ---------------------------------------------------------------------------

create or replace function public.connections_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  cooldown interval := interval '7 days';
  recipient_role text;
begin
  new.updated_at := now();

  -- Trusted paths (block_user) may bypass transition rules.
  if current_setting('haelo.bypass_connections_guard', true) = 'on' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if not public.is_verified_professional(new.requester_user_id) then
      raise exception 'only verified professionals can create connection requests';
    end if;

    -- Blocks end the conversation; do not disclose which side blocked.
    if public.is_block_between(new.requester_user_id, new.recipient_user_id) then
      raise exception 'connection target must be a Haelo account';
    end if;

    select account_role into recipient_role
    from public.profiles
    where id = new.recipient_user_id;

    if recipient_role is null then
      raise exception 'connection target must be a Haelo account';
    end if;

    -- Personal↔Personal requests are not allowed via this professional tool.
    -- Recipients may be personal ('user') or professional.
    if recipient_role not in ('user', 'professional') then
      raise exception 'connection target must be a Haelo account';
    end if;

    new.status := 'pending';
    new.requested_at := coalesce(new.requested_at, now());
    new.responded_at := null;
    new.removed_at := null;
    return new;
  end if;

  -- Recipient: accept / decline pending, or remove accepted
  if auth.uid() = old.recipient_user_id then
    if old.status = 'pending' and new.status in ('accepted', 'declined') then
      if new.status = 'accepted'
         and public.is_block_between(old.requester_user_id, old.recipient_user_id) then
        raise exception 'invalid connection status transition for recipient';
      end if;
      new.responded_at := now();
      new.removed_at := null;
      return new;
    end if;
    if old.status = 'accepted' and new.status = 'removed' then
      new.removed_at := now();
      return new;
    end if;
    raise exception 'invalid connection status transition for recipient';
  end if;

  -- Requester: re-open after cooldown, cancel pending, or remove accepted
  if auth.uid() = old.requester_user_id then
    if old.status in ('declined', 'removed') and new.status = 'pending' then
      if not public.is_verified_professional(auth.uid()) then
        raise exception 'only verified professionals can create connection requests';
      end if;
      if public.is_block_between(old.requester_user_id, old.recipient_user_id) then
        raise exception 'connection target must be a Haelo account';
      end if;
      if old.status = 'declined'
         and old.responded_at is not null
         and old.responded_at > now() - cooldown then
        raise exception 'connection request cooldown active';
      end if;
      if old.status = 'removed'
         and old.removed_at is not null
         and old.removed_at > now() - cooldown then
        raise exception 'connection request cooldown active';
      end if;
      new.requested_at := now();
      new.responded_at := null;
      new.removed_at := null;
      return new;
    end if;
    if old.status = 'pending' and new.status = 'removed' then
      new.removed_at := now();
      return new;
    end if;
    if old.status = 'accepted' and new.status = 'removed' then
      new.removed_at := now();
      return new;
    end if;
    raise exception 'invalid connection status transition for requester';
  end if;

  raise exception 'not allowed to update this connection';
end;
$$;

-- ---------------------------------------------------------------------------
-- Enforce blocks in recommend authorization (professional status is no bypass)
-- ---------------------------------------------------------------------------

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
    and sender_id <> recipient_id
    and public.is_verified_professional(sender_id)
    and not public.is_block_between(sender_id, recipient_id)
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

-- ---------------------------------------------------------------------------
-- Enforce blocks in username search — blocked pairs simply see not_found
-- ---------------------------------------------------------------------------

create or replace function public.search_haelo_username(raw_username text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized text;
  found_id uuid;
  found_username text;
  found_role text;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  if not public.is_verified_professional(auth.uid()) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  normalized := public.normalize_haelo_username(raw_username);
  if normalized is null or not public.is_valid_haelo_username(normalized) then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  select id, username, account_role into found_id, found_username, found_role
  from public.profiles
  where username_normalized = normalized
    and account_role in ('user', 'professional')
  limit 1;

  if found_id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if found_id = auth.uid() then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  -- Blocked either way: indistinguishable from a nonexistent account.
  if public.is_block_between(auth.uid(), found_id) then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  return jsonb_build_object(
    'ok', true,
    'user', jsonb_build_object(
      'id', found_id,
      'username', found_username,
      'account_role', found_role
    )
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. reports
-- ---------------------------------------------------------------------------

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_user_id uuid not null references public.profiles (id) on delete cascade,
  reported_user_id uuid not null references public.profiles (id) on delete cascade,
  object_type text not null
    check (object_type in ('account', 'connection_request', 'orbit_recommendation')),
  object_id uuid,
  reason text not null
    check (
      reason in (
        'unwanted_contact',
        'inappropriate_message',
        'impersonation',
        'unsafe_behavior',
        'spam',
        'other'
      )
    ),
  details text check (details is null or char_length(details) <= 1000),
  status text not null default 'open'
    check (status in ('open', 'reviewed', 'resolved')),
  created_at timestamptz not null default now(),
  constraint reports_distinct_users check (reporter_user_id <> reported_user_id)
);

create index if not exists reports_reported_user_idx
  on public.reports (reported_user_id, created_at desc);

create index if not exists reports_status_idx
  on public.reports (status, created_at desc);

alter table public.reports enable row level security;

-- Reporters can file and see their own reports. The reported account has no
-- access. Status changes are admin/service-role only (no client update).
create policy "Users can insert own reports"
  on public.reports
  for insert
  with check (
    auth.uid() = reporter_user_id
    and reporter_user_id <> reported_user_id
    and status = 'open'
  );

create policy "Users can select own reports"
  on public.reports
  for select
  using (auth.uid() = reporter_user_id);

-- ---------------------------------------------------------------------------
-- 4. analysis_feedback — one rating per user per session
-- ---------------------------------------------------------------------------

create table if not exists public.analysis_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  session_id uuid not null references public.sessions (id) on delete cascade,
  rating text not null check (rating in ('up', 'down')),
  reason text
    check (
      reason is null
      or reason in (
        'didnt_match',
        'quote_unrelated',
        'advice_not_useful',
        'voice_analysis_wrong',
        'other'
      )
    ),
  details text check (details is null or char_length(details) <= 1000),
  model text,
  prompt_version text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint analysis_feedback_user_session_unique unique (user_id, session_id)
);

alter table public.analysis_feedback enable row level security;

create policy "Users can select own analysis feedback"
  on public.analysis_feedback
  for select
  using (auth.uid() = user_id);

create policy "Users can insert own analysis feedback"
  on public.analysis_feedback
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update own analysis feedback"
  on public.analysis_feedback
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 5. user_feedback — general product feedback (Settings → Help)
-- ---------------------------------------------------------------------------

create table if not exists public.user_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  message text not null check (char_length(message) between 1 and 2000),
  context text check (context is null or char_length(context) <= 200),
  created_at timestamptz not null default now()
);

alter table public.user_feedback enable row level security;

create policy "Users can insert own feedback"
  on public.user_feedback
  for insert
  with check (auth.uid() = user_id);

create policy "Users can select own feedback"
  on public.user_feedback
  for select
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Notification preference helper: missing key = enabled. Critical notices
-- (connection requests) are never preference-gated.
-- ---------------------------------------------------------------------------

create or replace function public.notification_category_enabled(
  p_user_id uuid,
  p_category text
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select (up.notification_prefs ->> p_category)::boolean
      from public.user_preferences up
      where up.user_id = p_user_id
    ),
    true
  );
$$;

revoke all on function public.notification_category_enabled(uuid, text) from public;
grant execute on function public.notification_category_enabled(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- create_orbit_recommendation — respect the recipient's notification prefs
-- (the recommendation itself is always created and stays discoverable in-app)
-- + refuse when a block exists.
-- ---------------------------------------------------------------------------

create or replace function public.create_orbit_recommendation(
  p_recipient_user_id uuid,
  p_orbit_key text,
  p_orbit_version integer,
  p_purpose text,
  p_personal_message text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  conn public.connections%rowtype;
  purpose_clean text;
  message_clean text;
  rec public.orbit_recommendations%rowtype;
  existing_id uuid;
  recipient_exists boolean;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  if not public.is_verified_professional(uid) then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  if p_recipient_user_id is null or p_recipient_user_id = uid then
    return jsonb_build_object('ok', false, 'error', 'invalid_recipient');
  end if;

  if p_orbit_key is null or length(trim(p_orbit_key)) < 1 then
    return jsonb_build_object('ok', false, 'error', 'invalid_orbit');
  end if;

  if p_orbit_version is null or p_orbit_version < 1 then
    return jsonb_build_object('ok', false, 'error', 'invalid_orbit_version');
  end if;

  purpose_clean := trim(coalesce(p_purpose, ''));
  if char_length(purpose_clean) < 1 or char_length(purpose_clean) > 160 then
    return jsonb_build_object('ok', false, 'error', 'invalid_purpose');
  end if;

  message_clean := nullif(trim(coalesce(p_personal_message, '')), '');
  if message_clean is not null and char_length(message_clean) > 500 then
    return jsonb_build_object('ok', false, 'error', 'invalid_message');
  end if;

  select exists (
    select 1 from public.profiles where id = p_recipient_user_id
  ) into recipient_exists;

  if not recipient_exists then
    return jsonb_build_object('ok', false, 'error', 'invalid_recipient');
  end if;

  if not public.can_send_orbit_recommendation(uid, p_recipient_user_id) then
    return jsonb_build_object('ok', false, 'error', 'not_connected');
  end if;

  select * into conn
  from public.connections
  where status = 'accepted'
    and (
      (requester_user_id = uid and recipient_user_id = p_recipient_user_id)
      or (requester_user_id = p_recipient_user_id and recipient_user_id = uid)
    )
  limit 1;

  if conn.id is null then
    return jsonb_build_object('ok', false, 'error', 'not_connected');
  end if;

  select id into existing_id
  from public.orbit_recommendations
  where professional_user_id = uid
    and recipient_user_id = p_recipient_user_id
    and orbit_key = trim(p_orbit_key)
    and status in ('new', 'viewed', 'started')
  limit 1;

  if existing_id is not null then
    return jsonb_build_object(
      'ok', false,
      'error', 'duplicate_active',
      'recommendation_id', existing_id
    );
  end if;

  insert into public.orbit_recommendations (
    professional_user_id,
    recipient_user_id,
    connection_id,
    orbit_key,
    orbit_version,
    purpose,
    personal_message,
    status
  )
  values (
    uid,
    p_recipient_user_id,
    conn.id,
    trim(p_orbit_key),
    p_orbit_version,
    purpose_clean,
    message_clean,
    'new'
  )
  returning * into rec;

  -- Muted recommendation notifications still leave the recommendation
  -- discoverable on the Orbits page.
  if public.notification_category_enabled(p_recipient_user_id, 'orbit_recommendations') then
    insert into public.notifications (user_id, type, reference_id)
    values (p_recipient_user_id, 'orbit_recommendation', rec.id);
  end if;

  return jsonb_build_object(
    'ok', true,
    'recommendation', jsonb_build_object(
      'id', rec.id,
      'orbit_key', rec.orbit_key,
      'status', rec.status,
      'created_at', rec.created_at
    )
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- process_orbit_recommendation_reminders — skip users who muted reminders
-- ---------------------------------------------------------------------------

create or replace function public.process_orbit_recommendation_reminders(
  p_days integer default 7,
  p_limit integer default 100
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  created_count integer := 0;
begin
  for r in
    select rec.id as rec_id, rec.recipient_user_id
    from public.orbit_recommendations rec
    where rec.status in ('new', 'viewed')
      and rec.reminder_sent_at is null
      and rec.started_at is null
      and rec.dismissed_at is null
      and rec.created_at <= now() - make_interval(days => greatest(p_days, 1))
      and exists (
        select 1
        from public.connections c
        where c.id = rec.connection_id
          and c.status = 'accepted'
      )
      and public.notification_category_enabled(rec.recipient_user_id, 'orbit_reminders')
    order by rec.created_at asc
    limit greatest(p_limit, 1)
  loop
    update public.orbit_recommendations
    set reminder_sent_at = now(), updated_at = now()
    where id = r.rec_id
      and reminder_sent_at is null;

    if found then
      insert into public.notifications (user_id, type, reference_id)
      values (r.recipient_user_id, 'orbit_recommendation_reminder', r.rec_id);
      created_count := created_count + 1;
    end if;
  end loop;

  return jsonb_build_object('ok', true, 'reminders_created', created_count);
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. notifications — my_voice_updated type
-- ---------------------------------------------------------------------------

alter table public.notifications
  drop constraint if exists notifications_type_check;

alter table public.notifications
  add constraint notifications_type_check
  check (
    type in (
      'connection_request',
      'orbit_recommendation',
      'orbit_recommendation_reminder',
      'celestial_discovery',
      'milestone_moment',
      'my_voice_updated'
    )
  );

-- Users may insert their own soft notifications (gamification + My Voice).
-- Connection / recommendation inserts remain security-definer only.
drop policy if exists "Users can insert own gamification notifications"
  on public.notifications;

create policy "Users can insert own gamification notifications"
  on public.notifications
  for insert
  with check (
    auth.uid() = user_id
    and type in ('celestial_discovery', 'milestone_moment', 'my_voice_updated')
  );
-- <<< END 20260812_launch_readiness.sql

-- >>> BEGIN 20260813_age_gate.sql
-- Age gate + parental consent for personal accounts.
-- Status lives on profiles; approval tokens in parental_consent_requests.

-- ---------------------------------------------------------------------------
-- profiles columns
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists age_gate_status text not null default 'unverified',
  add column if not exists age_gate_cleared_at timestamptz;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_age_gate_status_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_age_gate_status_check
      check (
        age_gate_status in (
          'unverified',
          'cleared_13_plus',
          'awaiting_parent',
          'parent_approved'
        )
      );
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- parental_consent_requests
-- ---------------------------------------------------------------------------
create table if not exists public.parental_consent_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  parent_email text not null,
  token_hash text not null,
  expires_at timestamptz not null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  constraint parental_consent_requests_token_hash_key unique (token_hash)
);

create index if not exists parental_consent_requests_user_pending_idx
  on public.parental_consent_requests (user_id, created_at desc)
  where approved_at is null;

alter table public.parental_consent_requests enable row level security;

-- No direct client access to token_hash; use RPCs for metadata / approve.
revoke all on table public.parental_consent_requests from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Guard: clients cannot set age gate fields
-- ---------------------------------------------------------------------------
create or replace function public.profiles_guard_update()
returns trigger
language plpgsql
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
       new.age_gate_status is distinct from old.age_gate_status
       or new.age_gate_cleared_at is distinct from old.age_gate_cleared_at
     )
     and coalesce(auth.role(), '') = 'authenticated' then
    raise exception 'age_gate fields cannot be changed by clients';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create extension if not exists pgcrypto with schema extensions;

create or replace function public.hash_parental_consent_token(token text)
returns text
language sql
immutable
set search_path = public, extensions
as $$
  select encode(digest(convert_to(token, 'utf8'), 'sha256'), 'hex');
$$;

create or replace function public.is_age_gate_cleared(status text)
returns boolean
language sql
immutable
as $$
  select status in ('cleared_13_plus', 'parent_approved');
$$;

-- ---------------------------------------------------------------------------
-- clear_age_gate_13_plus
-- ---------------------------------------------------------------------------
create or replace function public.clear_age_gate_13_plus()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  current_status text;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  select age_gate_status into current_status
  from public.profiles
  where id = uid;

  if current_status is null then
    insert into public.profiles (id, account_role, age_gate_status)
    values (uid, 'user', 'unverified')
    on conflict (id) do nothing;
    current_status := 'unverified';
  end if;

  if public.is_age_gate_cleared(current_status) then
    return jsonb_build_object('ok', true, 'status', current_status, 'already_cleared', true);
  end if;

  if current_status not in ('unverified', 'awaiting_parent') then
    return jsonb_build_object('ok', false, 'error', 'invalid_status', 'status', current_status);
  end if;

  perform set_config('haelo.bypass_profile_guard', 'on', true);

  update public.profiles
  set
    age_gate_status = 'cleared_13_plus',
    age_gate_cleared_at = now(),
    updated_at = now()
  where id = uid;

  return jsonb_build_object('ok', true, 'status', 'cleared_13_plus');
end;
$$;

revoke all on function public.clear_age_gate_13_plus() from public;
grant execute on function public.clear_age_gate_13_plus() to authenticated;

-- ---------------------------------------------------------------------------
-- request_parental_consent
-- ---------------------------------------------------------------------------
create or replace function public.request_parental_consent(parent_email text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  email_clean text;
  current_status text;
  account text;
  token text;
  token_digest text;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  email_clean := lower(trim(coalesce(parent_email, '')));
  if email_clean !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    return jsonb_build_object('ok', false, 'error', 'invalid_email');
  end if;

  select age_gate_status, account_role
  into current_status, account
  from public.profiles
  where id = uid;

  if current_status is null then
    insert into public.profiles (id, account_role, age_gate_status)
    values (uid, 'user', 'unverified')
    on conflict (id) do nothing;
    current_status := 'unverified';
    account := 'user';
  end if;

  if account is distinct from 'user' then
    return jsonb_build_object('ok', false, 'error', 'not_personal_account');
  end if;

  if public.is_age_gate_cleared(current_status) then
    return jsonb_build_object('ok', false, 'error', 'already_cleared', 'status', current_status);
  end if;

  -- Invalidate prior pending requests for this user.
  delete from public.parental_consent_requests
  where user_id = uid
    and approved_at is null;

  token := replace(gen_random_uuid()::text, '-', '')
        || replace(gen_random_uuid()::text, '-', '');
  token_digest := public.hash_parental_consent_token(token);

  insert into public.parental_consent_requests (
    user_id,
    parent_email,
    token_hash,
    expires_at
  )
  values (
    uid,
    email_clean,
    token_digest,
    now() + interval '7 days'
  );

  perform set_config('haelo.bypass_profile_guard', 'on', true);

  update public.profiles
  set
    age_gate_status = 'awaiting_parent',
    updated_at = now()
  where id = uid;

  -- Plaintext token returned once for the email sender.
  return jsonb_build_object(
    'ok', true,
    'status', 'awaiting_parent',
    'token', token,
    'parent_email', email_clean,
    'expires_at', (now() + interval '7 days')
  );
end;
$$;

revoke all on function public.request_parental_consent(text) from public;
grant execute on function public.request_parental_consent(text) to authenticated;

-- ---------------------------------------------------------------------------
-- approve_parental_consent (parent may be anonymous)
-- ---------------------------------------------------------------------------
create or replace function public.approve_parental_consent(token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  token_clean text := trim(coalesce(token, ''));
  token_digest text;
  req record;
begin
  if length(token_clean) < 32 then
    return jsonb_build_object('ok', false, 'error', 'invalid_token');
  end if;

  token_digest := public.hash_parental_consent_token(token_clean);

  select *
  into req
  from public.parental_consent_requests
  where token_hash = token_digest
  limit 1;

  if req.id is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_token');
  end if;

  if req.approved_at is not null then
    return jsonb_build_object(
      'ok', true,
      'status', 'parent_approved',
      'already_approved', true,
      'user_id', req.user_id
    );
  end if;

  if req.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'expired');
  end if;

  update public.parental_consent_requests
  set approved_at = now()
  where id = req.id
    and approved_at is null;

  perform set_config('haelo.bypass_profile_guard', 'on', true);

  update public.profiles
  set
    age_gate_status = 'parent_approved',
    age_gate_cleared_at = coalesce(age_gate_cleared_at, now()),
    updated_at = now()
  where id = req.user_id
    and age_gate_status is distinct from 'parent_approved';

  return jsonb_build_object(
    'ok', true,
    'status', 'parent_approved',
    'user_id', req.user_id
  );
end;
$$;

revoke all on function public.approve_parental_consent(text) from public;
grant execute on function public.approve_parental_consent(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- get_own_pending_parental_consent (no token_hash)
-- ---------------------------------------------------------------------------
create or replace function public.get_own_pending_parental_consent()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  req record;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  select parent_email, expires_at, created_at, approved_at
  into req
  from public.parental_consent_requests
  where user_id = uid
    and approved_at is null
    and expires_at > now()
  order by created_at desc
  limit 1;

  if req.parent_email is null then
    return jsonb_build_object('ok', true, 'pending', null);
  end if;

  return jsonb_build_object(
    'ok', true,
    'pending', jsonb_build_object(
      'parent_email', req.parent_email,
      'expires_at', req.expires_at,
      'created_at', req.created_at
    )
  );
end;
$$;

revoke all on function public.get_own_pending_parental_consent() from public;
grant execute on function public.get_own_pending_parental_consent() to authenticated;
-- <<< END 20260813_age_gate.sql

-- >>> BEGIN 20260814_universe_cosmetics.sql
-- Universe cosmetics economy: Stardust wallet, ledger, inventory, slot placements.
-- Earn-only currency for private Universe decorations (no IAP).

-- ---------------------------------------------------------------------------
-- Wallet
-- ---------------------------------------------------------------------------

create table if not exists public.user_stardust_wallets (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  balance integer not null default 0
    check (balance >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_stardust_wallets enable row level security;

create policy "Users can select own stardust wallet"
  on public.user_stardust_wallets
  for select
  using (auth.uid() = user_id);

-- Writes go through security-definer RPCs only.
create policy "Users cannot insert stardust wallets directly"
  on public.user_stardust_wallets
  for insert
  with check (false);

create policy "Users cannot update stardust wallets directly"
  on public.user_stardust_wallets
  for update
  using (false);

-- ---------------------------------------------------------------------------
-- Append-only ledger (idempotent via user_id + ref_key)
-- ---------------------------------------------------------------------------

create table if not exists public.stardust_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount integer not null
    check (amount <> 0),
  reason text not null,
  ref_key text not null,
  balance_after integer not null
    check (balance_after >= 0),
  created_at timestamptz not null default now(),
  constraint stardust_ledger_user_ref_unique unique (user_id, ref_key)
);

create index if not exists stardust_ledger_user_created_idx
  on public.stardust_ledger (user_id, created_at desc);

alter table public.stardust_ledger enable row level security;

create policy "Users can select own stardust ledger"
  on public.stardust_ledger
  for select
  using (auth.uid() = user_id);

create policy "Users cannot insert stardust ledger directly"
  on public.stardust_ledger
  for insert
  with check (false);

-- ---------------------------------------------------------------------------
-- Owned cosmetics (catalog lives in app code)
-- ---------------------------------------------------------------------------

create table if not exists public.user_cosmetics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  cosmetic_key text not null,
  source text not null
    check (source in ('purchase', 'grant')),
  acquired_at timestamptz not null default now(),
  constraint user_cosmetics_user_key_unique unique (user_id, cosmetic_key)
);

create index if not exists user_cosmetics_user_acquired_idx
  on public.user_cosmetics (user_id, acquired_at desc);

alter table public.user_cosmetics enable row level security;

create policy "Users can select own cosmetics"
  on public.user_cosmetics
  for select
  using (auth.uid() = user_id);

create policy "Users cannot insert cosmetics directly"
  on public.user_cosmetics
  for insert
  with check (false);

create policy "Users cannot update cosmetics directly"
  on public.user_cosmetics
  for update
  using (false);

create policy "Users cannot delete cosmetics directly"
  on public.user_cosmetics
  for delete
  using (false);

-- ---------------------------------------------------------------------------
-- Slot assignments (planet = 'universe' for home-map-only slots)
-- ---------------------------------------------------------------------------

create table if not exists public.universe_slot_assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  planet text not null
    check (
      planet in ('connect', 'stand', 'explore', 'express', 'universe')
    ),
  slot_key text not null
    check (
      slot_key in (
        'creature',
        'ground',
        'moon',
        'ring',
        'sky',
        'outer_comet',
        'nebula_haze'
      )
    ),
  cosmetic_key text,
  updated_at timestamptz not null default now(),
  constraint universe_slot_assignments_user_planet_slot_unique
    unique (user_id, planet, slot_key)
);

create index if not exists universe_slot_assignments_user_idx
  on public.universe_slot_assignments (user_id);

alter table public.universe_slot_assignments enable row level security;

create policy "Users can select own slot assignments"
  on public.universe_slot_assignments
  for select
  using (auth.uid() = user_id);

create policy "Users can insert own slot assignments"
  on public.universe_slot_assignments
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update own slot assignments"
  on public.universe_slot_assignments
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own slot assignments"
  on public.universe_slot_assignments
  for delete
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- credit_stardust: idempotent earn (or no-op if ref_key already exists)
-- ---------------------------------------------------------------------------

create or replace function public.credit_stardust(
  p_amount integer,
  p_reason text,
  p_ref_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_balance integer;
  v_existing integer;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_authenticated');
  end if;
  if p_amount is null or p_amount <= 0 then
    return jsonb_build_object('ok', false, 'error', 'invalid_amount');
  end if;
  if p_reason is null or length(trim(p_reason)) = 0 then
    return jsonb_build_object('ok', false, 'error', 'invalid_reason');
  end if;
  if p_ref_key is null or length(trim(p_ref_key)) = 0 then
    return jsonb_build_object('ok', false, 'error', 'invalid_ref');
  end if;

  select amount into v_existing
  from public.stardust_ledger
  where user_id = v_uid and ref_key = p_ref_key;

  if found then
    select balance into v_balance
    from public.user_stardust_wallets
    where user_id = v_uid;

    return jsonb_build_object(
      'ok', true,
      'already', true,
      'credited', 0,
      'balance', coalesce(v_balance, 0)
    );
  end if;

  insert into public.user_stardust_wallets (user_id, balance)
  values (v_uid, 0)
  on conflict (user_id) do nothing;

  update public.user_stardust_wallets
  set
    balance = balance + p_amount,
    updated_at = now()
  where user_id = v_uid
  returning balance into v_balance;

  begin
    insert into public.stardust_ledger (
      user_id, amount, reason, ref_key, balance_after
    ) values (
      v_uid, p_amount, p_reason, p_ref_key, v_balance
    );
  exception
    when unique_violation then
      -- Race: another credit won; roll wallet back and return existing
      update public.user_stardust_wallets
      set
        balance = balance - p_amount,
        updated_at = now()
      where user_id = v_uid
      returning balance into v_balance;

      return jsonb_build_object(
        'ok', true,
        'already', true,
        'credited', 0,
        'balance', coalesce(v_balance, 0)
      );
  end;

  return jsonb_build_object(
    'ok', true,
    'already', false,
    'credited', p_amount,
    'balance', v_balance
  );
end;
$$;

revoke all on function public.credit_stardust(integer, text, text) from public;
grant execute on function public.credit_stardust(integer, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- purchase_cosmetic: debit + own item atomically
-- ---------------------------------------------------------------------------

create or replace function public.purchase_cosmetic(
  p_cosmetic_key text,
  p_price integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_balance integer;
  v_owned boolean;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_authenticated');
  end if;
  if p_cosmetic_key is null or length(trim(p_cosmetic_key)) = 0 then
    return jsonb_build_object('ok', false, 'error', 'invalid_key');
  end if;
  if p_price is null or p_price < 0 then
    return jsonb_build_object('ok', false, 'error', 'invalid_price');
  end if;

  select exists(
    select 1 from public.user_cosmetics
    where user_id = v_uid and cosmetic_key = p_cosmetic_key
  ) into v_owned;

  if v_owned then
    select balance into v_balance
    from public.user_stardust_wallets
    where user_id = v_uid;

    return jsonb_build_object(
      'ok', true,
      'already', true,
      'balance', coalesce(v_balance, 0)
    );
  end if;

  insert into public.user_stardust_wallets (user_id, balance)
  values (v_uid, 0)
  on conflict (user_id) do nothing;

  select balance into v_balance
  from public.user_stardust_wallets
  where user_id = v_uid
  for update;

  if coalesce(v_balance, 0) < p_price then
    return jsonb_build_object(
      'ok', false,
      'error', 'insufficient_stardust',
      'balance', coalesce(v_balance, 0)
    );
  end if;

  if p_price > 0 then
    update public.user_stardust_wallets
    set
      balance = balance - p_price,
      updated_at = now()
    where user_id = v_uid
    returning balance into v_balance;

    insert into public.stardust_ledger (
      user_id, amount, reason, ref_key, balance_after
    ) values (
      v_uid,
      -p_price,
      'purchase',
      'purchase:' || p_cosmetic_key,
      v_balance
    );
  end if;

  insert into public.user_cosmetics (user_id, cosmetic_key, source)
  values (v_uid, p_cosmetic_key, 'purchase');

  return jsonb_build_object(
    'ok', true,
    'already', false,
    'balance', coalesce(v_balance, 0),
    'cosmeticKey', p_cosmetic_key
  );
exception
  when unique_violation then
    select balance into v_balance
    from public.user_stardust_wallets
    where user_id = v_uid;
    return jsonb_build_object(
      'ok', true,
      'already', true,
      'balance', coalesce(v_balance, 0)
    );
end;
$$;

revoke all on function public.purchase_cosmetic(text, integer) from public;
grant execute on function public.purchase_cosmetic(text, integer) to authenticated;
-- <<< END 20260814_universe_cosmetics.sql

-- >>> BEGIN 20260815_unlimited_cosmetic_placements.sql
-- Allow unlimited decorations per planet (no one-item-per-slot cap).

alter table public.universe_slot_assignments
  drop constraint if exists universe_slot_assignments_user_planet_slot_unique;

-- Remove empty placeholder rows from the old single-slot model
delete from public.universe_slot_assignments
where cosmetic_key is null;

alter table public.universe_slot_assignments
  alter column cosmetic_key set not null;

create index if not exists universe_slot_assignments_user_planet_idx
  on public.universe_slot_assignments (user_id, planet);
-- <<< END 20260815_unlimited_cosmetic_placements.sql

-- >>> BEGIN 20260816_security_hardening.sql
-- Security hardening:
-- 1) Stardust: service-role-only credits + server-side cosmetic prices
-- 2) Orbit recommendation completion: require caller owns the progress row
-- 3) Professional signup: create as pending (not auto-verified)
-- 4) Remove retired age-gate / parental-consent objects

-- ===========================================================================
-- 1) Cosmetics catalog (authoritative prices) + locked RPCs
-- ===========================================================================

create table if not exists public.cosmetics_catalog (
  cosmetic_key text primary key,
  price integer not null check (price >= 0),
  active boolean not null default true
);

alter table public.cosmetics_catalog enable row level security;

drop policy if exists "Anyone authenticated can read cosmetics catalog"
  on public.cosmetics_catalog;
create policy "Anyone authenticated can read cosmetics catalog"
  on public.cosmetics_catalog
  for select
  to authenticated
  using (active = true);

revoke all on table public.cosmetics_catalog from public, anon;
grant select on table public.cosmetics_catalog to authenticated;

insert into public.cosmetics_catalog (cosmetic_key, price) values
  ('alien_soft', 8),
  ('alien_glow', 18),
  ('fireflies', 12),
  ('whisper_wisp', 15),
  ('tide_creature', 22),
  ('cloud_sheep', 20),
  ('lantern_ground', 10),
  ('crystal_cluster', 16),
  ('tide_pool', 14),
  ('moss_bloom', 9),
  ('garden_stone', 7),
  ('star_lily', 24),
  ('glow_fern', 19),
  ('silver_moon', 12),
  ('ember_moon', 20),
  ('pearl_moon', 28),
  ('mirror_moon', 32),
  ('quiet_satellite', 11),
  ('soft_ring', 14),
  ('ember_ring', 21),
  ('aurora_ring', 30),
  ('halo_ring', 35),
  ('mist_sky', 8),
  ('aurora_veil', 26),
  ('sparkle_sky', 13),
  ('dust_trail', 10),
  ('pulse_orb', 17),
  ('distant_comet', 15),
  ('ribbon_comet', 28),
  ('nebula_haze_item', 18),
  ('friend_beacon', 16),
  ('orbit_spark', 25)
on conflict (cosmetic_key) do update
set
  price = excluded.price,
  active = true;

-- credit_stardust: service_role only (never callable with user JWT)
drop function if exists public.credit_stardust(integer, text, text);
drop function if exists public.credit_stardust(uuid, integer, text, text);

create or replace function public.credit_stardust(
  p_user_id uuid,
  p_amount integer,
  p_reason text,
  p_ref_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance integer;
  v_existing integer;
  v_expected integer;
begin
  if coalesce(auth.role(), '') is distinct from 'service_role' then
    return jsonb_build_object('ok', false, 'error', 'not_authorized');
  end if;

  if p_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_user');
  end if;

  if p_amount is null or p_amount <= 0 then
    return jsonb_build_object('ok', false, 'error', 'invalid_amount');
  end if;

  if p_reason is null or length(trim(p_reason)) = 0 then
    return jsonb_build_object('ok', false, 'error', 'invalid_reason');
  end if;

  if p_ref_key is null or length(trim(p_ref_key)) = 0 then
    return jsonb_build_object('ok', false, 'error', 'invalid_ref');
  end if;

  -- Fixed earn table (must match src/lib/cosmetics/config.ts).
  v_expected := case trim(p_reason)
    when 'session_completed' then 5
    when 'first_of_day' then 5
    when 'orbit_completed' then 20
    when 'weekly_goal' then 15
    when 'planet_evolution' then 10
    else null
  end;

  if v_expected is null or p_amount is distinct from v_expected then
    return jsonb_build_object('ok', false, 'error', 'invalid_earn');
  end if;

  select amount into v_existing
  from public.stardust_ledger
  where user_id = p_user_id and ref_key = p_ref_key;

  if found then
    select balance into v_balance
    from public.user_stardust_wallets
    where user_id = p_user_id;

    return jsonb_build_object(
      'ok', true,
      'already', true,
      'credited', 0,
      'balance', coalesce(v_balance, 0)
    );
  end if;

  insert into public.user_stardust_wallets (user_id, balance)
  values (p_user_id, 0)
  on conflict (user_id) do nothing;

  update public.user_stardust_wallets
  set
    balance = balance + p_amount,
    updated_at = now()
  where user_id = p_user_id
  returning balance into v_balance;

  begin
    insert into public.stardust_ledger (
      user_id, amount, reason, ref_key, balance_after
    ) values (
      p_user_id, p_amount, trim(p_reason), p_ref_key, v_balance
    );
  exception
    when unique_violation then
      update public.user_stardust_wallets
      set
        balance = balance - p_amount,
        updated_at = now()
      where user_id = p_user_id
      returning balance into v_balance;

      return jsonb_build_object(
        'ok', true,
        'already', true,
        'credited', 0,
        'balance', coalesce(v_balance, 0)
      );
  end;

  return jsonb_build_object(
    'ok', true,
    'already', false,
    'credited', p_amount,
    'balance', v_balance
  );
end;
$$;

revoke all on function public.credit_stardust(uuid, integer, text, text) from public;
-- Intentionally no grant to anon/authenticated. Call with service_role only.

-- purchase_cosmetic: price from catalog (client cannot choose price)
drop function if exists public.purchase_cosmetic(text, integer);
drop function if exists public.purchase_cosmetic(text);

create or replace function public.purchase_cosmetic(p_cosmetic_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_balance integer;
  v_owned boolean;
  v_price integer;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_authenticated');
  end if;

  if p_cosmetic_key is null or length(trim(p_cosmetic_key)) = 0 then
    return jsonb_build_object('ok', false, 'error', 'invalid_key');
  end if;

  select price into v_price
  from public.cosmetics_catalog
  where cosmetic_key = trim(p_cosmetic_key)
    and active = true;

  if v_price is null then
    return jsonb_build_object('ok', false, 'error', 'unknown_cosmetic');
  end if;

  select exists(
    select 1 from public.user_cosmetics
    where user_id = v_uid and cosmetic_key = trim(p_cosmetic_key)
  ) into v_owned;

  if v_owned then
    select balance into v_balance
    from public.user_stardust_wallets
    where user_id = v_uid;

    return jsonb_build_object(
      'ok', true,
      'already', true,
      'balance', coalesce(v_balance, 0)
    );
  end if;

  insert into public.user_stardust_wallets (user_id, balance)
  values (v_uid, 0)
  on conflict (user_id) do nothing;

  select balance into v_balance
  from public.user_stardust_wallets
  where user_id = v_uid
  for update;

  if coalesce(v_balance, 0) < v_price then
    return jsonb_build_object(
      'ok', false,
      'error', 'insufficient_stardust',
      'balance', coalesce(v_balance, 0)
    );
  end if;

  if v_price > 0 then
    update public.user_stardust_wallets
    set
      balance = balance - v_price,
      updated_at = now()
    where user_id = v_uid
    returning balance into v_balance;

    insert into public.stardust_ledger (
      user_id, amount, reason, ref_key, balance_after
    ) values (
      v_uid,
      -v_price,
      'purchase',
      'purchase:' || trim(p_cosmetic_key),
      v_balance
    );
  end if;

  insert into public.user_cosmetics (user_id, cosmetic_key, source)
  values (v_uid, trim(p_cosmetic_key), 'purchase');

  return jsonb_build_object(
    'ok', true,
    'already', false,
    'balance', coalesce(v_balance, 0),
    'cosmeticKey', trim(p_cosmetic_key)
  );
exception
  when unique_violation then
    select balance into v_balance
    from public.user_stardust_wallets
    where user_id = v_uid;
    return jsonb_build_object(
      'ok', true,
      'already', true,
      'balance', coalesce(v_balance, 0)
    );
end;
$$;

revoke all on function public.purchase_cosmetic(text) from public;
grant execute on function public.purchase_cosmetic(text) to authenticated;

-- ===========================================================================
-- 2) Orbit recommendation completion IDOR fix
-- ===========================================================================

create or replace function public.complete_orbit_recommendation_for_progress(
  p_progress_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  progress public.user_orbit_progress%rowtype;
  caller uuid := auth.uid();
begin
  if caller is null then
    raise exception 'not_authenticated';
  end if;

  select * into progress
  from public.user_orbit_progress
  where id = p_progress_id
    and user_id = caller;

  if progress.id is null then
    return;
  end if;

  if progress.source_recommendation_id is not null then
    update public.orbit_recommendations
    set
      status = 'completed',
      completed_at = coalesce(completed_at, now()),
      updated_at = now()
    where id = progress.source_recommendation_id
      and recipient_user_id = progress.user_id
      and status in ('new', 'viewed', 'started');
  end if;

  update public.orbit_recommendations
  set
    status = 'completed',
    completed_at = coalesce(completed_at, now()),
    updated_at = now()
  where recipient_user_id = progress.user_id
    and orbit_key = progress.orbit_key
    and status in ('new', 'viewed', 'started');

  delete from public.notifications n
  using public.orbit_recommendations r
  where n.reference_id = r.id
    and n.user_id = progress.user_id
    and n.type in ('orbit_recommendation', 'orbit_recommendation_reminder')
    and r.recipient_user_id = progress.user_id
    and r.orbit_key = progress.orbit_key
    and r.status = 'completed';
end;
$$;

revoke all on function public.complete_orbit_recommendation_for_progress(uuid) from public;
grant execute on function public.complete_orbit_recommendation_for_progress(uuid) to authenticated;

-- ===========================================================================
-- 3) Professional signup starts pending
-- ===========================================================================

alter table public.professional_profiles
  alter column verification_status set default 'pending';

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
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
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
    -- Keep existing verification_status (do not self-upgrade to verified).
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
-- 4) Drop age-gate / parental consent
-- ===========================================================================

drop function if exists public.clear_age_gate_13_plus();
drop function if exists public.request_parental_consent(text);
drop function if exists public.approve_parental_consent(text);
drop function if exists public.get_own_pending_parental_consent();
drop function if exists public.hash_parental_consent_token(text);
drop function if exists public.is_age_gate_cleared(text);

drop table if exists public.parental_consent_requests;

alter table public.profiles
  drop constraint if exists profiles_age_gate_status_check;

alter table public.profiles
  drop column if exists age_gate_status,
  drop column if exists age_gate_cleared_at;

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

  new.updated_at := now();
  return new;
end;
$$;
-- <<< END 20260816_security_hardening.sql

-- >>> BEGIN 20261227_confidence_platform.sql
-- Additive, backward-compatible fields for the confidence / well-being update.
-- Does not rewrite historical sessions, analyses, or recordings.
-- Review before applying. Do not run destructive commands.
--
-- Compatibility:
--   New columns are nullable. Existing rows stay valid.
--   App reads already fall back when these columns are missing.
--
-- Security:
--   These columns live on sessions, session_attempts, and session_analyses.
--   Existing RLS stays in force: only the row owner (auth.uid() = user_id,
--   or the owning session's user_id) can select, insert, update, or delete.
--   Professionals have no SELECT policy on these tables.
--   Comfort check-ins and acoustic metrics are not copied into professional
--   recommendation, connection, or profile queries.
--
-- Reversibility:
--   See supabase/migrations/20261227_confidence_platform_reverse.sql.
--   Reverse only on a scratch or staging database. Dropping columns deletes
--   any new check-in, acoustic, or analysis v2 data written after apply.

-- Acoustic metrics computed on-device and stored as compact JSON.
alter table public.session_attempts
  add column if not exists acoustic_metrics jsonb,
  add column if not exists acoustic_algorithm_version text;

comment on column public.session_attempts.acoustic_metrics is
  'Derived acoustic statistics only. Never raw audio. Null for historical attempts. Owner-only via existing session_attempts RLS.';

comment on column public.session_attempts.acoustic_algorithm_version is
  'On-device acoustic algorithm version. Null for historical attempts.';

-- Revised analysis contract. Historical rows stay readable with old columns.
alter table public.session_analyses
  add column if not exists content_title text,
  add column if not exists content_description text,
  add column if not exists delivery_title text,
  add column if not exists delivery_description text,
  add column if not exists analysis_schema_version text,
  add column if not exists safety_flag text;

comment on column public.session_analyses.analysis_schema_version is
  '1 = strength/observation/experiment. 2 = what worked / what you said / how you said it / next experiment.';

comment on column public.session_analyses.safety_flag is
  'Optional distress category for the support short-circuit. Not a diagnosis. Owner-only via existing session_analyses RLS.';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'session_analyses_safety_flag_check'
  ) then
    alter table public.session_analyses
      add constraint session_analyses_safety_flag_check
      check (
        safety_flag is null
        or safety_flag in (
          'self_harm',
          'abuse',
          'immediate_danger',
          'severe_distress'
        )
      );
  end if;
end $$;

-- Optional self-reported comfort. Separate from AI metrics. Not shared with professionals.
alter table public.sessions
  add column if not exists comfort_before smallint
    check (comfort_before is null or comfort_before between 1 and 5),
  add column if not exists comfort_after smallint
    check (comfort_after is null or comfort_after between 1 and 5);

comment on column public.sessions.comfort_before is
  'Optional self-report 1-5. Not a validated psychological scale. Not visible to professionals. Owner-only via existing sessions RLS.';
comment on column public.sessions.comfort_after is
  'Optional self-report 1-5. Not a validated psychological scale. Not visible to professionals. Owner-only via existing sessions RLS.';
-- <<< END 20261227_confidence_platform.sql

-- >>> BEGIN 20261227_halo_api_grants.sql
-- Additive API grants for projects with automatic Data API grants disabled.
-- RLS policies stay unchanged. These grants only let PostgREST reach tables
-- that existing owner-only policies already restrict.
--
-- Do not grant ALL. Do not disable RLS. Do not give anon table access.

-- ---------------------------------------------------------------------------
-- authenticated: privileges matching existing RLS policies and Halo queries
-- Anonymous guest sessions use the authenticated role.
-- ---------------------------------------------------------------------------

grant select, insert, update, delete on table public.reflections to authenticated;
grant select, insert, update, delete on table public.sessions to authenticated;
grant select, insert, update, delete on table public.session_attempts to authenticated;
grant select, insert, update, delete on table public.session_analyses to authenticated;

grant select, insert, update on table public.profiles to authenticated;
grant select, update on table public.professional_profiles to authenticated;

grant select, insert, update on table public.connections to authenticated;
grant select, insert, update on table public.notifications to authenticated;

grant select, insert, update, delete on table public.user_orbit_progress to authenticated;
grant select, insert, update, delete on table public.orbit_summative_analyses to authenticated;
grant select, update on table public.orbit_recommendations to authenticated;

grant select, insert, update, delete on table public.user_voice_summaries to authenticated;

grant select, insert on table public.gamification_event_log to authenticated;
grant select, insert, update on table public.weekly_voice_progress to authenticated;
grant select, insert on table public.weekly_voice_contributions to authenticated;
grant select, insert, update on table public.user_celestial_rewards to authenticated;
grant select, insert, update on table public.user_milestones to authenticated;
grant select, insert, update on table public.user_gamification_reveals to authenticated;

grant select, insert, update on table public.user_preferences to authenticated;
grant select, delete on table public.user_blocks to authenticated;
grant select, insert on table public.reports to authenticated;
grant select, insert, update on table public.analysis_feedback to authenticated;
grant select, insert on table public.user_feedback to authenticated;

grant select on table public.user_stardust_wallets to authenticated;
grant select on table public.stardust_ledger to authenticated;
grant select on table public.user_cosmetics to authenticated;
grant select, insert, update, delete on table public.universe_slot_assignments to authenticated;
grant select on table public.cosmetics_catalog to authenticated;

-- ---------------------------------------------------------------------------
-- service_role: server-only RPCs that are intentionally unavailable to users.
-- Table access for these jobs stays inside security definer functions.
-- ---------------------------------------------------------------------------

grant execute on function public.credit_stardust(uuid, integer, text, text) to service_role;
grant execute on function public.process_orbit_recommendation_reminders(integer, integer) to service_role;
-- <<< END 20261227_halo_api_grants.sql

-- >>> BEGIN 20261227_youth_safety.sql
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
-- <<< END 20261227_youth_safety.sql

-- >>> BEGIN 20261228_eligibility_attach_guard.sql
-- Prevent leftover pre-auth tickets from overwriting an existing account's
-- eligibility. Guests and brand-new signups may still attach a ticket.
-- Existing registered users must complete their own age check.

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

  if current_status in ('blocked_under_13', 'awaiting_parent') then
    return jsonb_build_object(
      'ok', true,
      'status', current_status,
      'age_band', (select age_band from public.profiles where id = uid),
      'practice_eligible', false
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
-- <<< END 20261228_eligibility_attach_guard.sql

-- >>> BEGIN 20261229_recording_disclosure_guard.sql
-- Require the first-recording notice before practice writes.
-- Apply to halo-testing first. Do not apply to production without owner approval.

create or replace function public.current_user_recording_allowed()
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
      and p.recording_disclosure_accepted_at is not null
  );
$$;

revoke all on function public.current_user_recording_allowed() from public;
grant execute on function public.current_user_recording_allowed() to authenticated;

drop policy if exists "Users can insert own sessions" on public.sessions;
create policy "Users can insert own sessions"
  on public.sessions
  for insert
  with check (
    auth.uid() = user_id
    and public.current_user_recording_allowed()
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
    and public.current_user_recording_allowed()
  );

drop policy if exists "Users can insert own reflections" on public.reflections;
create policy "Users can insert own reflections"
  on public.reflections
  for insert
  with check (
    auth.uid() = user_id
    and public.current_user_recording_allowed()
  );

drop policy if exists "Users can upload own reflection audio" on storage.objects;
create policy "Users can upload own reflection audio"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'reflections-audio'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.current_user_recording_allowed()
  );
-- <<< END 20261229_recording_disclosure_guard.sql

-- >>> BEGIN 20261230_clear_notifications.sql
-- "Clear all" in the notification window.
-- Lets people permanently delete their own notifications, and nobody else's.
-- The things a notification points to (connections, recommendations,
-- decorations, milestones, summaries) live in their own tables and stay put.

drop policy if exists "Users can delete own notifications"
  on public.notifications;

create policy "Users can delete own notifications"
  on public.notifications
  for delete
  using (auth.uid() = user_id);

grant delete on table public.notifications to authenticated;
-- <<< END 20261230_clear_notifications.sql

-- >>> BEGIN 20261231_universe_customization.sql
-- Expand Universe customization slots and add the new Stardust catalog rows.
-- Existing purchases, balances, and placements stay in place.

do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select con.conname
    from pg_constraint con
    where con.conrelid = 'public.universe_slot_assignments'::regclass
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%slot_key%'
  loop
    execute format(
      'alter table public.universe_slot_assignments drop constraint %I',
      constraint_name
    );
  end loop;
end $$;

alter table public.universe_slot_assignments
  add constraint universe_slot_assignments_slot_key_check
  check (
    slot_key in (
      'creature',
      'ground',
      'moon',
      'ring',
      'sky',
      'outer_comet',
      'nebula_haze',
      'space_north',
      'space_west',
      'space_east',
      'space_south'
    )
  );

insert into public.cosmetics_catalog (cosmetic_key, price) values
  ('golden_comet', 22),
  ('lavender_comet', 22),
  ('iridescent_comet', 32),
  ('meteor_shower', 27),
  ('northern_lights', 30),
  ('rose_nebula', 24),
  ('violet_nebula', 24),
  ('spiral_galaxy', 34),
  ('dust_cloud', 16),
  ('star_cluster', 18),
  ('cosmic_butterfly', 26),
  ('floating_crystal', 20),
  ('shooting_trail', 19),
  ('asteroid_cluster', 17),
  ('celestial_lantern', 21),
  ('star_cat', 23),
  ('moss_turtle', 19),
  ('paper_crane', 16),
  ('petal_ring', 27),
  ('ice_ring', 18),
  ('blossom_moon', 22),
  ('lantern_moon', 26),
  ('moonflower', 14),
  ('observatory', 29),
  ('crystal_cottage', 25)
on conflict (cosmetic_key) do update
set
  price = excluded.price,
  active = true;
-- <<< END 20261231_universe_customization.sql

-- >>> BEGIN 20270101_security_hardening.sql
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
-- <<< END 20270101_security_hardening.sql

-- >>> BEGIN 20270102_abuse_and_reward_locks.sql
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
-- <<< END 20270102_abuse_and_reward_locks.sql

-- >>> BEGIN 20270103_signup_csp_permissions.sql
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
-- <<< END 20270103_signup_csp_permissions.sql

-- >>> BEGIN 20270104_signup_eligibility_carryforward.sql
-- Carry a signup eligibility ticket onto the confirmed account.
-- Apply to halo-testing first. Production needs owner approval.
--
-- Tickets are bound to the new user at signup, then applied after
-- confirmation if the ticket is still valid. A ticket cannot move to
-- another account. Expired or invalid tickets require a new check.

create or replace function public.bind_signup_eligibility_ticket(
  p_user_id uuid,
  p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  rec public.eligibility_tickets%rowtype;
  is_anon boolean := false;
  created_at timestamptz;
  current_status text;
begin
  if p_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_user');
  end if;

  select coalesce(u.is_anonymous, false), u.created_at
    into is_anon, created_at
  from auth.users u
  where u.id = p_user_id;

  if created_at is null or is_anon then
    return jsonb_build_object('ok', false, 'error', 'invalid_user');
  end if;

  if created_at < now() - interval '30 minutes' then
    return jsonb_build_object('ok', false, 'error', 'existing_account');
  end if;

  insert into public.profiles (id, account_role)
  values (p_user_id, 'user')
  on conflict (id) do nothing;

  select eligibility_status into current_status
  from public.profiles
  where id = p_user_id;

  if public.is_practice_eligible_status(current_status) then
    return jsonb_build_object(
      'ok', true,
      'status', current_status,
      'practice_eligible', true,
      'already_cleared', true
    );
  end if;

  select * into rec
  from public.eligibility_tickets
  where token_hash = public.hash_eligibility_token(trim(coalesce(p_token, '')))
  limit 1;

  if rec.id is null or rec.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if not public.is_practice_eligible_status(rec.status) then
    return jsonb_build_object('ok', false, 'error', 'not_eligible', 'status', rec.status);
  end if;

  if rec.attached_user_id is not null and rec.attached_user_id is distinct from p_user_id then
    return jsonb_build_object('ok', false, 'error', 'already_attached');
  end if;

  update public.eligibility_tickets
  set attached_user_id = p_user_id
  where id = rec.id
    and (attached_user_id is null or attached_user_id = p_user_id);

  if not found then
    return jsonb_build_object('ok', false, 'error', 'already_attached');
  end if;

  return jsonb_build_object(
    'ok', true,
    'status', rec.status,
    'age_band', rec.age_band,
    'practice_eligible', true
  );
end;
$$;

revoke all on function public.bind_signup_eligibility_ticket(uuid, text) from public;
revoke all on function public.bind_signup_eligibility_ticket(uuid, text) from anon, authenticated;
grant execute on function public.bind_signup_eligibility_ticket(uuid, text) to service_role;

create or replace function public.apply_bound_signup_eligibility()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  rec public.eligibility_tickets%rowtype;
  current_status text;
  confirmed_at timestamptz;
  is_anon boolean := false;
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthenticated');
  end if;

  perform public.ensure_own_profile();

  select coalesce(u.is_anonymous, false), coalesce(u.email_confirmed_at, u.confirmed_at)
    into is_anon, confirmed_at
  from auth.users u
  where u.id = uid;

  if is_anon or confirmed_at is null then
    return jsonb_build_object('ok', false, 'error', 'unconfirmed');
  end if;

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

  select * into rec
  from public.eligibility_tickets
  where attached_user_id = uid
  order by created_at desc
  limit 1;

  if rec.id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if rec.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'expired');
  end if;

  if not public.is_practice_eligible_status(rec.status) then
    return jsonb_build_object('ok', false, 'error', 'not_eligible', 'status', rec.status);
  end if;

  perform set_config('haelo.bypass_profile_guard', 'on', true);
  update public.profiles
  set
    age_band = rec.age_band,
    birth_year = rec.birth_year,
    birth_month = rec.birth_month,
    eligibility_status = rec.status,
    eligibility_cleared_at = coalesce(eligibility_cleared_at, now()),
    adult_attested_at = case
      when rec.age_band = '18_plus' then coalesce(adult_attested_at, now())
      else adult_attested_at
    end,
    updated_at = now()
  where id = uid;

  return jsonb_build_object(
    'ok', true,
    'status', rec.status,
    'age_band', rec.age_band,
    'practice_eligible', true
  );
end;
$$;

revoke all on function public.apply_bound_signup_eligibility() from public;
revoke all on function public.apply_bound_signup_eligibility() from anon;
grant execute on function public.apply_bound_signup_eligibility() to authenticated;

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

  select coalesce(u.is_anonymous, false), u.created_at
    into is_anon, created_at
  from auth.users u
  where u.id = uid;

  if not is_anon and rec.attached_user_id is distinct from uid then
    if created_at is null or created_at < now() - interval '2 hours' then
      return jsonb_build_object('ok', false, 'error', 'existing_account');
    end if;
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
-- <<< END 20270104_signup_eligibility_carryforward.sql

-- >>> BEGIN 20270104c_impact_stats.sql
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
-- <<< END 20270104c_impact_stats.sql

-- >>> BEGIN 20270104d_site_visits.sql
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
-- <<< END 20270104d_site_visits.sql

-- >>> BEGIN 20270105_impact_anonymous_sessions.sql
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
-- <<< END 20270105_impact_anonymous_sessions.sql

