"use server";

import { consumeRateLimit, clientIp, RATE_LIMIT_MESSAGE } from "@/lib/security/rateLimit";
import { findAuthUserByEmail, findAuthUserById } from "./findAuthUser";
import { rememberPendingSignup, readPendingSignup } from "./pendingSignup";
import { sendSignupConfirmEmail } from "./signupConfirmEmail";

export async function resendSignupConfirmAction(input?: {
  email?: string;
}): Promise<{ ok: true; email: string } | { ok: false; message: string }> {
  const pending = await readPendingSignup();
  const email = (pending?.email || input?.email || "").trim().toLowerCase();
  if (!email) {
    return { ok: false, message: "Enter the email you used to create the account." };
  }

  const ip = await clientIp();
  const allowed = await consumeRateLimit({
    bucket: "signup-confirm-resend",
    subject: `${ip}:${email}`,
    limit: 5,
    windowSeconds: 15 * 60,
  });
  if (!allowed) {
    return { ok: false, message: RATE_LIMIT_MESSAGE };
  }

  const user = pending
    ? await findAuthUserById(pending.userId)
    : await findAuthUserByEmail(email);
  if (!user || user.confirmed || !user.email) {
    return {
      ok: false,
      message: "If this account still needs verification, request a new link from log in.",
    };
  }

  const sent = await sendSignupConfirmEmail({
    email: user.email,
    userId: user.id,
  });
  if (!sent.ok) return sent;

  await rememberPendingSignup({
    userId: user.id,
    email: user.email,
    professional: user.professional,
  });
  return { ok: true, email: user.email };
}
