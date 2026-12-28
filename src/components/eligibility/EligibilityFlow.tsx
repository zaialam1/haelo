"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { HaloLogo } from "@/components/branding/HaloLogo";
import { ThemeIconToggle } from "@/components/theme/ThemeIconToggle";
import { TransitionLink } from "@/components/transitions/TransitionLink";
import {
  BIRTH_MONTHS,
} from "@/lib/eligibility/age";
import {
  refreshEligibilityStatusAction,
  requestParentPermissionAction,
  submitBirthScreenAction,
} from "@/lib/eligibility/actions";

type EligibilityFlowProps = {
  nextPath?: string;
  initialStatus?: string | null;
};

export function EligibilityFlow({
  nextPath = "/home",
  initialStatus = null,
}: EligibilityFlowProps) {
  const router = useRouter();
  const currentYear = new Date().getFullYear();
  const years = useMemo(
    () => Array.from({ length: 90 }, (_, i) => currentYear - i),
    [currentYear],
  );

  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [parentEmail, setParentEmail] = useState("");
  const [status, setStatus] = useState(initialStatus ?? "unverified");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  async function onScreen(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await submitBirthScreenAction({
      birthMonth: Number(month),
      birthYear: Number(year),
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setStatus(result.status);
    if (result.practiceEligible) {
      router.replace(nextPath);
      router.refresh();
    }
  }

  async function onParent(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await requestParentPermissionAction({
      parentEmail,
      origin: window.location.origin,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setEmailSent(true);
  }

  async function onRefresh() {
    setBusy(true);
    setError(null);
    const result = await refreshEligibilityStatusAction();
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setStatus(result.status);
    if (result.practiceEligible) {
      router.replace(nextPath);
      router.refresh();
    }
  }

  return (
    <main
      className="mx-auto flex min-h-dvh w-full max-w-lg flex-col px-5 py-12 sm:px-8"
      style={{ background: "var(--background)" }}
    >
      <div className="mb-8 flex items-center justify-between gap-3">
        <HaloLogo href="/" size="md" />
        <ThemeIconToggle />
      </div>

      {status === "blocked_under_13" ? (
        <>
          <h1
            className="font-[family-name:var(--font-fraunces)] text-[1.85rem] leading-tight"
            style={{
              fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550',
            }}
          >
            Halo isn’t available yet
          </h1>
          <p
            className="mt-4 text-[1.0625rem] leading-relaxed"
            style={{ color: "var(--foreground-muted)" }}
          >
            Halo is for people 13 and older. You can come back when you’re older.
          </p>
        </>
      ) : status === "awaiting_parent" ? (
        <>
          <h1
            className="font-[family-name:var(--font-fraunces)] text-[1.85rem] leading-tight"
            style={{
              fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550',
            }}
          >
            Ask a parent or guardian
          </h1>
          <p
            className="mt-4 text-[1.0625rem] leading-relaxed"
            style={{ color: "var(--foreground-muted)" }}
          >
            If you’re under 18, a parent or guardian needs to give permission
            before you can practice.
          </p>
          {emailSent ? (
            <p className="mt-6 text-sm leading-relaxed">
              Check that inbox for a permission link. After they approve, tap
              Check again.
            </p>
          ) : (
            <form className="mt-6 flex flex-col gap-4" onSubmit={onParent}>
              <label className="flex flex-col gap-1.5 text-sm font-semibold">
                Parent or guardian email
                <input
                  type="email"
                  value={parentEmail}
                  onChange={(e) => setParentEmail(e.target.value)}
                  className="rounded-2xl border-2 bg-[var(--surface)] px-4 py-3 text-[0.9375rem] font-normal outline-none focus-visible:border-[var(--violet)]"
                  style={{ borderColor: "var(--surface-border)" }}
                  required
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--violet)] px-6 py-3 text-sm font-semibold text-[var(--on-violet)] disabled:opacity-70"
              >
                {busy ? "Sending…" : "Send permission email"}
              </button>
            </form>
          )}
          <button
            type="button"
            onClick={() => void onRefresh()}
            disabled={busy}
            className="mt-4 text-sm font-semibold text-[var(--violet)]"
          >
            Check again
          </button>
        </>
      ) : (
        <>
          <h1
            className="font-[family-name:var(--font-fraunces)] text-[1.85rem] leading-tight"
            style={{
              fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550',
            }}
          >
            When were you born?
          </h1>
          <p
            className="mt-4 text-[1.0625rem] leading-relaxed"
            style={{ color: "var(--foreground-muted)" }}
          >
            Halo uses your birth month and year to check eligibility. Day of
            birth is not collected.
          </p>
          <form className="mt-6 flex flex-col gap-4" onSubmit={onScreen}>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Month
              <select
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="rounded-2xl border-2 bg-[var(--surface)] px-4 py-3 text-[0.9375rem] font-normal"
                style={{ borderColor: "var(--surface-border)" }}
                required
              >
                <option value="">Select month</option>
                {BIRTH_MONTHS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Year
              <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="rounded-2xl border-2 bg-[var(--surface)] px-4 py-3 text-[0.9375rem] font-normal"
                style={{ borderColor: "var(--surface-border)" }}
                required
              >
                <option value="">Select year</option>
                {years.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--violet)] px-6 py-3 text-sm font-semibold text-[var(--on-violet)] disabled:opacity-70"
            >
              {busy ? "Checking…" : "Continue"}
            </button>
          </form>
        </>
      )}

      {error ? (
        <p className="mt-4 text-sm text-[#9B2C2C]" role="alert">
          {error}
        </p>
      ) : null}

      <p className="mt-8 text-sm" style={{ color: "var(--foreground-muted)" }}>
        <TransitionLink href="/" variant="fade" className="font-semibold text-[var(--violet)]">
          Back to home
        </TransitionLink>
      </p>
    </main>
  );
}
