/** Pure rules for the pre-signup eligibility flow. */

export const PERMISSION_LINK_MS = 7 * 24 * 60 * 60 * 1000;
/** Time left on a ticket after its permission link's deadline, to finish signup. */
export const SIGNUP_GRACE_MS = 7 * 24 * 60 * 60 * 1000;

export type TicketRow = {
  id: string;
  status: string;
  age_band: string;
  expires_at: string;
  attached_user_id: string | null;
  parent_email: string | null;
  parent_token_expires_at: string | null;
  approved_at: string | null;
};

export type TicketState =
  | { kind: "none" }
  | { kind: "blocked" }
  | { kind: "expired" }
  | { kind: "used" }
  | { kind: "unavailable" }
  | {
      kind: "active";
      status: string;
      ageBand: string;
      eligible: boolean;
      /** "sent" while a permission link is live, "lapsed" once it has expired. */
      request: "none" | "sent" | "lapsed";
    };

const live = (at: string | null, now: number) => Boolean(at) && Date.parse(at as string) > now;

export function ticketState(row: TicketRow | null, now = Date.now()): TicketState {
  if (!row) return { kind: "expired" };
  if (row.status === "blocked_under_13") return { kind: "blocked" };
  if (row.attached_user_id) return { kind: "used" };
  if (!live(row.expires_at, now)) return { kind: "expired" };
  // An approval only counts with its recorded time and guardian.
  const approved = row.status === "parent_approved" && Boolean(row.approved_at && row.parent_email);
  const eligible = approved || (row.status === "cleared_18_plus" && row.age_band === "18_plus");
  if (!eligible && row.status !== "awaiting_parent") return { kind: "expired" };
  return {
    kind: "active",
    status: row.status,
    ageBand: row.age_band,
    eligible,
    request: eligible || !row.parent_email ? "none" : live(row.parent_token_expires_at, now) ? "sent" : "lapsed",
  };
}

/** A live minor ticket is never replaced by answering the age question again. */
export function keepsTicket(state: TicketState): boolean {
  return state.kind === "blocked" || (state.kind === "active" && state.ageBand === "13_17");
}

/** How long a fresh adult answer counts as part of the same visit. */
export const FRESH_CHECK_MS = 10 * 60 * 1000;

/** Whether signup should say it is continuing an earlier registration. */
export function continuesEarlierCheck(
  state: TicketState,
  createdAt: string | null,
  now = Date.now(),
): "approved" | "adult" | null {
  if (state.kind !== "active" || !state.eligible) return null;
  if (state.status === "parent_approved") return "approved";
  return createdAt && now - Date.parse(createdAt) > FRESH_CHECK_MS ? "adult" : null;
}

const pathOf = (next: string) => next.split(/[?#]/)[0];

/** Where an approved, signed-out teen goes next. */
export function approvedDestination(next: string): string {
  return pathOf(next) === "/login" ? next : "/signup";
}

export function signedOutDestination(next: string, status: string): string {
  if (status === "parent_approved") return approvedDestination(next);
  return next === "/home" || pathOf(next).startsWith("/eligibility") ? "/try" : next;
}

export function signedInDestination(next: string, guest: boolean, adult: boolean): string {
  if (guest) return "/try";
  const path = pathOf(next);
  if (["/signup", "/login", "/try"].includes(path) || path.startsWith("/eligibility")) return "/home";
  if (!adult && path.startsWith("/signup/professional")) return "/home";
  if (!adult && path.startsWith("/professional/")) return "/home";
  return next;
}

export function ticketExpiryAfterRequest(current: string, now = Date.now()): string {
  return new Date(Math.max(Date.parse(current), now + PERMISSION_LINK_MS + SIGNUP_GRACE_MS)).toISOString();
}
