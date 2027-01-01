"use server";

import { type EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/auth/paths";
import { carryForwardSignupEligibility } from "@/lib/eligibility/carryForward";
import { createClient } from "@/lib/supabase/server";

const SIGNUP_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "email",
  "invite",
  "magiclink",
  "email_change",
]);

function isConfirmedUser(user: {
  is_anonymous?: boolean;
  email_confirmed_at?: string | null;
  confirmed_at?: string | null;
} | null) {
  if (!user || user.is_anonymous) return false;
  return Boolean(user.email_confirmed_at || user.confirmed_at);
}

/**
 * Verify a signup confirmation token after the confirm page loads.
 * GET prefetch of the email link cannot burn the one-time token.
 */
export async function confirmSignupAction(formData: FormData): Promise<void> {
  const token_hash = String(formData.get("token_hash") || "").trim();
  const type = String(formData.get("type") || "signup") as EmailOtpType;
  const next = safeNextPath(String(formData.get("next") || ""), "/home");

  const supabase = await createClient();

  if (token_hash && SIGNUP_OTP_TYPES.has(type)) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash });
    if (!error) {
      await carryForwardSignupEligibility();
      redirect(`/auth/confirmed?next=${encodeURIComponent(next)}`);
    }
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (isConfirmedUser(user)) {
    await carryForwardSignupEligibility();
    redirect(`/auth/confirmed?next=${encodeURIComponent(next)}`);
  }

  redirect("/auth/confirmed?status=login");
}
