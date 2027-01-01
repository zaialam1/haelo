"use client";

import { useEffect, useRef } from "react";
import { ThemeIconCorner } from "@/components/theme/ThemeIconToggle";
import { confirmSignupAction } from "@/lib/auth/confirmSignupAction";

export function ConfirmSignupContinue({
  tokenHash,
  type,
  userId,
  token,
  next,
}: {
  tokenHash: string;
  type: string;
  userId: string;
  token: string;
  next: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const submitted = useRef(false);

  useEffect(() => {
    if (submitted.current) return;
    submitted.current = true;
    formRef.current?.requestSubmit();
  }, []);

  return (
    <main
      className="relative flex min-h-dvh items-center justify-center px-6"
      style={{ background: "var(--universe-map)" }}
    >
      <ThemeIconCorner />
      <form ref={formRef} action={confirmSignupAction}>
        <input type="hidden" name="token_hash" value={tokenHash} />
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="uid" value={userId} />
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="next" value={next} />
        <p className="text-sm text-[var(--foreground-muted)]" role="status">
          Confirming your email…
        </p>
        <noscript>
          <button
            type="submit"
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--violet)] px-5 py-2.5 text-sm font-semibold text-[var(--on-violet)]"
          >
            Confirm email
          </button>
        </noscript>
      </form>
    </main>
  );
}
