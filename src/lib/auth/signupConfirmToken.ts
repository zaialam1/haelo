import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const SIGNUP_CONFIRM_TTL_MS = 10 * 60 * 1000;
export const SIGNUP_CONFIRM_HASH_KEY = "halo_confirm_token_hash";
export const SIGNUP_CONFIRM_EXPIRES_KEY = "halo_confirm_expires_at";

export function createSignupConfirmToken(now = Date.now()): {
  token: string;
  hash: string;
  expiresAt: string;
} {
  const token = randomBytes(32).toString("hex");
  return {
    token,
    hash: hashSignupConfirmToken(token),
    expiresAt: new Date(now + SIGNUP_CONFIRM_TTL_MS).toISOString(),
  };
}

export function hashSignupConfirmToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function signupConfirmTokenMatches(
  token: string,
  storedHash: string | null | undefined,
): boolean {
  if (!token || !storedHash) return false;
  const left = Buffer.from(hashSignupConfirmToken(token), "hex");
  const right = Buffer.from(storedHash, "hex");
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function signupConfirmExpired(
  expiresAt: string | null | undefined,
  now = Date.now(),
): boolean {
  if (!expiresAt) return true;
  const expires = Date.parse(expiresAt);
  return !Number.isFinite(expires) || expires <= now;
}

export function readSignupConfirmState(metadata: Record<string, unknown> | null | undefined): {
  hash: string | null;
  expiresAt: string | null;
} {
  const hash =
    typeof metadata?.[SIGNUP_CONFIRM_HASH_KEY] === "string"
      ? metadata[SIGNUP_CONFIRM_HASH_KEY]
      : null;
  const expiresAt =
    typeof metadata?.[SIGNUP_CONFIRM_EXPIRES_KEY] === "string"
      ? metadata[SIGNUP_CONFIRM_EXPIRES_KEY]
      : null;
  return { hash, expiresAt };
}

export function withoutSignupConfirmState(
  metadata: Record<string, unknown> | null | undefined,
): Record<string, unknown> {
  return {
    ...(metadata ?? {}),
    [SIGNUP_CONFIRM_HASH_KEY]: null,
    [SIGNUP_CONFIRM_EXPIRES_KEY]: null,
  };
}
