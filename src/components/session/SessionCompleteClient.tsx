"use client";

import { useEffect } from "react";
import { noteFirstStardustShown } from "@/lib/gamification/firstStardust";
import { markFirstStardustSeenAction } from "@/lib/notifications/actions";
import { refreshRewardedPagesAction } from "@/lib/gamification/actions";

import { TransitionLink } from "@/components/transitions/TransitionLink";
import { ShareAchievementButton } from "@/components/session/ShareAchievementButton";
import {
  NewStreakStar,
  StardustEarned,
} from "@/components/session/SessionRewards";
import { getVoicePlanetById } from "@/lib/home/voicePlanets";
import { getPlanetPageContent } from "@/lib/planets/content";
import type { Planet } from "@/lib/prompts";

type SessionCompleteClientProps = {
  sessionId: string;
  planet: Planet;
  alreadyInJourney: boolean;
  promptText?: string | null;
  stardustEarned?: number;
  stardustBalance?: number;
  firstReward?: boolean;
  /** This page completed the session, so preloaded pages are out of date. */
  completedHere?: boolean;
};

export function SessionCompleteClient({
  sessionId,
  planet,
  alreadyInJourney,
  stardustEarned = 0,
  stardustBalance = 0,
  firstReward = false,
  completedHere = false,
}: SessionCompleteClientProps) {
  useEffect(() => {
    if (completedHere) void refreshRewardedPagesAction().catch(() => {});
  }, [completedHere]);

  useEffect(() => {
    if (!firstReward) return;
    noteFirstStardustShown();
    void markFirstStardustSeenAction().catch(() => {});
  }, [firstReward]);

  const content = getPlanetPageContent(planet);
  const accent = getVoicePlanetById(planet)?.color ?? "var(--violet)";

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-center">
      <p
        className="text-[0.6875rem] font-semibold tracking-[0.14em] uppercase"
        style={{ color: accent }}
      >
        {content.label}
      </p>
      <h1
        className="mt-3 font-[family-name:var(--font-fraunces)] text-3xl leading-tight sm:text-4xl"
        style={{
          fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550',
        }}
      >
        Session complete
      </h1>
      <p
        className="mt-4 max-w-xl text-[1.0625rem] leading-relaxed"
        style={{ color: "var(--foreground-muted)" }}
      >
        {alreadyInJourney
          ? "It’s saved to your Journey. Only you can see it."
          : "Your recording is saved. It shows up in Journey once the session is finished."}
      </p>

      {stardustEarned > 0 ? (
        <StardustEarned
          sessionId={sessionId}
          earned={stardustEarned}
          balance={stardustBalance}
          firstReward={firstReward}
        />
      ) : null}

      {/* Room for both lines on phones, so nothing moves when the star lands. */}
      <div className="mt-10 flex min-h-[4.25rem] flex-wrap content-start items-center gap-x-8 gap-y-3 sm:min-h-7">
        <div className="flex min-h-7 items-center gap-3" aria-hidden="true">
          <span
            className="inline-block size-4 rounded-full"
            style={{
              background: accent,
              boxShadow: `0 0 18px color-mix(in srgb, ${accent} 55%, transparent)`,
            }}
          />
          <span
            className="text-sm font-medium"
            style={{ color: "var(--foreground-muted)" }}
          >
            One new star in your Journey
          </span>
        </div>
        <NewStreakStar sessionId={sessionId} />
      </div>

      <ShareAchievementButton
        className="mt-10"
      />

      <div className="mt-8 flex flex-wrap gap-3">
        <TransitionLink
          href="/home"
          variant="fade"
          className="inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--violet)] px-6 py-3 text-sm font-semibold text-[var(--on-violet)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
        >
          Back to Universe
        </TransitionLink>
        <TransitionLink
          href={`/journey?planet=${planet}`}
          variant="fade"
          className="inline-flex min-h-12 items-center justify-center rounded-full px-6 py-3 text-sm font-semibold transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
          style={{
            background: "color-mix(in srgb, var(--violet) 12%, transparent)",
            color: "var(--foreground)",
          }}
        >
          See it in Journey
        </TransitionLink>
      </div>
    </div>
  );
}
