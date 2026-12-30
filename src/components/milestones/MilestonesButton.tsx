"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { MilestoneBadge, MilestonesIcon } from "@/components/milestones/MilestoneBadge";
import { useOptionalPageTransition } from "@/components/transitions/PageTransitionProvider";
import { TransitionLink } from "@/components/transitions/TransitionLink";
import { markGamificationRevealsViewedAction } from "@/lib/gamification/actions";
import type { NewMilestone } from "@/lib/gamification/collection";
import { burstSparkles, centerOf, firstTimeFor, rememberPlayed } from "@/lib/motion/sparkle";
import { readTourSnapshot, subscribeTour } from "@/lib/onboarding/productTour";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]";

export function MilestonesButton({ fresh = [], wait = false, hidden = false }: { fresh?: NewMilestone[]; wait?: boolean; hidden?: boolean }) {
  const [waiting, setWaiting] = useState(wait);
  const [open, setOpen] = useState(false);
  const [items] = useState(fresh);
  const linkRef = useRef<HTMLAnchorElement>(null);
  const touring = useSyncExternalStore(subscribeTour, () => readTourSnapshot() != null, () => true);
  const covered = useOptionalPageTransition()?.isTransitioning ?? false;

  useEffect(() => {
    if (!waiting) return;
    const done = () => setWaiting(false);
    window.addEventListener("halo:reveals-done", done);
    return () => window.removeEventListener("halo:reveals-done", done);
  }, [waiting]);

  const ready = items.length > 0 && !waiting && !touring && !covered;
  useEffect(() => {
    if (!ready) return;
    const key = `halo-milestones:${items.map((i) => i.key).join(",")}`;
    const t = window.setTimeout(() => {
      if (!firstTimeFor(key)) return;
      rememberPlayed(key);
      setOpen(true);
      if (linkRef.current) burstSparkles(centerOf(linkRef.current), { count: 10, reach: 44 });
      const ids = items.flatMap((i) => i.revealIds);
      if (ids.length) void markGamificationRevealsViewedAction(ids).catch(() => {});
    }, 900);
    return () => window.clearTimeout(t);
  }, [ready, items]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => setOpen(false), 10000);
    return () => window.clearTimeout(t);
  }, [open]);

  const first = items[0];
  return (
    <>
      <TransitionLink
        ref={linkRef}
        href="/milestones"
        variant="fade"
        data-tour="util-milestones"
        aria-label="Milestones"
        title="Milestones"
        className={`home-utility-btn relative flex size-10 items-center justify-center rounded-full transition-transform hover:scale-105 sm:size-12 ${open ? "myvoice-intro-pulse" : ""} ${FOCUS}`}
        style={{
          background: "color-mix(in srgb, var(--surface) 78%, transparent)",
          border: "1px solid color-mix(in srgb, var(--violet) 18%, transparent)",
          boxShadow: "var(--shadow-soft)",
          color: "var(--violet)",
        }}
      >
        <MilestonesIcon />
        {open ? <span aria-hidden="true" className="absolute right-0.5 top-0.5 size-2.5 rounded-full bg-[var(--gold)]" /> : null}
      </TransitionLink>
      <div role="status" className="fixed inset-x-3 bottom-[8.25rem] z-50 sm:right-auto sm:bottom-24 sm:left-5 sm:w-80">
        {open && first && !hidden && !touring ? (
          <div
            data-milestone-toast
            className="mx-auto flex max-w-sm items-center gap-1 rounded-2xl border p-2 shadow-[var(--shadow-soft)] motion-safe:animate-[reveal-rise_0.5s_ease-out]"
            style={{ background: "color-mix(in srgb, var(--gold) 16%, var(--surface))", borderColor: "color-mix(in srgb, var(--gold) 60%, transparent)" }}
          >
            <TransitionLink href="/milestones" variant="fade" className={`flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 ${FOCUS}`}>
              <MilestoneBadge id={first.key} className="size-12" />
              <span className="min-w-0">
                <span className="block text-xs font-semibold" style={{ color: "var(--violet)" }}>
                  {items.length > 1 ? `${items.length} new milestones` : "New milestone"}
                </span>
                <span className="block text-sm font-semibold leading-snug">
                  {first.title}{items.length > 1 ? ` and ${items.length - 1} more` : ""}
                </span>
              </span>
            </TransitionLink>
            <button type="button" aria-label="Dismiss" onClick={() => setOpen(false)} className={`flex size-11 shrink-0 items-center justify-center rounded-full text-lg ${FOCUS}`} style={{ color: "var(--foreground-muted)" }}>×</button>
          </div>
        ) : null}
      </div>
    </>
  );
}
