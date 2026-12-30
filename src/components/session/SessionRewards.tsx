"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { StardustChip } from "@/components/cosmetics/StardustChip";
import { STAR_PATH } from "@/components/celestial/StreakSky";
import { TransitionLink } from "@/components/transitions/TransitionLink";
import { firstStardustCopy } from "@/lib/gamification/firstStardust";
import { fetchStreakStats } from "@/lib/home/streakStats";
import { prefersReducedMotion } from "@/lib/motion/preferences";
import {
  burstSparkles,
  centerOf,
  firstTimeFor,
  flySparkles,
  rememberPlayed,
} from "@/lib/motion/sparkle";

/**
 * Shows what a session already earned. Rewards are credited on the server
 * before this renders; nothing here can change a balance.
 */
export function StardustEarned({
  sessionId,
  earned,
  balance,
  firstReward = false,
}: {
  firstReward?: boolean;
  sessionId: string;
  earned: number;
  balance: number;
}) {
  const fromRef = useRef<HTMLParagraphElement>(null);
  const chipRef = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const key = `halo-stardust:${sessionId}`;
    const from = fromRef.current;
    const number = chipRef.current?.querySelector<HTMLElement>("[data-balance]");
    if (!from || !number || prefersReducedMotion() || !firstTimeFor(key)) return;

    let frame = 0;
    let stopped = false;
    number.textContent = String(balance - earned);

    const start = window.setTimeout(() => {
      burstSparkles(centerOf(from), { count: 12, reach: 60 });
      void flySparkles(centerOf(from), centerOf(number)).then(() => {
        if (stopped) return;
        // Marked on landing, so an interrupted moment still gets to finish.
        rememberPlayed(key);
        const began = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - began) / 520);
          number.textContent = String(Math.round(balance - earned * (1 - t)));
          if (t < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      });
    }, 420);

    return () => {
      stopped = true;
      window.clearTimeout(start);
      cancelAnimationFrame(frame);
      number.textContent = String(balance);
    };
  }, [sessionId, earned, balance]);

  return (
    <div
      role={firstReward ? "status" : undefined}
      className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3"
      style={{
        background: "color-mix(in srgb, var(--gold) 18%, var(--surface))",
        border: "1px solid color-mix(in srgb, var(--gold) 40%, transparent)",
      }}
    >
      <p ref={fromRef} className="text-sm font-semibold">
        {firstReward ? firstStardustCopy(earned).title : `+${earned} Stardust earned`}
      </p>
      <span ref={chipRef} className="inline-flex">
        <StardustChip balance={balance} compact />
      </span>
      <TransitionLink
        href="/decorate"
        variant="fade"
        className="text-sm font-semibold underline-offset-2 hover:underline"
        style={{ color: "var(--violet)" }}
      >
        Decorate
      </TransitionLink>
    </div>
  );
}

/** Appears only after the first session of the day, when a star is earned. */
export function NewStreakStar({ sessionId }: { sessionId: string }) {
  const [star, setStar] = useState<{ days: number; animate: boolean } | null>(
    null,
  );

  useEffect(() => {
    let cancelled = false;
    void fetchStreakStats().then((stats) => {
      if (cancelled || stats.failed) return;
      if (stats.sessionsToday !== 1 || stats.streakDays < 1) return;
      const key = `halo-streak-star:${sessionId}`;
      setStar({ days: stats.streakDays, animate: firstTimeFor(key) });
      rememberPlayed(key);
    });
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  if (!star) return null;
  return (
    <div
      className="session-star flex items-center gap-3"
      data-new={star.animate ? "true" : undefined}
      role="status"
    >
      <svg
        width="28"
        height="28"
        viewBox="-14 -14 28 28"
        className="-mx-1.5 shrink-0"
        aria-hidden="true"
      >
        <circle r="12" className="session-star-ring" />
        <path d={STAR_PATH} className="session-star-shape" />
      </svg>
      <span
        className="text-sm font-medium"
        style={{ color: "var(--foreground-muted)" }}
      >
        {star.days === 1
          ? "A new star in your Universe"
          : `A new star in your Universe. ${star.days} days in a row.`}
      </span>
    </div>
  );
}
