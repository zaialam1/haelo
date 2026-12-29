/**
 * Cloudflare Turnstile dummy keys always pass or always fail.
 * Production must never use them.
 */

const DUMMY_KEY_PREFIXES = ["1x000000", "2x000000", "3x000000"];

export function isDummyTurnstileKey(value: string | null | undefined): boolean {
  const key = value?.trim() || "";
  if (!key) return false;
  return DUMMY_KEY_PREFIXES.some((prefix) => key.startsWith(prefix));
}

export function isProductionHaloRuntime(): boolean {
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const site = process.env.NEXT_PUBLIC_SITE_URL || "";
  return (
    process.env.VERCEL_ENV === "production" ||
    supabase.includes("qimsncihvbfpstngtuzv") ||
    site.includes("halo-speak.com")
  );
}
