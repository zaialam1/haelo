"use server";

import type { ResetPasswordResult } from "@/lib/auth/types";
import {
  resolvePasswordResetOrigin,
  sendPasswordResetEmail,
} from "@/lib/auth/passwordResetEmail";
import { buildPasswordResetRedirectTo } from "@/lib/auth/passwordReset";
import { createClient } from "@supabase/supabase-js";
import {
  clientIp,
  consumeRateLimit,
  RATE_LIMIT_MESSAGE,
} from "@/lib/security/rateLimit";
import {
  CAPTCHA_REQUIRED_MESSAGE,
  captchaRequired,
  captchaTokenAccepted,
  supabaseAuthCaptchaEnabled,
} from "@/lib/security/captcha";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Request a password-reset email.
 * Prefer Resend (reliable delivery). Falls back to Supabase Auth mailer
 * only when RESEND_API_KEY is not configured.
 */
export async function requestPasswordResetAction(
  email: string,
  clientOrigin?: string | null,
  captchaToken?: string | null,
): Promise<ResetPasswordResult> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !EMAIL_RE.test(normalized)) {
    return { ok: false, message: "Enter a valid email." };
  }

  const usingResend = Boolean(process.env.RESEND_API_KEY?.trim());
  if (captchaRequired()) {
    // Resend never reaches Supabase Auth, so Halo must consume the token.
    // The Auth mailer fallback lets Supabase consume it when dashboard CAPTCHA is on.
    const check =
      usingResend || !(await supabaseAuthCaptchaEnabled())
        ? "verify"
        : "present";
    const passed = await captchaTokenAccepted(captchaToken, check);
    if (!passed) {
      return { ok: false, message: CAPTCHA_REQUIRED_MESSAGE };
    }
  }

  const resetAllowed = await consumeRateLimit({
    bucket: "password_reset",
    subject: `${await clientIp()}:${normalized}`,
    limit: 5,
    windowSeconds: 60 * 60,
  });
  if (!resetAllowed) {
    return { ok: false, message: RATE_LIMIT_MESSAGE };
  }

  try {
    const origin = resolvePasswordResetOrigin(clientOrigin ?? null);

    if (process.env.RESEND_API_KEY?.trim()) {
      const result = await sendPasswordResetEmail({
        email: normalized,
        origin,
      });
      if (!result.ok) {
        console.error("[password-reset] send failed", {
          origin,
          message: result.message,
        });
        return { ok: false, message: result.message };
      }
      console.info("[password-reset] request ok", {
        origin,
        sent: result.sent,
        via: "resend",
      });
      // Always show the same success copy whether or not an account exists.
      return { ok: true };
    }

    // Fallback: Supabase built-in mailer (often rate-limited / unreliable).
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anon) {
      return { ok: false, message: "Couldn’t send a reset email. Try again." };
    }
    const supabase = createClient(url, anon);
    const { error } = await supabase.auth.resetPasswordForEmail(normalized, {
      redirectTo: buildPasswordResetRedirectTo(origin),
      captchaToken: captchaToken?.trim() || undefined,
    });
    if (error) {
      console.error("[password-reset] supabase mailer failed", {
        origin,
        message: error.message,
      });
      return { ok: false, message: "Couldn’t send a reset email. Try again." };
    }
    console.info("[password-reset] request ok", { origin, via: "supabase" });
    return { ok: true };
  } catch (err) {
    console.error("[password-reset] unexpected error", err);
    return { ok: false, message: "Couldn’t send a reset email. Try again." };
  }
}
