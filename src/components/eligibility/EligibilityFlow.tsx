"use client";

import { useMemo, useState } from "react";
import { EarlierRegistration } from "@/components/eligibility/EarlierRegistration";
import { HaloLogo } from "@/components/branding/HaloLogo";
import { ThemeIconToggle } from "@/components/theme/ThemeIconToggle";
import { TransitionLink } from "@/components/transitions/TransitionLink";
import {
  BIRTH_MONTHS,
  isPracticeEligibleStatus,
} from "@/lib/eligibility/age";
import {
  refreshEligibilityStatusAction,
  requestParentPermissionAction,
  submitBirthScreenAction,
  type EligibilityActionResult,
} from "@/lib/eligibility/actions";

type RequestState = "none" | "sent" | "lapsed";

type EligibilityFlowProps = {
  nextPath?: string;
  approvedPath?: string;
  signedIn?: boolean;
  initialStatus?: string | null;
  initialRequest?: RequestState;
  accountConfirmed?: boolean;
};

const PRIMARY =
  "inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--violet)] px-6 py-3 text-sm font-semibold text-[var(--on-violet)] disabled:opacity-70";
const HEADING = "font-[family-name:var(--font-fraunces)] text-[1.85rem] leading-tight";
const HEADING_STYLE = { fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550' };
const FAILED = "Something went wrong. Check your connection and try again.";

export function EligibilityFlow({
  nextPath = "/home",
  approvedPath,
  signedIn = false,
  initialStatus = null,
  initialRequest = "none",
  accountConfirmed = false,
}: EligibilityFlowProps) {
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
  const [request, setRequest] = useState<RequestState>(initialRequest);
  const [notice, setNotice] = useState("");
  const [resumed, setResumed] = useState(
    !signedIn && (initialStatus === "awaiting_parent" || initialStatus === "blocked_under_13"),
  );

  const destination = status === "parent_approved" && approvedPath ? approvedPath : nextPath;

  function apply(result: EligibilityActionResult, checking: boolean) {
    if (!result.ok) {
      setError(result.message);
      setBusy(false);
      return;
    }
    setStatus(result.status);
    if (!checking) setResumed(!signedIn && Boolean(result.resumed));
    if (result.request) setRequest(result.request);
    if (result.practiceEligible) {
      // A full navigation always reaches the server with the latest state.
      window.location.replace(
        result.status === "parent_approved" && approvedPath ? approvedPath : nextPath,
      );
      return;
    }
    if (checking && result.status === "awaiting_parent" && result.request === "sent") {
      setNotice("No approval yet. Try again after they confirm.");
    }
    setBusy(false);
  }

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      await task();
    } catch {
      setError(FAILED);
      setBusy(false);
    }
  }

  function onScreen(event: React.FormEvent) {
    event.preventDefault();
    void run(async () => {
      apply(await submitBirthScreenAction({ birthMonth: Number(month), birthYear: Number(year) }), false);
    });
  }

  function onParent(event: React.FormEvent) {
    event.preventDefault();
    void run(async () => {
      const result = await requestParentPermissionAction({
        parentEmail,
        origin: window.location.origin,
      });
      if (!result.ok) {
        setError(result.message);
        setBusy(false);
        return;
      }
      if (result.alreadyApproved) {
        apply(await refreshEligibilityStatusAction(), true);
        return;
      }
      setRequest("sent");
      setBusy(false);
    });
  }

  function onRefresh() {
    void run(async () => apply(await refreshEligibilityStatusAction(), true));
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

      {resumed && (status === "awaiting_parent" || status === "blocked_under_13") ? (
        <div className="mb-6">
          <EarlierRegistration kind={status === "blocked_under_13" ? "blocked" : "waiting"} />
        </div>
      ) : null}

      {isPracticeEligibleStatus(status) ? (
        <>
          <h1 className={HEADING} style={HEADING_STYLE}>
            {status === "parent_approved" ? "You’re approved" : "You’re all set"}
          </h1>
          <p role="status" className="mt-4 text-[1.0625rem] leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
            Taking you to the next step…
          </p>
          <a href={destination} className={`${PRIMARY} mt-6 self-start`}>Continue</a>
        </>
      ) : status === "used" ? (
        <>
          {accountConfirmed ? (
            <>
              <h1 className={HEADING} style={HEADING_STYLE}>You already have an account</h1>
              <p className="mt-4 text-[1.0625rem] leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
                Log in to keep going.
              </p>
              <a href="/login" className={`${PRIMARY} mt-6 mb-4 self-start`}>Log in</a>
            </>
          ) : (
            <>
              <h1 className={HEADING} style={HEADING_STYLE}>Check your email</h1>
              <p className="mt-4 text-[1.0625rem] leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
                To finish creating your account, click the link in the email we sent to your inbox.
              </p>
              <a href="/login" className="mt-4 inline-flex min-h-11 items-center self-start text-sm font-semibold text-[var(--violet)]">
                Already verified? Log in
              </a>
            </>
          )}
          <button type="button" onClick={() => setStatus("unverified")} className="min-h-11 self-start text-sm font-semibold text-[var(--violet)]">
            Start a different account
          </button>
        </>
      ) : status === "unavailable" ? (
        <>
          <h1 className={HEADING} style={HEADING_STYLE}>Couldn’t check your status</h1>
          <button type="button" onClick={onRefresh} disabled={busy} className={`${PRIMARY} mt-6 self-start`}>
            {busy ? "Checking…" : "Try again"}
          </button>
        </>
      ) : status === "blocked_under_13" ? (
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
          {request === "sent" ? (
            <>
              <p className="mt-6 text-sm leading-relaxed">
                We sent a permission link. After they approve, check your status here.
                {signedIn ? "" : " Use this same browser."}
              </p>
              <button type="button" onClick={onRefresh} disabled={busy} className={`${PRIMARY} mt-4`}>
                {busy ? "Checking…" : "Check approval status"}
              </button>
              <p role="status" className="mt-3 text-sm empty:hidden">{notice}</p>
              <button
                type="button"
                onClick={() => { setRequest("none"); setNotice(""); setError(null); }}
                disabled={busy}
                className="mt-3 min-h-11 text-sm font-semibold text-[var(--violet)]"
              >
                Send a new link
              </button>
            </>
          ) : (
            <form className="mt-6 flex flex-col gap-4" onSubmit={onParent}>
              {request === "lapsed" ? (
                <p role="status" className="text-sm leading-relaxed">
                  Your last permission link isn’t active anymore. Send a new one to continue.
                </p>
              ) : null}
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
          {request === "sent" ? null : (
            <button
              type="button"
              onClick={onRefresh}
              disabled={busy}
              className="mt-4 min-h-11 text-sm font-semibold text-[var(--violet)]"
            >
              Check approval status
            </button>
          )}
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
            {status === "expired" ? "Your last age check expired. Enter it again to continue. " : ""}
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
        <p className="mt-4 text-sm text-[var(--danger)]" role="alert">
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
