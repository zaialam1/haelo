#!/usr/bin/env node
/**
 * Checks "Clear all" permissions on halo-testing: people can delete their own
 * notifications and nobody else's. Everything runs in one transaction that is
 * rolled back, so no data changes.
 * Run: npm run test:notification-clear
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import pg from "pg";
import { loadTestingEnv, TESTING_PROJECT_REF } from "./testing-env.mjs";

const MIGRATION = "supabase/migrations/20261230_clear_notifications.sql";
const testing = loadTestingEnv({ requireDbUrl: true });
const client = new pg.Client({
  connectionString: testing.HALO_TESTING_DB_URL.trim(),
  ssl: { rejectUnauthorized: false },
});

const ok = (name) => console.log(`  ok  ${name}`);
const count = async (sql, params = []) => Number((await client.query(sql, params)).rows[0].n);
const total = (userId) =>
  count("select count(*) n from public.notifications where user_id = $1", [userId]);

/** Runs one statement the way the app would, as the given signed-in user. */
async function as(role, userId, sql, params) {
  await client.query("savepoint attempt");
  try {
    await client.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify(userId ? { sub: userId, role } : { role }),
    ]);
    await client.query(`set local role ${role}`);
    const result = await client.query(sql, params);
    await client.query("reset role");
    return { deleted: result.rowCount };
  } catch (error) {
    await client.query("rollback to savepoint attempt");
    return { denied: error.code };
  }
}

await client.connect();
console.log(`Notification clearing on halo-testing (${TESTING_PROJECT_REF})`);
const before = await count("select count(*) n from public.notifications");
try {
  await client.query("begin");

  const policies = await client.query(
    `select policyname, qual from pg_policies
     where schemaname = 'public' and tablename = 'notifications' and cmd in ('DELETE', 'ALL')`,
  );
  assert.equal(policies.rows.length, 1, "exactly one delete policy");
  assert.match(policies.rows[0].qual, /auth\.uid\(\).*= user_id/);
  assert.equal(
    await count(
      "select count(*) n from pg_class where oid = 'public.notifications'::regclass and relrowsecurity",
    ),
    1,
  );
  ok("already applied: one owner-only delete policy, row security on");

  await client.query(readFileSync(MIGRATION, "utf8"));
  await client.query(readFileSync(MIGRATION, "utf8"));
  ok("safe to run again");

  // Two people who both have notifications, copied from existing rows.
  const users = (await client.query("select id from auth.users order by created_at limit 2")).rows;
  assert.equal(users.length, 2);
  const [owner, other] = users.map((u) => u.id);
  const sample = (await client.query("select * from public.notifications limit 1")).rows[0];
  assert.ok(sample, "halo-testing needs at least one notification to copy");
  const columns = (
    await client.query(
      `select column_name from information_schema.columns
       where table_schema = 'public' and table_name = 'notifications'
         and column_name not in ('id', 'user_id') and is_generated = 'NEVER'`,
    )
  ).rows.map((r) => `"${r.column_name}"`);
  for (const id of [owner, other]) {
    await client.query("savepoint seed");
    await client.query(
      `insert into public.notifications (user_id, ${columns.join(", ")})
       select $1, ${columns.join(", ")} from public.notifications where id = $2`,
      [id, sample.id],
    ).catch(async (error) => {
      // Already has this one, which is all the check needs.
      if (error.code !== "23505") throw error;
      await client.query("rollback to savepoint seed");
    });
  }
  const [ownerHad, otherHad] = [await total(owner), await total(other)];
  assert.ok(ownerHad > 0 && otherHad > 0);

  const theft = await as("authenticated", owner, "delete from public.notifications where user_id = $1", [other]);
  assert.equal(theft.deleted, 0);
  assert.equal(await total(other), otherHad);
  ok("nobody can delete someone else's notifications");

  const anon = await as("anon", null, "delete from public.notifications");
  assert.ok(anon.denied === "42501" || anon.deleted === 0, JSON.stringify(anon));
  assert.equal(await total(other), otherHad);
  ok("signed-out visitors cannot delete any");

  const everything = await as("authenticated", owner, "delete from public.notifications");
  assert.equal(everything.deleted, ownerHad);
  assert.equal(await total(owner), 0);
  assert.equal(await total(other), otherHad);
  ok("clearing everything removes only your own");
} finally {
  await client.query("rollback");
}
assert.equal(await count("select count(*) n from public.notifications"), before);
ok("no data changed");
await client.end();
