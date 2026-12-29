"use server";

import { clientIp, consumeRateLimit } from "@/lib/security/rateLimit";

export async function assertSignupAllowedAction(): Promise<boolean> {
  const ip = await clientIp();
  return consumeRateLimit({
    bucket: "signup",
    subject: ip,
    limit: 8,
    windowSeconds: 60 * 60,
  });
}
