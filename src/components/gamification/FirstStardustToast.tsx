"use client";

import { useEffect, useRef, useState } from "react";
import { useOptionalPageTransition } from "@/components/transitions/PageTransitionProvider";
import { noteFirstStardustShown } from "@/lib/gamification/firstStardust";
import { markFirstStardustSeenAction } from "@/lib/notifications/actions";
import { FIRST_STARDUST_EVENT, firstStardustCopy } from "@/lib/gamification/firstStardust";
import { burstSparkles, centerOf } from "@/lib/motion/sparkle";

/** Celebrates the first Stardust reward on whichever page opens next. */
export function FirstStardustToast() {
  const [amount, setAmount] = useState(0);
  const starRef = useRef<HTMLSpanElement>(null);
  // Start the countdown once the next page is visible.
  const covered = useOptionalPageTransition()?.isTransitioning ?? false;

  useEffect(() => {
    const onReward = (event: Event) => {
      setAmount((event as CustomEvent<number>).detail);
      noteFirstStardustShown();
      void markFirstStardustSeenAction().catch(() => {});
    };
    window.addEventListener(FIRST_STARDUST_EVENT, onReward);
    return () => window.removeEventListener(FIRST_STARDUST_EVENT, onReward);
  }, []);

  useEffect(() => {
    if (!amount || covered) return;
    const burst = window.setTimeout(() => {
      if (starRef.current) burstSparkles(centerOf(starRef.current), { count: 12, reach: 56 });
    }, 700);
    const hide = window.setTimeout(() => setAmount(0), 9000);
    return () => {
      window.clearTimeout(burst);
      window.clearTimeout(hide);
    };
  }, [amount, covered]);

  const copy = amount ? firstStardustCopy(amount) : null;
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[4.5rem] z-[79] flex justify-center px-3 sm:top-20">
      {copy ? (
        <div
          className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border py-3 pl-4 pr-2 shadow-[var(--shadow-soft)] motion-safe:animate-[reveal-rise_0.5s_ease-out]"
          style={{
            background: "color-mix(in srgb, var(--gold) 18%, var(--surface))",
            borderColor: "color-mix(in srgb, var(--gold) 55%, transparent)",
          }}
        >
          <span ref={starRef} aria-hidden="true" className="text-2xl leading-none" style={{ color: "var(--violet)" }}>✦</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{copy.title}</p>
            <p className="mt-0.5 text-sm leading-snug" style={{ color: "var(--foreground-muted)" }}>{copy.body}</p>
          </div>
          <button
            type="button"
            onClick={() => setAmount(0)}
            aria-label="Dismiss"
            className="-my-2 flex size-11 shrink-0 items-center justify-center rounded-full text-lg focus-visible:outline-2 focus-visible:outline-[var(--violet)]"
            style={{ color: "var(--foreground-muted)" }}
          >
            ×
          </button>
        </div>
      ) : null}
    </div>
  );
}
