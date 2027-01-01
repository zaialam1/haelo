"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { clearPendingSignupAction } from "@/lib/auth/pendingSignup";
import { resendSignupConfirmAction } from "@/lib/auth/resendSignupConfirmAction";

export function VerifyEmailPanel({
  email,
  professional = false,
  expired = false,
}: {
  email: string;
  professional?: boolean;
  expired?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(
    expired ? "That link expired. Resend a new one." : null,
  );
  const [error, setError] = useState<string | null>(null);

  async function resend() {
    setBusy(true);
    setError(null);
    try {
      const result = await resendSignupConfirmAction({ email });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setMessage(`We sent a new link to ${result.email}. It expires in 10 minutes.`);
    } catch {
      setError("Could not send the confirmation email. Try again in a minute.");
    } finally {
      setBusy(false);
    }
  }

  async function useDifferentAccount() {
    setBusy(true);
    try {
      await clearPendingSignupAction();
      router.push(professional ? "/login/professional" : "/login");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1
          className="font-[family-name:var(--font-fraunces)] text-[1.85rem] leading-tight text-[var(--foreground)] sm:text-[2rem]"
          style={{
            fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550',
            letterSpacing: "-0.015em",
          }}
        >
          Verify your email first
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--foreground-muted)]">
          Open the confirmation link we sent to{" "}
          <span className="font-semibold text-[var(--foreground)]">{email}</span>
          . The link expires after 10 minutes.
        </p>
      </div>

      {message ? (
        <p className="text-sm leading-relaxed text-[var(--foreground)]" role="status">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="text-sm text-[var(--danger)]" role="alert">
          {error}
        </p>
      ) : null}

      <button
        type="button"
        onClick={resend}
        disabled={busy}
        className="inline-flex w-full items-center justify-center rounded-full bg-[var(--violet)] px-6 py-3.5 text-[0.9375rem] font-semibold text-[var(--on-violet)] shadow-[0_10px_28px_color-mix(in_srgb,var(--violet)_30%,transparent)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
      >
        {busy ? "Sending…" : "Resend email"}
      </button>
      <button
        type="button"
        onClick={useDifferentAccount}
        disabled={busy}
        className="text-center text-sm font-semibold text-[var(--violet)] underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
      >
        Use a different account
      </button>
    </div>
  );
}
