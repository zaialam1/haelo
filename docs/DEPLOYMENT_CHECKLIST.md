# Halo production deployment checklist

Do not use this until the owner explicitly approves a production deploy.
Until then: no commit, push, production change, or production migration.

Production project: `qimsncihvbfpstngtuzv` (`https://www.halo-speak.com`)
Testing project: `dooxlthlsuzoxvitckhl` (localhost:3001 only)

## 1. Production schema

The first five migrations were already applied to production on December 27:

1. `20261227_confidence_platform.sql`
2. `20261227_halo_api_grants.sql`
3. `20261227_youth_safety.sql`
4. `20261228_eligibility_attach_guard.sql`
5. `20261229_recording_disclosure_guard.sql`

Do not reapply those files unless a production schema check shows they are missing. Verify first. A read-only check is `node scripts/verify-production-schema.mjs`. It must use production credentials and must refuse halo-testing.

Confirm on production:

- `session_analyses.safety_flag` exists
- `profiles.eligibility_status` and `profiles.recording_disclosure_accepted_at` exist
- `attach_eligibility_ticket`, `current_user_recording_allowed`, and `is_practice_eligible_status` exist
- `reflections-audio` is still private
- RLS is on for sessions, attempts, analyses, profiles, and notifications

The remaining migration is `20261230_clear_notifications.sql`. Apply it only after approval, and only if the owner-only delete policy is not already present. It is required before Clear all can work. Signed-out visitors must stay unable to delete.

Do not run `supabase/review/20261227_confidence_platform_reverse.sql` on production. That reverse script drops comfort, acoustic, analysis, and safety-flag columns.

If a later check finds one of the December 27 objects missing, stop and review. Do not blindly rerun the whole set.

## 2. Production backups

Before any production write:

- Confirm the production Supabase project has a current backup or point-in-time recovery window
- Record the backup timestamp
- Export or snapshot the production schema
- Note that Storage recordings are separate from the database backup
- Leave `HALO_MAINTENANCE_MODE` ready if writes must pause during the migration

Do not restore a testing dump onto production. Do not copy halo-testing accounts or sessions into production.

## 3. Environment variables

Production must keep production values. Do not point production at halo-testing.

Required:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `OPENAI_API_KEY`
- `NEXT_PUBLIC_SITE_URL` (`https://www.halo-speak.com`)
- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL`
- `CRON_SECRET`

Also confirm, if used:

- `ELIGIBILITY_COOKIE_SECRET`
- `HALO_ADMIN_EMAILS`
- `HALO_OWNER_EMAIL`
- `OPENAI_ANALYSIS_MODEL`
- `OPENAI_TRANSCRIPTION_MODEL`
- `NEXT_PUBLIC_ANALYTICS_ENABLED`
- `NEXT_PUBLIC_POSTHOG_KEY`
- `NEXT_PUBLIC_POSTHOG_HOST`
- `POSTHOG_PERSONAL_API_KEY`
- `POSTHOG_PROJECT_ID`
- `HALO_MAINTENANCE_MODE` unset after the deploy

A production build must not pick up `.env.testing.local`. A testing server must not pick up production Supabase credentials from `.env.local`.

## 4. Rollback

If the app deploy fails:

- Redeploy the previous production build
- Leave the database unchanged unless `20261230_clear_notifications.sql` was applied in the same window and the owner asks to reverse that one change

If `20261230_clear_notifications.sql` fails:

- Stop
- Do not run the reverse script on production
- Restore from the backup taken before the migration if the failed migration left the schema half-applied
- Keep recordings and session history unless the owner decides otherwise

If the app is live but Clear all fails:

- Confirm whether `20261230_clear_notifications.sql` is present
- Prefer adding that policy over dropping December 27 columns

## 5. Post-deployment verification

On production, after approval:

- Home, Journey, My Voice, Store, and Decorate load in light and dark mode
- A signed-in teen can record, play back, get a transcript, and receive feedback
- A retake still keeps both recordings
- Notifications open, mark read, and Clear all removes only that user's notifications
- Streak stars still match the streak count
- Age eligibility and the first-recording notice still block practice when required
- Professionals still cannot open another person's My Voice, recordings, or transcripts
- Password reset email still arrives
- `/admin` still requires an owner or admin email
- Cron routes still reject requests without `CRON_SECRET`

## 6. Safety flags

Current runtime rules:

- A stored `safety_flag` stays on the session
- A clean retake does not clear it
- My Voice and aggregate trends skip flagged sessions
- If the flag is missing, a saved transcript that matches the distress rules is still excluded
- A support response kept on the first attempt is still treated as flagged

What cannot be recovered:

- A moderation flag that was cleared, with no support response left in the saved feedback, and with no distress wording in the transcript
- Do not invent a replacement flag from tone, pauses, or ordinary stress

Any production backfill needs a separate review of production records. This checklist does not authorize one.
