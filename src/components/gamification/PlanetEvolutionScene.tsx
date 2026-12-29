"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { EvolvedPlanet } from "@/components/planets/EvolvedPlanet";
import { getVoicePlanetById, type VoicePlanetId } from "@/lib/home/voicePlanets";
import type { PlanetEvolutionLevel } from "@/lib/planets/evolution";

type Evolution = {
  planet: VoicePlanetId;
  stage: PlanetEvolutionLevel;
  previousStage: PlanetEvolutionLevel;
};

/** Reads the stored payload without trusting its shape. */
export function readEvolution(payload: unknown): Evolution | null {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as Record<string, unknown>;
  const stage = Number(p.stage);
  const planet = getVoicePlanetById(String(p.planet));
  if (!planet || !(stage >= 1 && stage <= 5)) return null;
  const previous = Number(p.previousStage);
  return {
    planet: planet.id,
    stage: stage as PlanetEvolutionLevel,
    previousStage: (previous >= 1 && previous < stage
      ? previous
      : Math.max(1, stage - 1)) as PlanetEvolutionLevel,
  };
}

function playedKey(revealId: string) {
  return `halo-evolution:${revealId}`;
}

function alreadyPlayed(revealId: string) {
  try {
    return localStorage.getItem(playedKey(revealId)) !== null;
  } catch {
    return false;
  }
}

/**
 * The old planet brightens, a halo opens, and the new one takes its place.
 * Plays once per evolution. Afterwards it simply shows the new planet.
 */
export function PlanetEvolutionScene({
  revealId,
  evolution,
}: {
  revealId: string;
  evolution: Evolution;
}) {
  const [still] = useState(() => alreadyPlayed(revealId));
  const color = getVoicePlanetById(evolution.planet)?.color ?? "#5B4B8A";

  useEffect(() => {
    if (still) return;
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem(playedKey(revealId), "1");
      } catch {
        // Private browsing: it may play again until dismissed.
      }
    }, 1200);
    return () => window.clearTimeout(t);
  }, [revealId, still]);

  return (
    <div
      className="evolution-scene"
      data-still={still ? "true" : undefined}
      style={{ "--planet": color } as CSSProperties}
      aria-hidden="true"
    >
      <span className="evolution-light" />
      <span className="evolution-halo" />
      <span className="evolution-halo evolution-halo--late" />
      <span className="evolution-planet evolution-planet--before">
        <EvolvedPlanet
          planetId={evolution.planet}
          level={evolution.previousStage}
          variant="gallery"
          gradientPrefix="evo-before"
          style={{ width: "100%", height: "100%" }}
        />
      </span>
      <span className="evolution-planet evolution-planet--after">
        <EvolvedPlanet
          planetId={evolution.planet}
          level={evolution.stage}
          variant="gallery"
          gradientPrefix="evo-after"
          style={{ width: "100%", height: "100%" }}
        />
      </span>
      {Array.from({ length: 10 }, (_, i) => (
        <span
          key={i}
          className="evolution-orbit"
          style={
            {
              "--angle": `${i * 36}deg`,
              "--radius": `${84 + (i % 3) * 12}px`,
              "--late": `${(i % 5) * 70}ms`,
            } as CSSProperties
          }
        >
          <i />
        </span>
      ))}
    </div>
  );
}
