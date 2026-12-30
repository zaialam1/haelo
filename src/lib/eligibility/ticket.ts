import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { ticketState, type TicketRow, type TicketState } from "./flow";
import { readEligibilityCookie } from "./server";

/** Same digest as public.hash_eligibility_token. */
export function digestTicketToken(token: string): string {
  return createHash("sha256").update(token.trim(), "utf8").digest("hex");
}

/**
 * Current state of this browser's ticket. The cookie only identifies the
 * ticket. Status, expiry, and reuse always come from the database.
 */
export async function readTicketState(): Promise<TicketState> {
  const cookie = await readEligibilityCookie();
  if (!cookie?.token) return { kind: "none" };
  if (cookie.status === "blocked_under_13") return { kind: "blocked" };
  try {
    const { data, error } = await createAdminClient()
      .from("eligibility_tickets")
      .select("id, status, age_band, expires_at, attached_user_id, parent_email, parent_token_expires_at, approved_at")
      .eq("token_hash", digestTicketToken(cookie.token))
      .maybeSingle();
    if (error) return { kind: "unavailable" };
    return ticketState(data as TicketRow | null);
  } catch {
    return { kind: "unavailable" };
  }
}

/** Birth month and year recorded on this browser's ticket. */
export async function readTicketBirth(): Promise<{ month: number; year: number } | null> {
  const cookie = await readEligibilityCookie();
  if (!cookie?.token) return null;
  try {
    const { data } = await createAdminClient()
      .from("eligibility_tickets")
      .select("birth_month, birth_year")
      .eq("token_hash", digestTicketToken(cookie.token))
      .maybeSingle();
    return data?.birth_month && data.birth_year
      ? { month: Number(data.birth_month), year: Number(data.birth_year) }
      : null;
  } catch {
    return null;
  }
}

export async function ticketAllowsPractice(): Promise<boolean> {
  const state = await readTicketState();
  return state.kind === "active" && state.eligible;
}

/** When this browser's ticket was created. Only used for display. */
export async function readTicketCreatedAt(): Promise<string | null> {
  const cookie = await readEligibilityCookie();
  if (!cookie?.token) return null;
  try {
    const { data } = await createAdminClient()
      .from("eligibility_tickets")
      .select("created_at")
      .eq("token_hash", digestTicketToken(cookie.token))
      .maybeSingle();
    return data?.created_at ? String(data.created_at) : null;
  } catch {
    return null;
  }
}

/** Where the account made with this browser's ticket stands. Only used for display. */
export async function ticketAccountStage(): Promise<"pending" | "confirmed" | "guest"> {
  const cookie = await readEligibilityCookie();
  if (!cookie?.token) return "pending";
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("eligibility_tickets")
      .select("attached_user_id")
      .eq("token_hash", digestTicketToken(cookie.token))
      .maybeSingle();
    if (!data?.attached_user_id) return "pending";
    const { data: found } = await admin.auth.admin.getUserById(String(data.attached_user_id));
    const account = found?.user;
    if (!account) return "pending";
    // A guest who started signing up has a pending email.
    if (account.is_anonymous) return account.new_email || account.email ? "pending" : "guest";
    return account.email_confirmed_at || account.confirmed_at ? "confirmed" : "pending";
  } catch {
    return "pending";
  }
}
