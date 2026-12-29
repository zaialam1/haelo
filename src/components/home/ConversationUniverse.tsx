import { CosmeticsUniverseLayer } from "@/components/cosmetics/CosmeticsUniverseLayer";
import { WeeklyConstellationGoal } from "@/components/gamification/WeeklyConstellationGoal";
import type { WeeklyVoiceProgress } from "@/lib/gamification/types";
import type { SlotAssignment } from "@/lib/cosmetics/types";
import { VOICE_PLANETS } from "@/lib/home/voicePlanets";
import type { VoicePlanetId } from "@/lib/home/voicePlanets";
import type { PlanetEvolutionLevel } from "@/lib/planets/evolution";
import { MyVoiceIntroCue } from "@/components/onboarding/MyVoiceIntroCue";
import { MyVoiceOrb } from "./MyVoiceOrb";
import { VoicePlanetOrb } from "./VoicePlanet";
import { TransitionLink } from "@/components/transitions/TransitionLink";
import { StreakSky } from "@/components/celestial/StreakSky";
import { UniverseSky } from "@/components/celestial/UniverseSky";
import { StardustChip } from "@/components/cosmetics/StardustChip";

/** Soft white orbital paths — matching the reference nebula look */
const RINGS = [
  { w: 108, h: 96 },
  { w: 92, h: 82 },
  { w: 76, h: 68 },
  { w: 60, h: 54 },
  { w: 44, h: 40 },
  { w: 28, h: 25 },
];

type ConversationUniverseProps = {
  /** Per-planet evolution stage (1–5). Defaults to base for every planet. */
  evolutionLevels?: Record<VoicePlanetId, PlanetEvolutionLevel>;
  weeklyProgress?: WeeklyVoiceProgress | null;
  showWeeklyGoal?: boolean;
  /** One-time onboarding cue when My Voice first becomes ready. */
  showMyVoiceCue?: boolean;
  cosmeticAssignments?: SlotAssignment[];
  stardustBalance?: number;
  /** Signed-in owner, for their streak stars */
  userId?: string | null;
  /** A reveal is about to open over the Universe */
  waitForReveals?: boolean;
  /** Rewards and decorations wait until the first session is done. */
  hideExtras?: boolean;
};

export function ConversationUniverse({
  evolutionLevels,
  weeklyProgress = null,
  showWeeklyGoal = false,
  showMyVoiceCue = false,
  cosmeticAssignments = [],
  stardustBalance = 0,
  userId = null,
  waitForReveals = false,
  hideExtras = false,
}: ConversationUniverseProps = {}) {
  return (
    <section
      className="absolute inset-0 overflow-hidden"
      style={{
        background: "var(--universe-map)",
      }}
      aria-label="Your Universe"
      data-tour="universe"
    >
      <UniverseSky>
        {userId ? (
          <StreakSky userId={userId} waitForReveals={waitForReveals} />
        ) : null}
      </UniverseSky>

      <div className="universe-intro pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 text-center">
        <p className="universe-welcome">
          Halo is a safe space to work on how you see yourself and how you want others to see you.
        </p>
        <p
          className="mt-1.5 text-[0.8125rem] sm:mt-2 sm:text-[0.9375rem]"
          style={{ color: "var(--foreground-muted)" }}
        >
          What would you like to work on today?
        </p>
      </div>

      <div
        className={`universe-extras pointer-events-auto absolute right-3 top-[3.85rem] z-30 flex-col items-end gap-1.5 sm:right-6 sm:top-[5.25rem] sm:gap-2 ${hideExtras ? "hidden" : "flex"}`}
      >
        <div data-tour="stardust" className="flex">
          <StardustChip balance={stardustBalance} compact />
        </div>
        <div data-tour="store" className="flex gap-1.5 sm:gap-2">
          <TransitionLink
            href="/store"
            variant="fade"
            className="universe-store-link hidden rounded-full px-2.5 py-1 text-[0.6875rem] font-semibold sm:inline-flex sm:px-3 sm:py-1.5 sm:text-[0.75rem]"
            style={{
              background: "color-mix(in srgb, var(--surface) 70%, transparent)",
              color: "var(--foreground)",
              border:
                "1px solid color-mix(in srgb, var(--violet) 20%, transparent)",
            }}
          >
            Store
          </TransitionLink>
          <TransitionLink
            href="/decorate"
            variant="fade"
            className="rounded-full px-2.5 py-1 text-[0.6875rem] font-semibold sm:px-3 sm:py-1.5 sm:text-[0.75rem]"
            style={{
              background: "color-mix(in srgb, var(--gold) 35%, var(--surface))",
              color: "var(--foreground)",
            }}
          >
            Decorate
          </TransitionLink>
        </div>
      </div>

      {showWeeklyGoal ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-[5.75rem] z-20 flex justify-center sm:bottom-[6.25rem]">
          <div
            className="rounded-full px-2.5 py-1 sm:px-3 sm:py-1.5"
            style={{
              background: "color-mix(in srgb, var(--surface) 55%, transparent)",
              border: "1px solid color-mix(in srgb, var(--gold) 22%, transparent)",
            }}
          >
            <WeeklyConstellationGoal progress={weeklyProgress} compact />
          </div>
        </div>
      ) : null}

      {/* Planet stage */}
      <div className="universe-stage">
        <CosmeticsUniverseLayer assignments={cosmeticAssignments} />

        {RINGS.map((ring, i) => (
          <div
            key={ring.w}
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[50%] border motion-safe:animate-[orbit-breathe_11s_ease-in-out_infinite]"
            style={{
              width: `${ring.w}%`,
              height: `${ring.h}%`,
              maxWidth: "min(92vw, 880px)",
              maxHeight: "min(72dvh, 760px)",
              borderColor: "rgba(255, 255, 255, 0.38)",
              borderWidth: "1px",
              animationDelay: `${i * 0.55}s`,
            }}
            aria-hidden="true"
          />
        ))}

        <div className="pointer-events-none absolute top-1/2 left-1/2 z-30 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
          <MyVoiceOrb nested />
          {showMyVoiceCue ? <MyVoiceIntroCue /> : null}
        </div>

        {VOICE_PLANETS.map((planet, index) => (
          <VoicePlanetOrb
            key={planet.id}
            planet={planet}
            level={evolutionLevels?.[planet.id] ?? 1}
            floatDelaySec={(index * 0.55) % 2.6}
            cosmeticAssignments={cosmeticAssignments.filter(
              (a) => a.planet === planet.id && a.cosmeticKey,
            )}
          />
        ))}
      </div>
    </section>
  );
}
