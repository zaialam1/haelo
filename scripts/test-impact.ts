/** Run: npx tsx scripts/test-impact.ts */
import assert from "node:assert/strict";
import { hasImpactAccess, isCountableVisit, impactExclusions, toImpactStats, visitBaseline } from "../src/lib/impact/stats";

const token = "a".repeat(40);
assert.ok(hasImpactAccess(`Bearer ${token}`, token));
assert.ok(!hasImpactAccess(`Bearer ${"b".repeat(40)}`, token));
assert.ok(!hasImpactAccess(token, token));
assert.ok(!hasImpactAccess(null, token));
assert.ok(!hasImpactAccess("Bearer ", ""));
assert.ok(!hasImpactAccess("Bearer short", "short"));

const ex = impactExclusions({ HALO_ADMIN_EMAILS: "A@x.com", HALO_OWNER_EMAIL: "o@x.com", HALO_TEST_ACCOUNTS: "T+*@x.com" });
assert.ok(ex.includes("t+*@x.com"));
assert.ok(!ex.includes("a@x.com") && !ex.includes("o@x.com"));

const raw = { visits: 9, users: 5, activeUsers: 3, sessions: 7, guestSessions: 4, growth: [{ day: "2026-12-29", added: 5, total: 5, email: "leak" }], planets: { express: 7, leak: 1 }, updatedAt: "2026-12-29T00:00:00Z", email: "leak" };
const s = toImpactStats(raw, 139);
assert.equal(s.visits, 148);
assert.deepEqual(s.growth, [5]);
assert.equal(visitBaseline("139"), 139);
assert.equal(visitBaseline("-5"), 0);
assert.equal(s.averageSessions, 2.3);
assert.equal(s.guestSessions, 4);
assert.equal(s.totalSessions, 11);
assert.equal(toImpactStats({ ...raw, guestSessions: undefined }).guestSessions, 0);
assert.deepEqual(s.planets, { express: 7, stand: 0, connect: 0, explore: 0 });
assert.ok(!JSON.stringify(s).includes("leak"));
assert.equal(toImpactStats({ ...raw, activeUsers: 0, sessions: 0 }).averageSessions, 0);
const visit = (h: Record<string, string>) => isCountableVisit(new Headers(h));
assert.ok(visit({ "user-agent": "Mozilla/5.0 Safari", "sec-fetch-site": "same-origin" }));
assert.ok(visit({ "user-agent": "Mozilla/5.0", origin: "https://a.com", host: "a.com" }));
assert.ok(!visit({ "user-agent": "Mozilla/5.0", "sec-fetch-site": "cross-site" }));
assert.ok(!visit({ "user-agent": "Googlebot", "sec-fetch-site": "same-origin" }));
assert.ok(!visit({ "user-agent": "Mozilla/5.0" }));
console.log("impact tests passed");
