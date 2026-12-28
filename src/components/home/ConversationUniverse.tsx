import { CelestialDecorations } from "@/components/gamification/CelestialDecorations";
import { CosmeticsUniverseLayer } from "@/components/cosmetics/CosmeticsUniverseLayer";
import { WeeklyConstellationGoal } from "@/components/gamification/WeeklyConstellationGoal";
import type {
  UserCelestialReward,
  WeeklyVoiceProgress,
} from "@/lib/gamification/types";
import type { SlotAssignment } from "@/lib/cosmetics/types";
import { VOICE_PLANETS } from "@/lib/home/voicePlanets";
import type { VoicePlanetId } from "@/lib/home/voicePlanets";
import type { PlanetEvolutionLevel } from "@/lib/planets/evolution";
import { MyVoiceIntroCue } from "@/components/onboarding/MyVoiceIntroCue";
import { MyVoiceOrb } from "./MyVoiceOrb";
import { VoicePlanetOrb } from "./VoicePlanet";
import { TransitionLink } from "@/components/transitions/TransitionLink";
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
  celestialRewards?: UserCelestialReward[];
  weeklyProgress?: WeeklyVoiceProgress | null;
  showWeeklyGoal?: boolean;
  /** One-time onboarding cue when My Voice first becomes ready. */
  showMyVoiceCue?: boolean;
  cosmeticAssignments?: SlotAssignment[];
  stardustBalance?: number;
};

export function ConversationUniverse({
  evolutionLevels,
  celestialRewards = [],
  weeklyProgress = null,
  showWeeklyGoal = false,
  showMyVoiceCue = false,
  cosmeticAssignments = [],
  stardustBalance = 0,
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
      {/* Tiny white stars */}
      <div
        className="universe-nebula-stars pointer-events-none absolute inset-0"
        aria-hidden="true"
      />

      {/* Soft haze */}
      <div
        className="universe-nebula-haze pointer-events-none absolute inset-0"
        aria-hidden="true"
      />

      <CelestialDecorations rewards={celestialRewards} />

      <p
        className="pointer-events-none absolute left-1/2 top-[7.35rem] z-20 w-[min(18rem,calc(100vw-7.5rem))] -translate-x-1/2 text-center text-[0.8125rem] sm:top-[9.85rem] sm:w-auto"
        style={{ color: "var(--foreground-muted)" }}
      >
        What would you like to work on today?
      </p>

      <div className="pointer-events-auto absolute right-3 top-[3.85rem] z-30 flex flex-col items-end gap-1.5 sm:right-6 sm:top-[5.25rem] sm:gap-2">
        <StardustChip balance={stardustBalance} compact />
        <div className="flex gap-1.5 sm:gap-2">
          <TransitionLink
            href="/store"
            variant="fade"
            className="hidden rounded-full px-3 py-1.5 text-[0.75rem] font-semibold sm:inline-flex"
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
        <div className="pointer-events-none absolute inset-x-0 bottom-[9.25rem] z-20 flex justify-center sm:bottom-[6.25rem]">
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

      {/* Delicate constellation lines */}
      <svg
        className="universe-nebula-constellations pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <g
          fill="none"
          stroke="rgba(255,255,255,0.55)"
          strokeWidth="0.12"
          strokeLinecap="round"
        >
          <path d="M8 18 L14 12 L21 16 L17 23" />
          <path d="M78 11 L85 15 L91 10 L87 21" />
          <path d="M6 72 L12 78 L9 87 L18 83" />
          <path d="M82 74 L90 69 L95 78 L88 84" />
          <path d="M4 42 L10 38 L15 44" />
          <path d="M92 40 L97 47 L91 52" />
          <path d="M48 8 L54 12 L50 18" />
          <path d="M30 90 L36 86 L42 91" />
        </g>
        <g fill="rgba(255,255,255,0.7)">
          <circle cx="8" cy="18" r="0.28" />
          <circle cx="14" cy="12" r="0.38" />
          <circle cx="21" cy="16" r="0.25" />
          <circle cx="17" cy="23" r="0.28" />
          <circle cx="78" cy="11" r="0.28" />
          <circle cx="85" cy="15" r="0.36" />
          <circle cx="91" cy="10" r="0.24" />
          <circle cx="87" cy="21" r="0.28" />
          <circle cx="6" cy="72" r="0.26" />
          <circle cx="12" cy="78" r="0.34" />
          <circle cx="9" cy="87" r="0.24" />
          <circle cx="18" cy="83" r="0.28" />
          <circle cx="82" cy="74" r="0.26" />
          <circle cx="90" cy="69" r="0.36" />
          <circle cx="95" cy="78" r="0.24" />
          <circle cx="88" cy="84" r="0.28" />
          <circle cx="4" cy="42" r="0.22" />
          <circle cx="10" cy="38" r="0.3" />
          <circle cx="15" cy="44" r="0.22" />
          <circle cx="92" cy="40" r="0.24" />
          <circle cx="97" cy="47" r="0.32" />
          <circle cx="91" cy="52" r="0.22" />
          <circle cx="48" cy="8" r="0.24" />
          <circle cx="54" cy="12" r="0.3" />
          <circle cx="50" cy="18" r="0.22" />
          <circle cx="30" cy="90" r="0.24" />
          <circle cx="36" cy="86" r="0.3" />
          <circle cx="42" cy="91" r="0.22" />
        </g>
      </svg>

      {/* Planet stage — decorations share this coordinate space with orbs */}
      <div className="absolute inset-x-0 top-[8.85rem] bottom-[7.5rem] sm:top-[11.35rem] sm:bottom-24">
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
