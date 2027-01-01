"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { validateUsername } from "@/lib/profiles/username";
import { attachSignupEligibilityTicketAction } from "@/lib/eligibility/actions";
import {
  bindSignupEligibilityTicket,
} from "@/lib/eligibility/carryForward";
import { ticketAllowsPractice } from "@/lib/eligibility/ticket";
import { assertAuthAttemptAllowed } from "@/lib/auth/authGate";
import { RATE_LIMIT_MESSAGE } from "@/lib/security/rateLimit";
import { findAuthUserByEmail } from "./findAuthUser";
import { rememberPendingSignup } from "./pendingSignup";
import { sendSignupConfirmEmail } from "./signupConfirmEmail";
import { cleanDisplayName } from "./displayName";
import type { SignUpInput, SignUpResult } from "./types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function mapSignUpError(message: string): SignUpResult {
  const lower = message.toLowerCase();

  if (lower.includes("already") || lower.includes("registered")) {
    return {
      ok: false,
      code: "email_taken",
      message: "There’s already an account with this email.",
    };
  }

  if (lower.includes("signups are disabled") || lower.includes("signup is disabled")) {
    return {
      ok: false,
      code: "unknown",
      message: "Account creation isn’t available right now. Try again later.",
    };
  }

  if (lower.includes("signup rate limit") || lower.includes("rate limit") || lower.includes("too many")) {
    return {
      ok: false,
      code: "unknown",
      message: RATE_LIMIT_MESSAGE,
    };
  }

  if (lower.includes("password")) {
    return {
      ok: false,
      code: "weak_password",
      message: "Use a stronger password (at least 8 characters).",
    };
  }

  if (
    lower.includes("confirmation email") ||
    lower.includes("error sending") ||
    lower.includes("unexpected_failure") ||
    message.trim() === "{}"
  ) {
    return {
      ok: false,
      code: "unknown",
      message: "Could not send the confirmation email. Try again in a minute.",
    };
  }

  if (
    lower.includes("invalid email") ||
    (lower.includes("email address") && lower.includes("invalid"))
  ) {
    return {
      ok: false,
      code: "invalid_email",
      message: "Enter a valid email.",
    };
  }

  if (lower.includes("captcha")) {
    return {
      ok: false,
      code: "unknown",
      message: "Complete the check, then try again.",
    };
  }

  return {
    ok: false,
    code: "unknown",
    message: message || "Something went wrong. Try again.",
  };
}

async function usernameAvailability(
  normalized: string,
): Promise<SignUpResult | { ok: true }> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("check_username_availability", {
    raw_username: normalized,
  });
  if (error) {
    return {
      ok: false,
      code: "unknown",
      message: "Couldn’t check that Halo name. Try again.",
    };
  }
  if (data === "taken") {
    return {
      ok: false,
      code: "username_taken",
      message: "That Halo name is already taken.",
    };
  }
  if (data === "reserved") {
    return {
      ok: false,
      code: "username_reserved",
      message: "That Halo name isn’t available.",
    };
  }
  if (data === "invalid") {
    return {
      ok: false,
      code: "username_invalid",
      message:
        "Use 3 to 20 letters, numbers, or underscores. Don’t start or end with an underscore.",
    };
  }
  return { ok: true };
}

async function claimUsernameIfPossible(
  supabase: Awaited<ReturnType<typeof createClient>>,
  normalized: string,
): Promise<SignUpResult | { ok: true; usernameClaimed: boolean }> {
  const { data: claimData } = await supabase.rpc("claim_username", {
    raw_username: normalized,
  });
  const payload = claimData as
    | { ok?: boolean; username?: string; error?: string }
    | null;
  if (payload?.ok || payload?.error === "already_set") {
    return {
      ok: true,
      usernameClaimed: Boolean(payload?.ok || payload?.error === "already_set"),
    };
  }
  if (payload?.error === "taken") {
    return {
      ok: false,
      code: "username_taken",
      message: "That Halo name is already taken.",
    };
  }
  return { ok: true, usernameClaimed: false };
}

function siteOrigin(): string | undefined {
  const site = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (site) return site.replace(/\/$/, "");
  return undefined;
}

async function unconfirmedSignupResult(
  email: string,
): Promise<SignUpResult | null> {
  const existing = await findAuthUserByEmail(email);
  if (!existing || existing.confirmed) return null;
  await rememberPendingSignup({
    userId: existing.id,
    email,
    professional: existing.professional,
  });
  return {
    ok: false,
    code: "email_unconfirmed",
    message: "Verify your email first.",
  };
}

async function requireSignupEligibility(): Promise<SignUpResult | { ok: true }> {
  if (!(await ticketAllowsPractice())) {
    return {
      ok: false,
      code: "unknown",
      message: "Finish the age check before creating an account.",
    };
  }
  return { ok: true };
}

function isFreshSignupUser(user: {
  id?: string;
  identities?: { id?: string }[] | null;
} | null) {
  if (!user?.id) return false;
  if (Array.isArray(user.identities) && user.identities.length === 0) return false;
  return true;
}

export async function signUpAction(input: SignUpInput): Promise<SignUpResult> {
  const email = input.email.trim().toLowerCase();
  const firstName = cleanDisplayName(input.firstName);
  const nameMetadata = firstName ? { first_name: firstName } : {};
  const password = input.password;
  const usernameResult = validateUsername(input.username);

  if (!usernameResult.ok) {
    const code =
      usernameResult.error === "reserved" ? "username_reserved" : "username_invalid";
    return { ok: false, code, message: usernameResult.message };
  }
  if (!EMAIL_RE.test(email)) {
    return { ok: false, code: "invalid_email", message: "Enter a valid email." };
  }
  if (password.length < 8) {
    return {
      ok: false,
      code: "weak_password",
      message: "Use at least 8 characters.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user: existingUser },
  } = await supabase.auth.getUser();

  const gate = await assertAuthAttemptAllowed({
    bucket: "signup",
    subject: email,
    limit: 8,
    windowSeconds: 60 * 60,
    captchaToken: input.captchaToken,
    // Signup no longer goes through Supabase Auth, so Halo must consume the token.
    captchaCheck: "verify",
  });
  if (!gate.ok) {
    return { ok: false, code: "unknown", message: gate.message };
  }

  if (!existingUser) {
    const eligibility = await requireSignupEligibility();
    if (!eligibility.ok) return eligibility;
  }

  const availability = await usernameAvailability(usernameResult.normalized);
  if (!availability.ok) return availability;

  const origin = siteOrigin();

  if (existingUser?.is_anonymous) {
    // Admin update avoids Supabase's PKCE confirmation mailer.
    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.updateUserById(
      existingUser.id,
      {
        email,
        password,
        email_confirm: false,
        user_metadata: {
          ...existingUser.user_metadata,
          ...nameMetadata,
          halo_username: usernameResult.normalized,
        },
      },
    );

    if (error) {
      const pending = await unconfirmedSignupResult(email);
      if (pending) return pending;
      return mapSignUpError(error.message);
    }

    const converted = data.user;
    const needsEmailConfirmation = !(
      converted?.email_confirmed_at || converted?.confirmed_at
    );

    if (needsEmailConfirmation && converted?.id) {
      const sent = await sendSignupConfirmEmail({
        email,
        userId: converted.id,
        password,
        origin,
        type: "magiclink",
      });
      if (!sent.ok) {
        return { ok: false, code: "unknown", message: sent.message };
      }
      await rememberPendingSignup({
        userId: converted.id,
        email,
        professional: false,
      });
    }

    await attachSignupEligibilityTicketAction();

    let usernameClaimed = false;
    if (converted && !needsEmailConfirmation) {
      const claim = await claimUsernameIfPossible(
        supabase,
        usernameResult.normalized,
      );
      if (!claim.ok) return claim;
      usernameClaimed = claim.usernameClaimed;
    } else if (converted) {
      const claim = await claimUsernameIfPossible(
        supabase,
        usernameResult.normalized,
      );
      if (claim.ok) usernameClaimed = claim.usernameClaimed;
    }

    return {
      ok: true,
      needsEmailConfirmation,
      usernameClaimed,
      convertedFromGuest: true,
    };
  }

  // Create the account without Supabase's PKCE confirmation mailer.
  // Halo sends a token-hash link so verification works on another device.
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: false,
    user_metadata: {
      ...nameMetadata,
      halo_username: usernameResult.normalized,
    },
  });

  if (error) {
    const pending = await unconfirmedSignupResult(email);
    if (pending) return pending;
    return mapSignUpError(error.message);
  }
  if (!data.user || !isFreshSignupUser(data.user)) {
    const pending = await unconfirmedSignupResult(email);
    if (pending) return pending;
    return {
      ok: false,
      code: "email_taken",
      message: "There’s already an account with this email.",
    };
  }

  await bindSignupEligibilityTicket(data.user.id);

  const sent = await sendSignupConfirmEmail({
    email,
    userId: data.user.id,
    password,
    origin,
    type: "signup",
  });
  if (!sent.ok) {
    return { ok: false, code: "unknown", message: sent.message };
  }

  await rememberPendingSignup({
    userId: data.user.id,
    email,
    professional: false,
  });

  return {
    ok: true,
    needsEmailConfirmation: true,
    usernameClaimed: false,
  };
}

export type ProfessionalSignUpInput = {
  email: string;
  password: string;
  displayName: string;
  professionalType: string;
  organizationName?: string;
  username: string;
  captchaToken?: string;
};

export type ProfessionalSignUpResult =
  | { ok: true; needsEmailConfirmation: boolean }
  | { ok: false; code?: string; message: string };

export async function professionalSignUpAction(
  input: ProfessionalSignUpInput,
): Promise<ProfessionalSignUpResult> {
  const email = input.email.trim().toLowerCase();
  const displayName = input.displayName.trim();
  const password = input.password;
  const usernameResult = validateUsername(input.username);

  if (!displayName) {
    return { ok: false, message: "Enter your name." };
  }
  if (!usernameResult.ok) {
    return { ok: false, message: usernameResult.message };
  }
  if (!EMAIL_RE.test(email)) {
    return { ok: false, message: "Enter a valid email." };
  }
  if (password.length < 8) {
    return { ok: false, message: "Use at least 8 characters." };
  }

  const gate = await assertAuthAttemptAllowed({
    bucket: "signup",
    subject: email,
    limit: 8,
    windowSeconds: 60 * 60,
    captchaToken: input.captchaToken,
    captchaCheck: "verify",
  });
  if (!gate.ok) {
    return { ok: false, message: gate.message };
  }

  const eligibility = await requireSignupEligibility();
  if (!eligibility.ok) {
    return { ok: false, message: eligibility.message };
  }

  const availability = await usernameAvailability(usernameResult.normalized);
  if (!availability.ok) {
    return { ok: false, message: availability.message };
  }

  const origin = siteOrigin();
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: false,
    user_metadata: {
      first_name: displayName.split(/\s+/)[0] ?? displayName,
      halo_username: usernameResult.normalized,
      professional_signup: true,
      professional_display_name: displayName,
      professional_type: input.professionalType,
      professional_organization: input.organizationName?.trim() || null,
    },
  });

  if (error) {
    const pending = await unconfirmedSignupResult(email);
    if (pending && !pending.ok) {
      return { ok: false, code: pending.code, message: pending.message };
    }
    const mapped = mapSignUpError(error.message);
    if (!mapped.ok) {
      return { ok: false, code: mapped.code, message: mapped.message };
    }
  }

  if (!data.user || !isFreshSignupUser(data.user)) {
    const pending = await unconfirmedSignupResult(email);
    if (pending && !pending.ok) {
      return { ok: false, code: pending.code, message: pending.message };
    }
    return {
      ok: false,
      code: "email_taken",
      message: "There’s already an account with this email.",
    };
  }

  await bindSignupEligibilityTicket(data.user.id);
  const sent = await sendSignupConfirmEmail({
    email,
    userId: data.user.id,
    password,
    origin,
    type: "signup",
  });
  if (!sent.ok) {
    return { ok: false, message: sent.message };
  }

  await rememberPendingSignup({
    userId: data.user.id,
    email,
    professional: true,
  });

  return { ok: true, needsEmailConfirmation: true };
}
