"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { noteFirstStardustShown } from "@/lib/gamification/firstStardust";
import { markFirstStardustSeenAction } from "@/lib/notifications/actions";
import { markOnboardingMilestoneAction } from "@/lib/preferences/actions";
import { trackEvent } from "@/lib/analytics/track";
import { firstStardustCopy } from "@/lib/gamification/firstStardust";
import { burstSparkles, centerOf } from "@/lib/motion/sparkle";

/**
 * Shown once, right after the user's first completed session.
 * "You added your first star." + a path to Journey.
 */
export function FirstStarMoment({
  continueHref,
  stardust = 0,
}: {
  stardust?: number;
  /** Where "Continue" goes (the normal after-complete destination). */
  continueHref: string;
}) {
  const router = useRouter();
  const marked = useRef(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const rewardRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (stardust <= 0) return;
    noteFirstStardustShown();
    void markFirstStardustSeenAction().catch(() => {});
    const timer = window.setTimeout(() => {
      if (rewardRef.current) burstSparkles(centerOf(rewardRef.current), { count: 14, reach: 70 });
    }, 550);
    return () => window.clearTimeout(timer);
  }, [stardust]);

  useEffect(() => {
    dialogRef.current?.focus();
    if (marked.current) return;
    marked.current = true;
    void markOnboardingMilestoneAction("first_session_completed").catch(
      () => {},
    );
    trackEvent("onboarding_milestone_reached", {
      milestone: "first_session_completed",
    });
  }, []);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center p-5 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="first-star-title"
    >
      <div
        className="absolute inset-0 bg-[color-mix(in_srgb,var(--charcoal)_35%,transparent)] motion-safe:animate-[fade-in_0.35s_ease-out]"
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="relative w-full max-w-md overflow-hidden rounded-3xl px-6 py-8 text-center shadow-[var(--shadow-soft)] outline-none motion-safe:animate-[reveal-rise_0.5s_ease-out]"
        style={{
          background:
            "linear-gradient(165deg, color-mix(in srgb, var(--violet) 18%, var(--surface)), var(--surface))",
          border: "1px solid color-mix(in srgb, var(--gold) 28%, transparent)",
        }}
      >
        <span
          aria-hidden="true"
          className="text-2xl leading-none"
          style={{ color: "var(--gold-ink)" }}
        >
          ✦
        </span>
        <h2
          id="first-star-title"
          className="mt-3 font-[family-name:var(--font-fraunces)] text-2xl leading-snug"
          style={{
            fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550',
          }}
        >
          You added your first star.
        </h2>
        <p
          className="mx-auto mt-3 max-w-sm text-[0.9375rem] leading-relaxed"
          style={{ color: "var(--foreground-muted)" }}
        >
          It&apos;s saved in Journey. Tap it anytime to hear it again.
        </p>

        {stardust > 0 ? (
          <div
            role="status"
            className="mt-5 rounded-2xl border px-4 py-3"
            style={{
              background: "color-mix(in srgb, var(--gold) 20%, var(--surface))",
              borderColor: "color-mix(in srgb, var(--gold) 55%, transparent)",
            }}
          >
            <p ref={rewardRef} className="text-base font-semibold">
              <span aria-hidden="true" style={{ color: "var(--violet)" }}>✦ </span>
              {firstStardustCopy(stardust).title}
            </p>
            <p className="mt-1 text-sm leading-snug" style={{ color: "var(--foreground-muted)" }}>
              {firstStardustCopy(stardust).body}
            </p>
          </div>
        ) : null}

        <div className="mt-8 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => router.push("/journey")}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--violet)] px-6 py-2.5 text-sm font-semibold text-[var(--on-violet)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
          >
            See it in Journey
          </button>
          <button
            type="button"
            onClick={() => router.push(continueHref)}
            className="text-sm font-medium transition-opacity hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
            style={{ color: "var(--foreground-muted)" }}
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}
