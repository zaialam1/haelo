#!/usr/bin/env node
/**
 * Read-only checks for the halo-testing database.
 *
 * halo-testing is a live test project, so email accounts are expected.
 * Isolation is enforced by refusing production credentials and by failing
 * if any account predates this testing project. A copied production dump
 * would bring those older accounts with it.
 */
import pg from "pg";
import {
  loadTestingEnv,
  PRODUCTION_PROJECT_REF,
  TESTING_PROJECT_REF,
} from "./testing-env.mjs";

/** halo-testing accounts begin on this day. Anything older is treated as a copy. */
const TESTING_ACCOUNTS_BEGIN = "2026-12-27T00:00:00.000Z";

const REQUIRED_TABLES = [
  "profiles",
  "sessions",
  "session_attempts",
  "session_analyses",
  "user_orbit_progress",
  "notifications",
  "parental_consent_requests",
];

const REQUIRED_COLUMNS = [
  "comfort_before",
  "comfort_after",
  "acoustic_metrics",
  "acoustic_algorithm_version",
  "content_title",
  "delivery_title",
  "analysis_schema_version",
  "safety_flag",
  "eligibility_status",
  "recording_disclosure_accepted_at",
];

const REQUIRED_FUNCTIONS = [
  "attach_eligibility_ticket",
  "apply_bound_signup_eligibility",
  "bind_signup_eligibility_ticket",
  "current_user_recording_allowed",
  "is_practice_eligible_status",
];

async function main() {
  const testing = loadTestingEnv({ requireDbUrl: true });
  const dbUrl = testing.HALO_TESTING_DB_URL.trim();
  if (dbUrl.includes(PRODUCTION_PROJECT_REF) || !dbUrl.includes(TESTING_PROJECT_REF)) {
    throw new Error("Refusing to verify: database URL is not halo-testing.");
  }
  console.log(`Verifying halo-testing (${TESTING_PROJECT_REF})`);

  const client = new pg.Client({
    connectionString: dbUrl,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();

  try {
    await client.query("begin read only");

    const identity = await client.query(
      "select current_user as db_user, current_database() as database_name",
    );
    const tables = await client.query(
      `select table_name
       from information_schema.tables
       where table_schema = 'public'
         and table_name = any($1)
       order by table_name`,
      [REQUIRED_TABLES],
    );
    const columns = await client.query(
      `select table_name, column_name
       from information_schema.columns
       where table_schema = 'public'
         and (
           (table_name = 'sessions' and column_name in ('comfort_before', 'comfort_after'))
           or (table_name = 'session_attempts' and column_name in ('acoustic_metrics', 'acoustic_algorithm_version'))
           or (table_name = 'session_analyses' and column_name in ('content_title', 'delivery_title', 'analysis_schema_version', 'safety_flag'))
           or (table_name = 'profiles' and column_name in ('eligibility_status', 'recording_disclosure_accepted_at'))
         )
       order by table_name, column_name`,
    );
    const functions = await client.query(
      `select p.proname
       from pg_proc p
       join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public'
         and p.proname = any($1)
       order by p.proname`,
      [REQUIRED_FUNCTIONS],
    );
    const bucket = await client.query(
      "select id, public from storage.buckets where id = 'reflections-audio'",
    );
    const rls = await client.query(
      `select c.relname, c.relrowsecurity
       from pg_class c
       join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public'
         and c.relname = any($1)
       order by c.relname`,
      [["sessions", "session_attempts", "session_analyses", "profiles", "notifications"]],
    );
    const deletePolicy = await client.query(
      `select policyname, qual
       from pg_policies
       where schemaname = 'public'
         and tablename = 'notifications'
         and cmd = 'DELETE'`,
    );
    const grants = await client.query(
      `select
         has_table_privilege('authenticated', 'public.notifications', 'delete') as authenticated_delete,
         has_table_privilege('anon', 'public.notifications', 'delete') as anon_delete`,
    );
    const authUsers = await client.query("select count(*)::int as auth_users from auth.users");
    const sessions = await client.query("select count(*)::int as sessions from public.sessions");
    const anonymous = await client.query(
      "select count(*)::int as n from auth.users where coalesce(is_anonymous, false) = true",
    );
    const emailAccounts = await client.query(
      `select
         count(*)::int as n,
         count(*) filter (where created_at < $1::timestamptz)::int as older_than_testing
       from auth.users
       where coalesce(is_anonymous, false) = false`,
      [TESTING_ACCOUNTS_BEGIN],
    );

    await client.query("commit");

    const foundTables = tables.rows.map((row) => row.table_name);
    const foundColumns = columns.rows.map((row) => row.column_name);
    const foundFunctions = functions.rows.map((row) => row.proname);
    const missingTables = REQUIRED_TABLES.filter((name) => !foundTables.includes(name));
    const missingColumns = REQUIRED_COLUMNS.filter((name) => !foundColumns.includes(name));
    const missingFunctions = REQUIRED_FUNCTIONS.filter((name) => !foundFunctions.includes(name));
    const rlsDisabled = rls.rows.filter((row) => !row.relrowsecurity).map((row) => row.relname);
    const ownerDelete = deletePolicy.rows.length === 1
      && /auth\.uid\(\)/.test(deletePolicy.rows[0].qual || "")
      && /user_id/.test(deletePolicy.rows[0].qual || "");

    console.log(
      JSON.stringify(
        {
          database: identity.rows[0],
          tables: foundTables,
          columns: columns.rows,
          functions: foundFunctions,
          bucket: bucket.rows[0] || null,
          rls: rls.rows,
          notificationDelete: {
            policies: deletePolicy.rows.map((row) => row.policyname),
            authenticatedDelete: grants.rows[0].authenticated_delete,
            anonDelete: grants.rows[0].anon_delete,
          },
          authUsers: authUsers.rows[0].auth_users,
          anonymousUsers: anonymous.rows[0].n,
          emailAccounts: emailAccounts.rows[0].n,
          emailAccountsOlderThanTesting: emailAccounts.rows[0].older_than_testing,
          sessions: sessions.rows[0].sessions,
        },
        null,
        2,
      ),
    );

    const failures = [];
    if (missingTables.length) failures.push(`missing tables: ${missingTables.join(", ")}`);
    if (missingColumns.length) failures.push(`missing columns: ${missingColumns.join(", ")}`);
    if (missingFunctions.length) failures.push(`missing functions: ${missingFunctions.join(", ")}`);
    if (!bucket.rows[0]) failures.push("missing reflections-audio bucket");
    if (bucket.rows[0]?.public) failures.push("reflections-audio bucket is public");
    if (rlsDisabled.length) failures.push(`RLS disabled: ${rlsDisabled.join(", ")}`);
    if (!ownerDelete) failures.push("notifications delete policy is missing or not owner-only");
    if (!grants.rows[0].authenticated_delete) {
      failures.push("authenticated users cannot delete notifications");
    }
    if (grants.rows[0].anon_delete) {
      failures.push("signed-out visitors can delete notifications");
    }
    if (emailAccounts.rows[0].older_than_testing !== 0) {
      failures.push(
        `found ${emailAccounts.rows[0].older_than_testing} email accounts created before halo-testing began`,
      );
    }

    if (failures.length) {
      throw new Error(`halo-testing verification failed: ${failures.join("; ")}`);
    }

    console.log("halo-testing verification passed.");
  } catch (error) {
    try {
      await client.query("rollback");
    } catch {
      // Ignore rollback errors after a failed read-only check.
    }
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
