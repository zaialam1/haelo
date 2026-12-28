-- Reverse of 20261227_confidence_platform.sql.
-- Use only on a scratch or staging database after a test apply.
-- Do not run this against production.
-- This file lives outside supabase/migrations so it cannot be applied
-- automatically with the forward migration.
-- Dropping these columns deletes comfort check-ins, acoustic metrics,
-- analysis v2 fields, and safety flags written after the forward migration.
-- Historical session text, recordings, and v1 analysis columns stay intact.

alter table public.session_analyses
  drop constraint if exists session_analyses_safety_flag_check;

alter table public.session_attempts
  drop column if exists acoustic_metrics,
  drop column if exists acoustic_algorithm_version;

alter table public.session_analyses
  drop column if exists content_title,
  drop column if exists content_description,
  drop column if exists delivery_title,
  drop column if exists delivery_description,
  drop column if exists analysis_schema_version,
  drop column if exists safety_flag;

alter table public.sessions
  drop column if exists comfort_before,
  drop column if exists comfort_after;
