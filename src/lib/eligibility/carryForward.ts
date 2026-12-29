import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { readEligibilityCookie } from "@/lib/eligibility/server";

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
