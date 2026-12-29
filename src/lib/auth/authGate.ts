import {
  CAPTCHA_REQUIRED_MESSAGE,
  captchaRequired,
  captchaTokenAccepted,
  defaultAuthCaptchaCheck,
} from "@/lib/security/captcha";
import {
  clientIp,
  consumeRateLimit,
  RATE_LIMIT_MESSAGE,
} from "@/lib/security/rateLimit";

export async function assertAuthAttemptAllowed(input: {
  bucket: string;
  subject?: string;
  limit: number;
  windowSeconds: number;
  captchaToken?: string | null;
  captchaCheck?: "verify" | "present";
}): Promise<{ ok: true } | { ok: false; message: string }> {
  if (captchaRequired()) {
    const check = input.captchaCheck ?? (await defaultAuthCaptchaCheck());
    const passed = await captchaTokenAccepted(input.captchaToken, check);
    if (!passed) {
      return { ok: false, message: CAPTCHA_REQUIRED_MESSAGE };
    }
  }

  const ip = await clientIp();
  const subject = input.subject ? `${ip}:${input.subject}` : ip;
  const allowed = await consumeRateLimit({
    bucket: input.bucket,
    subject,
    limit: input.limit,
    windowSeconds: input.windowSeconds,
  });
  if (!allowed) {
    return { ok: false, message: RATE_LIMIT_MESSAGE };
  }
  return { ok: true };
}
