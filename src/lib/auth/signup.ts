import { createClient } from "@/lib/supabase/client";
import { validateUsername } from "@/lib/profiles/username";
import { attachSignupEligibilityTicketAction } from "@/lib/eligibility/actions";
import { assertSignupAllowedAction } from "@/lib/security/signupGate";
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
      message:
        "Email signups are disabled in Supabase. Enable them under Authentication → Providers → Email.",
    };
  }

  if (lower.includes("password")) {
    return {
      ok: false,
      code: "weak_password",
      message: "Use a stronger password (at least 8 characters).",
    };
  }

  if (lower.includes("rate limit") || lower.includes("too many")) {
    return {
      ok: false,
      code: "unknown",
      message: "Too many emails just went out. Wait a minute and try again.",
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

  return {
    ok: false,
    code: "unknown",
    message: message || "Something went wrong. Try again.",
  };
}

async function claimUsernameIfPossible(
  supabase: ReturnType<typeof createClient>,
  normalized: string,
): Promise<SignUpResult | { ok: true; usernameClaimed: boolean }> {
  const { data: claimData } = await supabase.rpc("claim_username", {
    raw_username: normalized,
  });
  const payload = claimData as
    | { ok?: boolean; username?: string; error?: string }
    | null;
  if (payload?.ok || payload?.error === "already_set") {
    return { ok: true, usernameClaimed: Boolean(payload?.ok || payload?.error === "already_set") };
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

/**
 * Create a Halo account with Supabase Auth (email + password + username).
 * If the browser already has an anonymous guest session, convert that user
 * in place so demo sessions stay on the same user_id (and appear in Journey).
 */
export async function signUp(input: SignUpInput): Promise<SignUpResult> {
  const email = input.email.trim().toLowerCase();
  const firstName = input.firstName.trim();
  const password = input.password;
  const usernameResult = validateUsername(input.username);

  if (!firstName) {
    return {
      ok: false,
      code: "unknown",
      message: "Enter your first name.",
    };
  }

  if (!usernameResult.ok) {
    const code =
      usernameResult.error === "reserved"
        ? "username_reserved"
        : usernameResult.error === "empty" ||
            usernameResult.error === "too_short" ||
            usernameResult.error === "too_long" ||
            usernameResult.error === "invalid_chars"
          ? "username_invalid"
          : "username_invalid";
    return {
      ok: false,
      code,
      message: usernameResult.message,
    };
  }

  if (!EMAIL_RE.test(email)) {
    return {
      ok: false,
      code: "invalid_email",
      message: "Enter a valid email.",
    };
  }

  if (password.length < 8) {
    return {
      ok: false,
      code: "weak_password",
      message: "Use at least 8 characters.",
    };
  }

  const signupAllowed = await assertSignupAllowedAction();
  if (!signupAllowed) {
    return {
      ok: false,
      code: "unknown",
      message: "Too many tries. Wait a bit and try again.",
    };
  }

  const supabase = createClient();
  const {
    data: { user: existingBeforeSignup },
  } = await supabase.auth.getUser();
  if (!existingBeforeSignup) {
    const eligibility = await fetch("/api/eligibility/guest-ready", {
      method: "GET",
      credentials: "include",
    });
    if (!eligibility.ok) {
      return {
        ok: false,
        code: "unknown",
        message: "Finish the age check before creating an account.",
      };
    }
  }

  // Re-check availability before creating the auth user.
  const { data: availability } = await supabase.rpc(
    "check_username_availability",
    { raw_username: usernameResult.normalized },
  );
  if (availability === "taken") {
    return {
      ok: false,
      code: "username_taken",
      message: "That Halo name is already taken.",
    };
  }
  if (availability === "reserved") {
    return {
      ok: false,
      code: "username_reserved",
      message: "That Halo name isn’t available.",
    };
  }
  if (availability === "invalid") {
    return {
      ok: false,
      code: "username_invalid",
      message:
        "Use 3 to 20 letters, numbers, or underscores. Don’t start or end with an underscore.",
    };
  }

  const emailRedirectTo =
    typeof window !== "undefined"
      ? `${window.location.origin}/auth/callback?next=/home`
      : undefined;

  const {
    data: { user: existingUser },
  } = await supabase.auth.getUser();

  // Convert anonymous guest → permanent account without losing session rows.
  if (existingUser?.is_anonymous) {
    const { data, error } = await supabase.auth.updateUser(
      {
        email,
        password,
        data: {
          first_name: firstName,
          halo_username: usernameResult.normalized,
        },
      },
      emailRedirectTo ? { emailRedirectTo } : undefined,
    );

    if (error) {
      return mapSignUpError(error.message);
    }

    const converted = data.user;
    // Anonymous until the confirmation email is opened (when confirmations are on).
    const needsEmailConfirmation = Boolean(converted?.is_anonymous);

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
      // Session still exists while awaiting email confirm — claim now when possible.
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

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        first_name: firstName,
        halo_username: usernameResult.normalized,
      },
      emailRedirectTo,
    },
  });

  if (error) {
    return mapSignUpError(error.message);
  }

  let usernameClaimed = false;
  if (data.session) {
    const attached = await attachSignupEligibilityTicketAction();
    if (!attached.ok || !attached.practiceEligible) {
      return {
        ok: false,
        code: "unknown",
        message: "Finish the age check before creating an account.",
      };
    }
    const claim = await claimUsernameIfPossible(
      supabase,
      usernameResult.normalized,
    );
    if (!claim.ok) return claim;
    usernameClaimed = claim.usernameClaimed;
  }

  return {
    ok: true,
    needsEmailConfirmation: !data.session,
    usernameClaimed,
  };
}
