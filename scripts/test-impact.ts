/** Run: npx tsx scripts/test-impact.ts */
import assert from "node:assert/strict";
import { hasImpactAccess, impactExclusions, toImpactStats } from "../src/lib/impact/stats";

const token = "a".repeat(40);
assert.ok(hasImpactAccess(`Bearer ${token}`, token));
assert.ok(!hasImpactAccess(`Bearer ${"b".repeat(40)}`, token));
assert.ok(!hasImpactAccess(token, token));
assert.ok(!hasImpactAccess(null, token));
assert.ok(!hasImpactAccess("Bearer ", ""));
assert.ok(!hasImpactAccess("Bearer short", "short"));

assert.equal(impactExclusions({ HALO_TEST_ACCOUNTS: "t@x.com" }), null);
const ex = impactExclusions({ HALO_ADMIN_EMAILS: "A@x.com, b@x.com", HALO_OWNER_EMAIL: "o@x.com", HALO_TEST_ACCOUNTS: "t+*@x.com" })!;
for (const e of ["a@x.com", "b@x.com", "o@x.com", "t+*@x.com"]) assert.ok(ex.includes(e));

const raw = { users: 5, activeUsers: 3, sessions: 7, growth: [{ day: "2026-12-29", added: 5, total: 5, email: "leak" }], planets: { express: 7, leak: 1 }, updatedAt: "2026-12-29T00:00:00Z", email: "leak" };
const s = toImpactStats(raw);
assert.equal(s.averageSessions, 2.3);
assert.deepEqual(s.planets, { express: 7, stand: 0, connect: 0, explore: 0 });
assert.ok(!JSON.stringify(s).includes("leak"));
assert.equal(toImpactStats({ ...raw, activeUsers: 0, sessions: 0 }).averageSessions, 0);
console.log("impact tests passed");
