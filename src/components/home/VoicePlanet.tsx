"use client";

import type { CSSProperties } from "react";
import { TransitionLink } from "@/components/transitions/TransitionLink";
import { EvolvedPlanet } from "@/components/planets/EvolvedPlanet";
import { PlanetAmbience } from "@/components/celestial/PlanetAmbience";
import { CosmeticsOrbDecorations } from "@/components/cosmetics/CosmeticsOrbDecorations";
import type { SlotAssignment } from "@/lib/cosmetics/types";
import type { VoicePlanet } from "@/lib/home/voicePlanets";
import { voicePlanetSizePx } from "@/lib/home/voicePlanets";
import type { PlanetEvolutionLevel } from "@/lib/planets/evolution";

type VoicePlanetOrbProps = {
  planet: VoicePlanet;
  /** Evolution stage 1–5. Defaults to base. */
  level?: PlanetEvolutionLevel;
  floatDelaySec?: number;
  /** Absolute map placement (default). Gallery uses false. */
  absolute?: boolean;
  /** Replaces the tagline under the label. */
  subtitle?: string;
  /** Cosmetics the user placed on this planet */
  cosmeticAssignments?: SlotAssignment[];
};

export function VoicePlanetOrb({
  planet,
  level = 1,
  floatDelaySec = 0,
  absolute = true,
  subtitle,
  cosmeticAssignments = [],
}: VoicePlanetOrbProps) {
  const px = voicePlanetSizePx(planet.size);
  const floatDuration = 5 + (floatDelaySec % 1.6);
  const sizeCss = absolute
    ? "var(--orb-size)"
    : `clamp(4.5rem, 13vw, ${Math.min(px, 96)}px)`;
  const caption = subtitle ?? planet.tagline;
  // Both layouts go to CSS, so planets are in place from the first paint.
  const placement = {
    "--orb-x": `${planet.x}%`,
    "--orb-y": `${planet.y}%`,
    "--orb-max": `${px}px`,
    "--orb-mobile-x": `${planet.mobileX}%`,
    "--orb-mobile-y": `${planet.mobileY}%`,
  } as CSSProperties;

  return (
    <TransitionLink
      href={planet.href}
      variant="warp"
      accent={planet.color}
      data-tour={`planet-${planet.id}`}
      className={
        absolute
          ? "voice-planet voice-planet-map group absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--gold-ink)] sm:gap-2.5"
          : "voice-planet group relative z-10 flex flex-col items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--gold-ink)]"
      }
      style={absolute ? placement : undefined}
      aria-label={`${planet.label}: ${caption}`}
    >
      <span
        className="flex flex-col items-center gap-1 motion-reduce:animate-none sm:gap-1.5"
        style={{
          animation: `planet-float ${floatDuration}s ease-in-out ${floatDelaySec}s infinite`,
        }}
      >
        <span data-orb className="relative overflow-visible" style={{ width: sizeCss, height: sizeCss }}>
          <span
            className="planet-hover-glow"
            style={{ ["--planet" as string]: planet.color }}
            aria-hidden="true"
          />
          <EvolvedPlanet
            planetId={planet.id}
            level={level}
            variant={absolute ? "map" : "gallery"}
            gradientPrefix={`map-${planet.id}-L${level}`}
            style={{ width: "100%", height: "100%" }}
            className="relative z-[1] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.08] group-focus-visible:scale-[1.08]"
          />
          {absolute ? <PlanetAmbience planetId={planet.id} /> : null}
          {absolute ? (
            <CosmeticsOrbDecorations assignments={cosmeticAssignments} />
          ) : null}
        </span>

        <span
          className="text-center text-[0.625rem] font-semibold uppercase tracking-[0.12em] sm:text-xs"
          style={{ color: "var(--foreground)" }}
        >
          {planet.label}
        </span>

        {/* Taglines only on larger screens — they crowd the phone map */}
        <span
          className={
            absolute
              ? "voice-planet-tagline max-w-[10rem] text-center text-[0.625rem] leading-snug max-sm:hidden sm:max-w-[12rem] sm:text-[0.6875rem]"
              : "max-w-[7rem] text-center text-[0.625rem] leading-snug"
          }
          style={{ color: "var(--foreground-muted)" }}
        >
          {caption}
        </span>
      </span>
    </TransitionLink>
  );
}
