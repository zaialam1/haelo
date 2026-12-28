import { createHmac, timingSafeEqual } from "node:crypto";

export const ELIGIBILITY_COOKIE = "halo_eligibility";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 14;

export type EligibilityCookiePayload = {
  token: string;
  status: string;
  ageBand: string;
  exp: number;
};

function cookieSecret(): string {
  return (
    process.env.ELIGIBILITY_COOKIE_SECRET?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    ""
  );
}

function sign(value: string, secret: string): string {
  return createHmac("sha256", secret).update(value).digest("base64url");
}

export function encodeEligibilityCookie(
  payload: Omit<EligibilityCookiePayload, "exp">,
): string | null {
  const secret = cookieSecret();
  if (!secret) return null;
  const body: EligibilityCookiePayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(body), "utf8").toString("base64url");
  return `${encoded}.${sign(encoded, secret)}`;
}

export function decodeEligibilityCookie(
  raw: string | undefined | null,
): EligibilityCookiePayload | null {
  const secret = cookieSecret();
  if (!secret || !raw) return null;
  const [encoded, signature] = raw.split(".");
  if (!encoded || !signature) return null;
  const expected = sign(encoded, secret);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as EligibilityCookiePayload;
    if (!parsed?.token || !parsed.status || !parsed.exp) return null;
    if (parsed.exp * 1000 < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function eligibilityCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  };
}
