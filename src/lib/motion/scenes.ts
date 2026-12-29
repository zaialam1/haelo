import {
  getVoicePlanetById,
  type VoicePlanet,
} from "@/lib/home/voicePlanets";

/**
 * fade    plain veil
 * warp    Universe to planet zoom
 * return  planet to Universe, the same zoom in reverse
 * dive    into a recording
 * soft    planet-tinted veil for steps that belong together
 * align   two lights meeting, for the retake comparison
 */
export type TransitionVariant =
  | "fade"
  | "warp"
  | "return"
  | "dive"
  | "soft"
  | "align";

/** How long each scene takes to clear once the new page is on screen. */
export const ENTER_MS: Record<TransitionVariant, number> = {
  fade: 320,
  warp: 720,
  return: 720,
  dive: 620,
  soft: 440,
  align: 620,
};

export type TransitionScene = {
  variant: TransitionVariant;
  accent?: string;
  /** Viewport %, only when the scene needs a fixed point */
  originX?: number;
  originY?: number;
};

function pathOf(href: string) {
  return href.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
}

function planetIn(path: string): VoicePlanet | undefined {
  const parts = path.split("/").filter(Boolean);
  const session = parts.indexOf("session");
  if (session >= 0) return getVoicePlanetById(parts[session + 1] ?? "");
  return parts.length === 1 ? getVoicePlanetById(parts[0]) : undefined;
}

function isRecording(path: string) {
  return /^(\/try)?\/session\/[^/]+$/.test(path) || path === "/practice";
}

/**
 * Picks the scene for a pair of routes. A scene the caller asked for by name
 * always wins; "fade" is the default and can be upgraded.
 */
export function resolveScene(
  from: string,
  to: string,
  requested: TransitionVariant,
  { compact = false }: { compact?: boolean } = {},
): TransitionScene {
  if (requested !== "fade") return { variant: requested };

  const start = pathOf(from);
  const end = pathOf(to);
  const planet = planetIn(end) ?? planetIn(start);
  const accent = planet?.color;

  if (end === "/home" && planet) {
    return {
      variant: "return",
      accent,
      originX: compact ? planet.mobileX : planet.x,
      originY: compact ? planet.mobileY : planet.y,
    };
  }
  if (isRecording(end)) return { variant: "dive", accent };
  if (/\/session\/.+\/compare$/.test(end)) return { variant: "align", accent };
  if (/\/session\//.test(end) || /^\/orbits\//.test(end) || planet) {
    return { variant: "soft", accent };
  }
  return { variant: "fade" };
}
