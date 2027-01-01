"use server";

import { createClient } from "@/lib/supabase/server";
import { assertAuthAttemptAllowed } from "@/lib/auth/authGate";
import { findAuthUserByEmail } from "./findAuthUser";
import { rememberPendingSignup } from "./pendingSignup";
import type { SignInInput, SignInResult } from "./types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function signInAction(input: SignInInput): Promise<SignInResult> {
  const email = input.email.trim().toLowerCase();
  const password = input.password;

  if (!EMAIL_RE.test(email)) {
    return {
      ok: false,
      code: "invalid_email",
      message: "Enter a valid email.",
    };
  }

  if (!password) {
    return {
      ok: false,
      code: "invalid_credentials",
      message: "Enter your password.",
    };
  }

  const gate = await assertAuthAttemptAllowed({
    bucket: "login",
    subject: email,
    limit: 20,
    windowSeconds: 15 * 60,
    captchaToken: input.captchaToken,
  });
  if (!gate.ok) {
    return { ok: false, code: "unknown", message: gate.message };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
    options: {
      captchaToken: input.captchaToken?.trim() || undefined,
    },
  });

  if (error) {
    const lower = error.message.toLowerCase();
    if (lower.includes("captcha")) {
      return {
        ok: false,
        code: "unknown",
        message: "Complete the check, then try again.",
      };
    }
    if (lower.includes("confirm")) {
      const pending = await findAuthUserByEmail(email);
      if (pending && !pending.confirmed) {
        await rememberPendingSignup({
          userId: pending.id,
          email,
          professional: pending.professional,
        });
      }
      return {
        ok: false,
        code: "email_not_confirmed",
        message: "Verify your email first.",
      };
    }
    if (
      lower.includes("invalid") ||
      lower.includes("credentials") ||
      error.status === 400
    ) {
      return {
        ok: false,
        code: "invalid_credentials",
        message: "We couldn't log you in with that email and password.",
      };
    }
    return {
      ok: false,
      code: "unknown",
      message: error.message || "Something went wrong. Try again.",
    };
  }

  return { ok: true };
}
