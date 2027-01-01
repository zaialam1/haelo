import { createAdminClient } from "@/lib/supabase/admin";
import { sendTransactionalEmail } from "@/lib/email/resend";
import { resolveTrustedOrigin } from "@/lib/auth/publicOrigin";
import { findAuthUserById } from "./findAuthUser";
import {
  SIGNUP_CONFIRM_EXPIRES_KEY,
  SIGNUP_CONFIRM_HASH_KEY,
  createSignupConfirmToken,
} from "./signupConfirmToken";

export function buildSignupConfirmPath(
  tokenHash: string,
  next = "/home",
  type = "signup",
): string {
  const params = new URLSearchParams({
    token_hash: tokenHash,
    type,
    next,
  });
  return `/auth/confirm?${params.toString()}`;
}

export function buildCustomSignupConfirmPath(
  userId: string,
  token: string,
  next = "/home",
): string {
  const params = new URLSearchParams({
    uid: userId,
    token,
    next,
  });
  return `/auth/confirm?${params.toString()}`;
}

function buildSignupEmail(confirmUrl: string): {
  subject: string;
  html: string;
  text: string;
} {
  const subject = "Confirm your Halo email";
  const text = [
    "Confirm this email to finish creating your Halo account.",
    "This link expires in 10 minutes.",
    "",
    confirmUrl,
    "",
    "If you did not create a Halo account, you can ignore this email.",
  ].join("\n");
  const html = `
    <div style="font-family: system-ui, -apple-system, sans-serif; line-height: 1.5; color: #333;">
      <p>Confirm this email to finish creating your Halo account.</p>
      <p>This link expires in 10 minutes.</p>
      <p style="margin: 24px 0;">
        <a href="${confirmUrl}"
           style="display:inline-block;background:#5B4B8A;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:600;">
          Confirm email
        </a>
      </p>
      <p style="color:#6b6259;font-size:14px;">If you did not create a Halo account, you can ignore this email.</p>
    </div>
  `.trim();
  return { subject, html, text };
}

/**
 * Send a confirmation link that works in any browser or device.
 * Each new email replaces the previous link, and unused links expire after 10 minutes.
 */
export async function sendSignupConfirmEmail(input: {
  email: string;
  userId: string;
  password?: string;
  origin?: string | null;
  type?: "signup" | "magiclink" | "email_change_new";
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const email = input.email.trim().toLowerCase();
  const origin = resolveTrustedOrigin(input.origin);
  const user = await findAuthUserById(input.userId);
  if (!user || user.confirmed) {
    return {
      ok: false,
      message: "Could not send the confirmation email. Try again in a minute.",
    };
  }

  const issued = createSignupConfirmToken();
  const admin = createAdminClient();
  const previousMetadata = { ...user.metadata };
  const { error } = await admin.auth.admin.updateUserById(input.userId, {
    user_metadata: {
      ...previousMetadata,
      [SIGNUP_CONFIRM_HASH_KEY]: issued.hash,
      [SIGNUP_CONFIRM_EXPIRES_KEY]: issued.expiresAt,
    },
  });
  if (error) {
    return {
      ok: false,
      message: "Could not send the confirmation email. Try again in a minute.",
    };
  }

  const confirmUrl = `${origin}${buildCustomSignupConfirmPath(
    input.userId,
    issued.token,
  )}`;
  const content = buildSignupEmail(confirmUrl);
  const send = await sendTransactionalEmail({
    to: email,
    subject: content.subject,
    html: content.html,
    text: content.text,
  });
  if (!send.ok) {
    await admin.auth.admin.updateUserById(input.userId, {
      user_metadata: {
        ...previousMetadata,
        [SIGNUP_CONFIRM_HASH_KEY]:
          previousMetadata[SIGNUP_CONFIRM_HASH_KEY] ?? null,
        [SIGNUP_CONFIRM_EXPIRES_KEY]:
          previousMetadata[SIGNUP_CONFIRM_EXPIRES_KEY] ?? null,
      },
    });
    return {
      ok: false,
      message:
        send.message === "Email sending is not configured." ||
        send.message.startsWith("Email isn’t set up yet")
          ? send.message
          : "Could not send the confirmation email. Try again in a minute.",
    };
  }
  return { ok: true };
}
