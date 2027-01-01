"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ThemeIconCorner } from "@/components/theme/ThemeIconToggle";
import { exchangeAuthCodeAction } from "@/lib/auth/exchangeAuthCodeAction";
import { safeNextPath } from "@/lib/auth/paths";
import { isPasswordRecoveryNext } from "@/lib/auth/passwordReset";
import { createClient } from "@/lib/supabase/client";

const inflightExchanges = new Map<string, Promise<boolean>>();

function exchangeOnce(code: string) {
  const existing = inflightExchanges.get(code);
  if (existing) return existing;
  const pending = exchangeAuthCodeAction(code).then((result) => result.ok);
  inflightExchanges.set(code, pending);
  return pending;
}

async function confirmedSessionExists(isRecovery: boolean) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return false;
  if (isRecovery) return true;
  return Boolean(user.email_confirmed_at || user.confirmed_at);
}

/**
 * Auth email / OAuth redirects land here.
 *
 * Supports:
 * - PKCE `?code=` (same-browser recovery / signup)
 * - Hash tokens `#access_token=...&type=recovery` (legacy email templates)
 * - Provider error query params (`error`, `error_code`)
 *
 * Cross-browser recovery should use `/auth/confirm?token_hash=...&type=recovery`
 * via the Supabase email template (see docs/PASSWORD_RESET.md).
 */
export default function AuthCallbackPage() {
  const router = useRouter();
  const [message, setMessage] = useState("Confirming your email…");

  useEffect(() => {
    let cancelled = false;

    async function continueIfSession(isRecovery: boolean, next: string) {
      if (!(await confirmedSessionExists(isRecovery))) return false;
      if (cancelled) return true;
      if (isRecovery) {
        const { resolvePostAuthPathAction } = await import("@/lib/auth/postAuth");
        const destination = await resolvePostAuthPathAction(
          "/auth/update-password",
          "/auth/update-password",
        );
        router.replace(destination);
      } else {
        router.replace(`/auth/confirmed?next=${encodeURIComponent(next)}`);
      }
      return true;
    }

    async function failOrContinue(isRecovery: boolean, next: string) {
      if (await continueIfSession(isRecovery, next)) return;
      await new Promise((resolve) => window.setTimeout(resolve, 200));
      if (cancelled) return;
      if (await continueIfSession(isRecovery, next)) return;
      if (!cancelled) {
        router.replace(
          `/auth/error?reason=${isRecovery ? "recovery" : "confirm"}`,
        );
      }
    }

    async function run() {
      const params = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(
        window.location.hash.startsWith("#")
          ? window.location.hash.slice(1)
          : "",
      );

      const next = safeNextPath(
        params.get("next") ?? hashParams.get("next"),
        "/home",
      );
      const isRecovery =
        isPasswordRecoveryNext(next) ||
        hashParams.get("type") === "recovery" ||
        params.get("type") === "recovery";

      if (isRecovery) {
        setMessage("Opening password reset…");
      }

      const providerError =
        params.get("error") ||
        params.get("error_code") ||
        hashParams.get("error") ||
        hashParams.get("error_code");

      if (providerError) {
        await failOrContinue(isRecovery, next);
        return;
      }

      const code = params.get("code");
      const accessToken = hashParams.get("access_token");
      const refreshToken = hashParams.get("refresh_token");

      if (code) {
        const exchanged = await exchangeOnce(code);
        if (cancelled) return;
        if (!exchanged) {
          if (!isRecovery) {
            router.replace("/auth/confirmed?status=login");
            return;
          }
          await failOrContinue(isRecovery, next);
          return;
        }
      } else if (accessToken && refreshToken) {
        const supabase = createClient();
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (cancelled) return;
        if (error) {
          await failOrContinue(isRecovery, next);
          return;
        }
      } else if (!(await continueIfSession(isRecovery, next))) {
        await new Promise((resolve) => window.setTimeout(resolve, 400));
        if (cancelled) return;
        if (!(await continueIfSession(isRecovery, next))) {
          router.replace(
            `/auth/error?reason=${isRecovery ? "recovery" : "confirm"}`,
          );
          return;
        }
        return;
      }

      if (cancelled) return;

      if (isRecovery) {
        const { resolvePostAuthPathAction } = await import("@/lib/auth/postAuth");
        const destination = await resolvePostAuthPathAction(
          "/auth/update-password",
          "/auth/update-password",
        );
        router.replace(destination);
        return;
      }

      setMessage("Email confirmed.");
      router.replace(`/auth/confirmed?next=${encodeURIComponent(next)}`);
    }

    void run();
    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <main
      className="relative flex min-h-dvh items-center justify-center px-6"
      style={{ background: "var(--universe-map)" }}
    >
      <ThemeIconCorner />
      <p className="text-sm text-[var(--foreground-muted)]" role="status">
        {message}
      </p>
    </main>
  );
}
