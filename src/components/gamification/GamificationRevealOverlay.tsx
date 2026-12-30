"use client";

import { useEffect, useRef, useState } from "react";
import { firstStardustShown } from "@/lib/gamification/firstStardust";
import { markGamificationRevealsViewedAction } from "@/lib/gamification/actions";
import { markFirstStardustSeenAction } from "@/lib/notifications/actions";
import { markOnboardingMilestoneAction } from "@/lib/preferences/actions";
import {
  PlanetEvolutionScene,
  readEvolution,
} from "@/components/gamification/PlanetEvolutionScene";
import { RewardSprite } from "@/components/gamification/RewardSprite";
import type { CelestialRewardType, GamificationReveal } from "@/lib/gamification/types";

/** Fired once the last reveal is closed, so the sky can have its own moment. */
export const REVEALS_DONE_EVENT = "halo:reveals-done";

type GamificationRevealOverlayProps = {
  reveals: GamificationReveal[];
  /** First planet evolution: add a one-line explanation of planet growth. */
  explainPlanetGrowth?: boolean;
};

// Reveals already put on screen in this tab, so a stale page never shows them twice.
const shown = new Set<string>();

function unviewed(reveals: GamificationReveal[]) {
  return reveals.filter((r) => !r.viewedAt && !shown.has(r.id) && !(r.payload?.firstStardust && firstStardustShown())).slice(0, 3);
}

/**
 * Elegant one-at-a-time reveal moments.
 * No confetti, no LEVEL UP language.
 */
export function GamificationRevealOverlay({
  reveals: initial,
  explainPlanetGrowth = false,
}: GamificationRevealOverlayProps) {
  const [source, setSource] = useState(initial);
  const [queue, setQueue] = useState(() => unviewed(initial));
  // A refreshed page can bring a new list. Start again from it.
  if (source !== initial) {
    setSource(initial);
    setQueue(unviewed(initial));
  }
  const current = queue[0] ?? null;
  const growthExplained = useRef(false);

  const showGrowthExplanation =
    explainPlanetGrowth && current?.revealType === "planet_evolution";

  useEffect(() => {
    if (!showGrowthExplanation || growthExplained.current) return;
    growthExplained.current = true;
    void markOnboardingMilestoneAction("planet_growth_explained").catch(
      () => {},
    );
  }, [showGrowthExplanation]);

  useEffect(() => {
    if (!current || shown.has(current.id)) return;
    shown.add(current.id);
    // The first Stardust reward may already have been shown at the end of the session.
    const mark = current.revealType === "milestone" && current.payload?.firstStardust ? markFirstStardustSeenAction : () => markGamificationRevealsViewedAction([current.id]);
    void mark().catch(() => {});
  }, [current]);

  async function dismiss() {
    if (!current) return;
    setQueue((q) => q.slice(1));
    if (queue.length <= 1) window.dispatchEvent(new Event(REVEALS_DONE_EVENT));
    try {
      await markGamificationRevealsViewedAction([current.id]);
    } catch {
      // non-blocking
    }
  }

  if (!current) return null;

  const evolution =
    current.revealType === "planet_evolution"
      ? readEvolution(current.payload)
      : null;
  const { rewardKey, rewardType } = current.payload ?? {};

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center p-5 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gamification-reveal-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-[rgb(26_21_36_/_0.42)] motion-safe:animate-[fade-in_0.35s_ease-out]"
        aria-label="Dismiss"
        onClick={() => void dismiss()}
      />
      <div
        className="relative w-full max-w-md overflow-hidden rounded-3xl px-6 py-8 text-center shadow-[var(--shadow-soft)] motion-safe:animate-[reveal-rise_0.5s_ease-out]"
        style={{
          background:
            "linear-gradient(165deg, color-mix(in srgb, var(--violet) 18%, var(--surface)), var(--surface))",
          border: "1px solid color-mix(in srgb, var(--gold) 28%, transparent)",
        }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-60 motion-safe:animate-[reveal-glow_2.4s_ease-in-out_infinite]"
          style={{
            background:
              "radial-gradient(ellipse at 50% 20%, color-mix(in srgb, var(--gold) 28%, transparent), transparent 55%)",
          }}
          aria-hidden="true"
        />

        {evolution ? (
          <PlanetEvolutionScene
            key={current.id}
            revealId={current.id}
            evolution={evolution}
          />
        ) : null}

        {typeof rewardKey === "string" ? (
          <div className="relative mx-auto mb-5 size-28">
            <RewardSprite
              rewardKey={rewardKey}
              rewardType={rewardType as CelestialRewardType}
              planet={null}
            />
          </div>
        ) : null}

        <div className="evolution-copy">
          <p
            className="relative text-[0.6875rem] font-semibold tracking-[0.14em] uppercase"
            style={{ color: "var(--violet)" }}
          >
            {eyebrowFor(current.revealType)}
          </p>
          <h2
            id="gamification-reveal-title"
            className="relative mt-3 font-[family-name:var(--font-fraunces)] text-2xl leading-snug"
            style={{
              fontVariationSettings:
                '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550',
            }}
          >
            {current.title}
          </h2>
          {current.body ? (
            <p
              className="relative mx-auto mt-3 max-w-sm text-[0.9375rem] leading-relaxed"
              style={{ color: "var(--foreground-muted)" }}
            >
              {current.body}
            </p>
          ) : null}

          {showGrowthExplanation ? (
            <p
              className="relative mx-auto mt-3 max-w-sm text-[0.9375rem] leading-relaxed"
              style={{ color: "var(--foreground-muted)" }}
            >
              Your planets change like this as you keep practicing. No scores.
              Just more going on visually.
            </p>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => void dismiss()}
          className="relative mt-8 inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--violet)] px-6 py-2.5 text-sm font-semibold text-[var(--on-violet)]"
        >
          Continue
        </button>
      </div>
    </div>
  );
}

function eyebrowFor(type: GamificationReveal["revealType"]): string {
  switch (type) {
    case "planet_evolution":
      return "Planet evolution";
    case "weekly_goal_complete":
      return "Weekly goal";
    case "celestial_discovery":
    case "orbit_reward":
      return "New decoration";
    case "milestone":
      return "Milestone";
    case "experiment_ack":
      return "Experiment";
    default:
      return "Universe";
  }
}
