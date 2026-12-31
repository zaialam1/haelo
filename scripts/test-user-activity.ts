/** Run: npx tsx scripts/test-user-activity.ts */
import assert from "node:assert/strict";
import {
  filterUserActivity,
  isCompletedSessionStatus,
  sortUserActivity,
  summarizeUserActivity,
  tallyCompletedSessions,
  type UserActivityRow,
} from "../src/lib/admin/userActivity";

assert.equal(isCompletedSessionStatus("completed"), true);
assert.equal(isCompletedSessionStatus("in_progress"), false);
assert.equal(isCompletedSessionStatus(null), false);

const tallies = tallyCompletedSessions([
  { userId: "a", completedAt: "2026-12-01T00:00:00.000Z" },
  { userId: "a", completedAt: "2026-12-03T00:00:00.000Z" },
  { userId: "b", completedAt: "2026-12-02T00:00:00.000Z" },
]);
assert.equal(tallies.get("a")?.count, 2);
assert.equal(tallies.get("a")?.lastCompletedAt, "2026-12-03T00:00:00.000Z");
assert.equal(tallies.get("b")?.count, 1);
assert.equal(tallies.has("c"), false);

const rows: UserActivityRow[] = [
  {
    userId: "1",
    username: "mira",
    email: "mira@example.com",
    createdAt: "2026-12-01T00:00:00.000Z",
    emailConfirmed: true,
    completedSessions: 0,
    lastCompletedAt: null,
  },
  {
    userId: "2",
    username: "leo",
    email: "leo@example.com",
    createdAt: "2026-12-02T00:00:00.000Z",
    emailConfirmed: true,
    completedSessions: 1,
    lastCompletedAt: "2026-12-04T00:00:00.000Z",
  },
  {
    userId: "3",
    username: "sam",
    email: "sam@example.com",
    createdAt: "2026-12-03T00:00:00.000Z",
    emailConfirmed: false,
    completedSessions: 2,
    lastCompletedAt: "2026-12-05T00:00:00.000Z",
  },
];

assert.deepEqual(summarizeUserActivity(rows), {
  all: 3,
  none: 1,
  one: 1,
  twoPlus: 1,
  unconfirmed: 1,
});
assert.equal(filterUserActivity(rows, "none", "").length, 1);
assert.equal(filterUserActivity(rows, "one", "")[0]?.username, "leo");
assert.equal(filterUserActivity(rows, "two_plus", "")[0]?.username, "sam");
assert.equal(filterUserActivity(rows, "unconfirmed", "")[0]?.username, "sam");
assert.equal(filterUserActivity(rows, "all", "MIRA")[0]?.email, "mira@example.com");
assert.equal(filterUserActivity(rows, "all", "leo@").length, 1);
assert.deepEqual(
  sortUserActivity(rows, "completedSessions", "desc").map((row) => row.username),
  ["sam", "leo", "mira"],
);
assert.deepEqual(
  sortUserActivity(rows, "username", "asc").map((row) => row.username),
  ["leo", "mira", "sam"],
);

console.log("user activity tests passed");
