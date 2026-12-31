/**
 * Owner-only user activity. Counts completed sessions the same way the
 * impact dashboard does: one row per completed session, unfinished sessions
 * left out, retakes stored as attempts on that same session.
 * Historical completed sessions are included. There is no start-date cutoff.
 */

export type UserActivityFilter =
  | "all"
  | "none"
  | "one"
  | "two_plus"
  | "unconfirmed";

export type UserActivitySortKey =
  | "username"
  | "email"
  | "createdAt"
  | "completedSessions"
  | "lastCompletedAt";

export type UserActivitySortDir = "asc" | "desc";

export type UserActivityRow = {
  userId: string;
  username: string | null;
  email: string | null;
  createdAt: string;
  emailConfirmed: boolean;
  completedSessions: number;
  lastCompletedAt: string | null;
};

export type UserActivitySummary = {
  all: number;
  none: number;
  one: number;
  twoPlus: number;
  unconfirmed: number;
};

export type CompletedSessionRef = {
  userId: string;
  completedAt: string | null;
};

/** Impact dashboard counts a session only when status is completed. */
export function isCompletedSessionStatus(status: string | null | undefined): boolean {
  return status === "completed";
}

export function summarizeUserActivity(rows: UserActivityRow[]): UserActivitySummary {
  return {
    all: rows.length,
    none: rows.filter((row) => row.completedSessions === 0).length,
    one: rows.filter((row) => row.completedSessions === 1).length,
    twoPlus: rows.filter((row) => row.completedSessions >= 2).length,
    unconfirmed: rows.filter((row) => !row.emailConfirmed).length,
  };
}

export function filterUserActivity(
  rows: UserActivityRow[],
  filter: UserActivityFilter,
  query: string,
): UserActivityRow[] {
  const needle = query.trim().toLowerCase();
  return rows.filter((row) => {
    if (filter === "none" && row.completedSessions !== 0) return false;
    if (filter === "one" && row.completedSessions !== 1) return false;
    if (filter === "two_plus" && row.completedSessions < 2) return false;
    if (filter === "unconfirmed" && row.emailConfirmed) return false;
    if (!needle) return true;
    const username = row.username?.toLowerCase() ?? "";
    const email = row.email?.toLowerCase() ?? "";
    return username.includes(needle) || email.includes(needle);
  });
}

function compareText(a: string | null, b: string | null): number {
  return (a ?? "").localeCompare(b ?? "", "en", { sensitivity: "base" });
}

function compareDate(a: string | null, b: string | null): number {
  const left = a ? Date.parse(a) : Number.NEGATIVE_INFINITY;
  const right = b ? Date.parse(b) : Number.NEGATIVE_INFINITY;
  return left - right;
}

export function sortUserActivity(
  rows: UserActivityRow[],
  key: UserActivitySortKey,
  dir: UserActivitySortDir,
): UserActivityRow[] {
  const sign = dir === "asc" ? 1 : -1;
  return [...rows].sort((left, right) => {
    let result = 0;
    if (key === "username") result = compareText(left.username, right.username);
    else if (key === "email") result = compareText(left.email, right.email);
    else if (key === "createdAt") result = compareDate(left.createdAt, right.createdAt);
    else if (key === "completedSessions") {
      result = left.completedSessions - right.completedSessions;
    } else result = compareDate(left.lastCompletedAt, right.lastCompletedAt);
    if (result === 0) result = compareText(left.email, right.email);
    return result * sign;
  });
}

export function tallyCompletedSessions(
  sessions: CompletedSessionRef[],
): Map<string, { count: number; lastCompletedAt: string | null }> {
  const tallies = new Map<string, { count: number; lastCompletedAt: string | null }>();
  for (const session of sessions) {
    const current = tallies.get(session.userId) ?? { count: 0, lastCompletedAt: null };
    current.count += 1;
    if (
      session.completedAt &&
      (!current.lastCompletedAt || session.completedAt > current.lastCompletedAt)
    ) {
      current.lastCompletedAt = session.completedAt;
    }
    tallies.set(session.userId, current);
  }
  return tallies;
}

export function formatActivityDate(iso: string | null): string {
  if (!iso) return "None yet";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "None yet";
  return date.toLocaleDateString("en-US", {
    timeZone: "America/Los_Angeles",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
