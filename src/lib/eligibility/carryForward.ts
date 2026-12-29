import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isPracticeEligibleStatus } from "@/lib/eligibility/age";
import { readEligibilityCookie } from "@/lib/eligibility/server";

type TicketRow = {
  status: string;
  expires_at: string;
  attached_user_id: string | null;
};

async function loadSignupTicket(): Promise<TicketRow | null> {
  const ticket = await readEligibilityCookie();
  if (!ticket?.token) return null;

  const admin = createAdminClient();
  const { data: digest, error: hashError } = await admin.rpc(
    "hash_eligibility_token",
    { token: ticket.token },
  );
  if (hashError || typeof digest !== "string" || !digest) return null;

  const { data } = await admin
    .from("eligibility_tickets")
    .select("status, expires_at, attached_user_id")
    .eq("token_hash", digest)
    .maybeSingle();

  return (data as TicketRow | null) ?? null;
}

/** Recheck the signup ticket in the database. Cookie status alone is not enough. */
export async function signupTicketIsEligible(): Promise<boolean> {
  const row = await loadSignupTicket();
  if (!row) return false;
  if (!row.expires_at || Date.parse(row.expires_at) <= Date.now()) return false;
  if (row.attached_user_id) return false;
  return isPracticeEligibleStatus(row.status);
}

export async function bindSignupEligibilityTicket(
  userId: string,
): Promise<boolean> {
  const ticket = await readEligibilityCookie();
  if (!ticket?.token || !userId) return false;

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("bind_signup_eligibility_ticket", {
    p_user_id: userId,
    p_token: ticket.token,
  });
  if (error) return false;
  const payload = data as { ok?: boolean } | null;
  return Boolean(payload?.ok);
}

function isConfirmedUser(user: {
  is_anonymous?: boolean;
  email_confirmed_at?: string | null;
  confirmed_at?: string | null;
} | null) {
  if (!user || user.is_anonymous) return false;
  return Boolean(user.email_confirmed_at || user.confirmed_at);
}

/**
 * Apply the original signup ticket after the email is confirmed.
 * Expired, reused, or missing tickets leave the account unverified.
 */
export async function carryForwardSignupEligibility(): Promise<boolean> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!isConfirmedUser(user)) return false;

  const bound = await supabase.rpc("apply_bound_signup_eligibility");
  const boundPayload = bound.data as
    | { ok?: boolean; practice_eligible?: boolean }
    | null;
  if (boundPayload?.ok && boundPayload.practice_eligible) {
    return true;
  }

  const ticket = await readEligibilityCookie();
  if (!ticket?.token) return false;

  const attached = await supabase.rpc("attach_eligibility_ticket", {
    p_token: ticket.token,
  });
  const attachedPayload = attached.data as
    | { ok?: boolean; practice_eligible?: boolean }
    | null;
  return Boolean(attachedPayload?.ok && attachedPayload.practice_eligible);
}
