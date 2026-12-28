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
