"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { requireHaloOwner } from "./auth";
import {
  isCompletedSessionStatus,
  summarizeUserActivity,
  tallyCompletedSessions,
  type UserActivityRow,
  type UserActivitySummary,
} from "./userActivity";

const PAGE_SIZE = 1000;

export type UserActivityResult =
  | {
      ok: true;
      rows: UserActivityRow[];
      summary: UserActivitySummary;
      updatedAt: string;
    }
  | { ok: false; message: string; rows: []; summary: UserActivitySummary };

const EMPTY_SUMMARY: UserActivitySummary = {
  all: 0,
  none: 0,
  one: 0,
  twoPlus: 0,
  unconfirmed: 0,
};

async function fetchAllRows<T>(
  load: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await load(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(error.message);
    const chunk = data ?? [];
    rows.push(...chunk);
    if (chunk.length < PAGE_SIZE) break;
  }
  return rows;
}

async function listRegisteredUsers() {
  const admin = createAdminClient();
  const users: Array<{
    id: string;
    email: string | null;
    createdAt: string;
    emailConfirmed: boolean;
  }> = [];

  for (let page = 1; ; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: PAGE_SIZE,
    });
    if (error) throw new Error(error.message);
    const chunk = data.users ?? [];
    for (const user of chunk) {
      if (user.is_anonymous || user.deleted_at) continue;
      users.push({
        id: user.id,
        email: user.email?.trim() || null,
        createdAt: user.created_at,
        emailConfirmed: Boolean(user.email_confirmed_at || user.confirmed_at),
      });
    }
    if (chunk.length < PAGE_SIZE) break;
  }

  return users;
}

export async function listUserActivityAction(): Promise<UserActivityResult> {
  const gate = await requireHaloOwner();
  if (!gate.ok) {
    return { ok: false, message: gate.message, rows: [], summary: EMPTY_SUMMARY };
  }

  try {
    const admin = createAdminClient();
    const [users, profiles, sessions] = await Promise.all([
      listRegisteredUsers(),
      fetchAllRows<{ id: string; username: string | null }>((from, to) =>
        admin.from("profiles").select("id, username").range(from, to),
      ),
      // All completed sessions, including ones finished before this page existed.
      fetchAllRows<{
        id: string;
        user_id: string;
        status: string | null;
        completed_at: string | null;
      }>((from, to) =>
        admin
          .from("sessions")
          .select("id, user_id, status, completed_at")
          .eq("status", "completed")
          .range(from, to),
      ),
    ]);

    const usernameOf = new Map(profiles.map((profile) => [profile.id, profile.username]));
    const completed = sessions.filter((session) => isCompletedSessionStatus(session.status));
    const tallies = tallyCompletedSessions(
      completed.map((session) => ({
        userId: session.user_id,
        completedAt: session.completed_at,
      })),
    );

    const rows: UserActivityRow[] = users.map((user) => {
      const tally = tallies.get(user.id);
      return {
        userId: user.id,
        username: usernameOf.get(user.id) ?? null,
        email: user.email,
        createdAt: user.createdAt,
        emailConfirmed: user.emailConfirmed,
        completedSessions: tally?.count ?? 0,
        lastCompletedAt: tally?.lastCompletedAt ?? null,
      };
    });

    return {
      ok: true,
      rows,
      summary: summarizeUserActivity(rows),
      updatedAt: new Date().toISOString(),
    };
  } catch {
    return {
      ok: false,
      message: "Could not load user activity.",
      rows: [],
      summary: EMPTY_SUMMARY,
    };
  }
}
