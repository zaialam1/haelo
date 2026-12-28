#!/usr/bin/env node
/**
 * Read-only checks for the halo-testing database.
 */
import pg from "pg";
import { loadTestingEnv, TESTING_PROJECT_REF } from "./testing-env.mjs";

const REQUIRED_TABLES = [
  "profiles",
  "sessions",
  "session_attempts",
  "session_analyses",
  "user_orbit_progress",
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
];

async function main() {
  const testing = loadTestingEnv({ requireDbUrl: true });
  console.log(`Verifying halo-testing (${TESTING_PROJECT_REF})`);

  const client = new pg.Client({
    connectionString: testing.HALO_TESTING_DB_URL.trim(),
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
         )
       order by table_name, column_name`,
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
      [["sessions", "session_attempts", "session_analyses", "profiles"]],
    );
    const authUsers = await client.query("select count(*)::int as auth_users from auth.users");
    const sessions = await client.query("select count(*)::int as sessions from public.sessions");
    const nonAnonymous = await client.query(
      "select count(*)::int as n from auth.users where coalesce(is_anonymous, false) = false",
    );

    await client.query("commit");

    const foundTables = tables.rows.map((row) => row.table_name);
    const foundColumns = columns.rows.map((row) => row.column_name);
    const missingTables = REQUIRED_TABLES.filter((name) => !foundTables.includes(name));
    const missingColumns = REQUIRED_COLUMNS.filter((name) => !foundColumns.includes(name));
    const rlsDisabled = rls.rows.filter((row) => !row.relrowsecurity).map((row) => row.relname);

    console.log(
      JSON.stringify(
        {
          database: identity.rows[0],
          tables: foundTables,
          columns: columns.rows,
          bucket: bucket.rows[0] || null,
          rls: rls.rows,
          authUsers: authUsers.rows[0].auth_users,
          nonAnonymousUsers: nonAnonymous.rows[0].n,
          sessions: sessions.rows[0].sessions,
        },
        null,
        2,
      ),
    );

    const failures = [];
    if (missingTables.length) failures.push(`missing tables: ${missingTables.join(", ")}`);
    if (missingColumns.length) failures.push(`missing columns: ${missingColumns.join(", ")}`);
    if (!bucket.rows[0]) failures.push("missing reflections-audio bucket");
    if (bucket.rows[0]?.public) failures.push("reflections-audio bucket is public");
    if (rlsDisabled.length) failures.push(`RLS disabled: ${rlsDisabled.join(", ")}`);
    if (nonAnonymous.rows[0].n !== 0) {
      failures.push(
        `expected no copied email accounts, found ${nonAnonymous.rows[0].n} non-anonymous users`,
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
