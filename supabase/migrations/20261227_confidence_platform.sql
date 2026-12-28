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
