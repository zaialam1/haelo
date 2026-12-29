/**
 * Cloudflare Turnstile verification. Free, and compatible with Supabase Auth
 * CAPTCHA. When no secret is configured, checks stay off so signup still works.
 *
 * Server-only. TURNSTILE_SECRET_KEY must never be imported from client code.
 *
 * Turnstile tokens are single-use. Halo verifies a token with Cloudflare only
 * when Halo is the sole checker. When Supabase Auth CAPTCHA is on, signup,
 * login, anonymous sign-in, and the Auth mailer pass the token through and
 * let Supabase consume it.
 */

import { createClient } from "@supabase/supabase-js";
import {
  isDummyTurnstileKey,
  isProductionHaloRuntime,
} from "@/lib/security/turnstileKeys";

export const CAPTCHA_REQUIRED_MESSAGE = "Complete the check, then try again.";

const PROBE_CACHE_MS = 15_000;
const PROBE_EMAIL = "captcha-probe@users.invalid";
const PROBE_PASSWORD = "captcha-probe-password";

let supabaseCaptchaCache: { enabled: boolean; at: number } | null = null;

function configuredSiteKey(): string | null {
  return process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || null;
}

function configuredSecretKey(): string | null {
  return process.env.TURNSTILE_SECRET_KEY?.trim() || null;
}

function productionDummyKeysConfigured(): boolean {
  if (!isProductionHaloRuntime()) return false;
  return (
    isDummyTurnstileKey(configuredSiteKey()) ||
    isDummyTurnstileKey(configuredSecretKey())
  );
}

export function captchaSiteKey(): string | null {
  const key = configuredSiteKey();
  if (!key) return null;
  if (isProductionHaloRuntime() && isDummyTurnstileKey(key)) return null;
  return key;
}

export function captchaRequired(): boolean {
  if (productionDummyKeysConfigured()) return true;
  return Boolean(configuredSecretKey() || captchaSiteKey());
}

function envFlag(name: string): boolean | null {
  const raw = process.env[name]?.trim().toLowerCase();
  if (!raw) return null;
  if (raw === "1" || raw === "true" || raw === "yes") return true;
  if (raw === "0" || raw === "false" || raw === "no") return false;
  return null;
}

/**
 * True when this Supabase project rejects Auth calls that omit a CAPTCHA token.
 * Optional override: HALO_SUPABASE_CAPTCHA=true|false.
 */
export async function supabaseAuthCaptchaEnabled(): Promise<boolean> {
  const override = envFlag("HALO_SUPABASE_CAPTCHA");
  if (override !== null) return override;
  if (!captchaRequired()) return false;

  if (
    supabaseCaptchaCache &&
    Date.now() - supabaseCaptchaCache.at < PROBE_CACHE_MS
  ) {
    return supabaseCaptchaCache.enabled;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anon) return false;

  try {
    const supabase = createClient(url, anon, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await supabase.auth.signInWithPassword({
      email: PROBE_EMAIL,
      password: PROBE_PASSWORD,
    });
    const enabled = /captcha/i.test(error?.message || "");
    supabaseCaptchaCache = { enabled, at: Date.now() };
    return enabled;
  } catch (error) {
    console.error(
      "[captcha]",
      error instanceof Error ? error.message : "supabase captcha probe failed",
    );
    // Keep verifying in Halo until we know Auth CAPTCHA is on.
    return supabaseCaptchaCache?.enabled ?? false;
  }
}

export async function verifyCaptchaToken(
  token: string | null | undefined,
): Promise<boolean> {
  const secret = configuredSecretKey() || "";
  if (productionDummyKeysConfigured() || isDummyTurnstileKey(secret)) {
    if (isProductionHaloRuntime()) return false;
  }
  if (!secret) {
    // Site key without a secret would show a widget the server cannot check.
    return !captchaSiteKey();
  }

  const responseToken = token?.trim() || "";
  if (!responseToken) return false;

  try {
    const body = new URLSearchParams({
      secret,
      response: responseToken,
    });
    const result = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
      },
    );
    if (!result.ok) return false;
    const payload = (await result.json()) as { success?: boolean };
    return payload.success === true;
  } catch (error) {
    console.error(
      "[captcha]",
      error instanceof Error ? error.message : "verify failed",
    );
    return false;
  }
}

/**
 * `verify`: Halo consumes the token with Cloudflare.
 * `present`: Halo only requires a token. Supabase Auth consumes it.
 */
export async function captchaTokenAccepted(
  token: string | null | undefined,
  check: "verify" | "present",
): Promise<boolean> {
  if (!captchaRequired()) return true;
  if (check === "present") return Boolean(token?.trim());
  return verifyCaptchaToken(token);
}

export async function defaultAuthCaptchaCheck(): Promise<"verify" | "present"> {
  return (await supabaseAuthCaptchaEnabled()) ? "present" : "verify";
}
