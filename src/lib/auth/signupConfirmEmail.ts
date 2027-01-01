import { createAdminClient } from "@/lib/supabase/admin";
import { sendTransactionalEmail } from "@/lib/email/resend";
import { resolveTrustedOrigin } from "@/lib/auth/publicOrigin";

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

function buildSignupEmail(confirmUrl: string): {
  subject: string;
  html: string;
  text: string;
} {
  const subject = "Confirm your Halo email";
  const text = [
    "Confirm this email to finish creating your Halo account.",
    "",
    confirmUrl,
    "",
    "If you did not create a Halo account, you can ignore this email.",
  ].join("\n");
  const html = `
    <div style="font-family: system-ui, -apple-system, sans-serif; line-height: 1.5; color: #333;">
      <p>Confirm this email to finish creating your Halo account.</p>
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
 * Send a token-hash confirmation link that works in any browser or device.
 * PKCE callback links fail when the email is opened outside the signup browser.
 */
export async function sendSignupConfirmEmail(input: {
  email: string;
  password: string;
  origin?: string | null;
  type?: "signup" | "magiclink" | "email_change_new";
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const email = input.email.trim().toLowerCase();
  const origin = resolveTrustedOrigin(input.origin);
  const type = input.type ?? "signup";
  const admin = createAdminClient();

  const redirectTo = `${origin}/auth/confirm`;
  let linkType: "signup" | "magiclink" | "email_change_new" = type;
  let generated =
    type === "signup"
      ? await admin.auth.admin.generateLink({
          type: "signup",
          email,
          password: input.password,
          options: { redirectTo },
        })
      : type === "email_change_new"
        ? await admin.auth.admin.generateLink({
            type: "email_change_new",
            email,
            newEmail: email,
            options: { redirectTo },
          })
        : await admin.auth.admin.generateLink({
            type: "magiclink",
            email,
            options: { redirectTo },
          });

  // createUser already inserted the account, so a signup link can fail.
  // A magic link still confirms the email and works on any device.
  if ((generated.error || !generated.data.properties?.hashed_token) && type === "signup") {
    generated = await admin.auth.admin.generateLink({
      type: "magiclink",
      email,
      options: { redirectTo },
    });
    linkType = "magiclink";
  }

  if (generated.error) {
    return {
      ok: false,
      message: "Could not send the confirmation email. Try again in a minute.",
    };
  }

  const hashedToken = generated.data.properties?.hashed_token;
  if (!hashedToken) {
    return {
      ok: false,
      message: "Could not send the confirmation email. Try again in a minute.",
    };
  }

  const confirmUrl = `${origin}${buildSignupConfirmPath(
    hashedToken,
    "/home",
    linkType === "email_change_new" ? "email_change" : linkType,
  )}`;
  const content = buildSignupEmail(confirmUrl);
  const send = await sendTransactionalEmail({
    to: email,
    subject: content.subject,
    html: content.html,
    text: content.text,
  });
  if (!send.ok) {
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
