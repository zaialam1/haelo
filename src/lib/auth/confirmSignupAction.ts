"use server";

import { type EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/auth/paths";
import { carryForwardSignupEligibility } from "@/lib/eligibility/carryForward";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { findAuthUserById } from "./findAuthUser";
import { clearPendingSignup, rememberPendingSignup } from "./pendingSignup";
import {
  readSignupConfirmState,
  signupConfirmExpired,
  signupConfirmTokenMatches,
  withoutSignupConfirmState,
} from "./signupConfirmToken";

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

async function finishConfirmedSession(next: string) {
  await carryForwardSignupEligibility();
  await clearPendingSignup();
  redirect(`/auth/confirmed?next=${encodeURIComponent(next)}`);
}

async function createSessionForEmail(email: string) {
  const admin = createAdminClient();
  const generated = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
  });
  const hashedToken = generated.data.properties?.hashed_token;
  if (generated.error || !hashedToken) {
    return false;
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({
    type: "magiclink",
    token_hash: hashedToken,
  });
  return !error;
}

async function confirmCustomToken(input: {
  userId: string;
  token: string;
  next: string;
}) {
  const user = await findAuthUserById(input.userId);
  if (!user) {
    redirect("/auth/confirmed?status=login");
  }
  if (user.confirmed) {
    await finishConfirmedSession(input.next);
  }

  const state = readSignupConfirmState(user.metadata);
  const matches = signupConfirmTokenMatches(input.token, state.hash);
  const expired = signupConfirmExpired(state.expiresAt);
  if (!matches || expired) {
    if (user.email) {
      await rememberPendingSignup({
        userId: user.id,
        email: user.email,
        professional: user.professional,
      });
    }
    redirect(
      user.professional
        ? "/login/professional?expired=1"
        : "/login?expired=1",
    );
  }

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(user.id, {
    email_confirm: true,
    user_metadata: withoutSignupConfirmState(user.metadata),
  });
  if (error || !user.email) {
    redirect("/auth/confirmed?status=login");
  }

  const signedIn = await createSessionForEmail(user.email);
  if (!signedIn) {
    redirect("/auth/confirmed?status=login");
  }
  await finishConfirmedSession(input.next);
}

/**
 * Verify a signup confirmation token after the confirm page loads.
 * GET prefetch of the email link cannot burn the one-time token.
 */
export async function confirmSignupAction(formData: FormData): Promise<void> {
  const token_hash = String(formData.get("token_hash") || "").trim();
  const type = String(formData.get("type") || "signup") as EmailOtpType;
  const userId = String(formData.get("uid") || "").trim();
  const token = String(formData.get("token") || "").trim();
  const next = safeNextPath(String(formData.get("next") || ""), "/home");

  if (userId && token) {
    await confirmCustomToken({ userId, token, next });
  }

  const supabase = await createClient();

  if (token_hash && SIGNUP_OTP_TYPES.has(type)) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash });
    if (!error) {
      await finishConfirmedSession(next);
    }
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (isConfirmedUser(user)) {
    await finishConfirmedSession(next);
  }

  redirect("/auth/confirmed?status=login");
}
