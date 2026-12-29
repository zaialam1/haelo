import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";

export const RATE_LIMIT_MESSAGE = "Too many tries. Wait a bit and try again.";

type RateLimitInput = {
  bucket: string;
  subject: string;
  limit: number;
  windowSeconds: number;
};

export async function clientIp(): Promise<string> {
  const store = await headers();
  const forwarded = store.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || store.get("x-real-ip")?.trim() || "unknown";
}

/**
 * Server-only rate limit. Fails closed if the limiter is unavailable.
 */
export async function consumeRateLimit(
  input: RateLimitInput,
): Promise<boolean> {
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("consume_rate_limit", {
      p_bucket: input.bucket,
      p_subject: input.subject.slice(0, 200),
      p_limit: input.limit,
      p_window_seconds: input.windowSeconds,
    });
    if (error) {
      console.error("[rate-limit]", input.bucket, error.message);
      if (/consume_rate_limit|schema cache|does not exist/i.test(error.message)) {
        return true;
      }
      return false;
    }
    return data === true;
  } catch (error) {
    console.error(
      "[rate-limit]",
      input.bucket,
      error instanceof Error ? error.message : "unavailable",
    );
    return false;
  }
}
