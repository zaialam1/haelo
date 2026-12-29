import { timingSafeEqual } from "node:crypto";

/** Constant-time compare for bearer secrets. */
export function secretsMatch(provided: string, expected: string): boolean {
  const left = Buffer.from(provided);
  const right = Buffer.from(expected);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function bearerMatchesSecret(
  authorizationHeader: string | null,
  secret: string,
): boolean {
  if (!authorizationHeader?.startsWith("Bearer ")) return false;
  return secretsMatch(authorizationHeader.slice("Bearer ".length), secret);
}
