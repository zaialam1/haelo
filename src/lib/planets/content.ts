import type { VoicePlanetId } from "@/lib/home/voicePlanets";
import type { PlanetEvolutionLevel } from "@/lib/planets/evolution";

export type PlanetRecentSession = {
  id: string;
  dateLabel: string;
  title: string;
  /** Route-ready: Journey session detail / side panel later */
  href: string;
};

export type PlanetPageContent = {
  id: VoicePlanetId;
  label: string;
  /** Hero short line */
  shortLine: string;
  tryThis: string;
  sessionCta: string;
  /** Wired to /session/[planet] */
  sessionHref: string;
  /** Empty until the user has practiced here */
  growth: string[];
  growthEmpty: string;
  /** Empty until the user has sessions */
  recentSessions: PlanetRecentSession[];
  recentEmpty: string;
  journeyHref: string;
  journeyLabel: string;
  /** Page atmosphere — subtle differentiation within the universe */
  atmosphere: "warm" | "deep" | "soft" | "spark";
};

/**
 * @deprecated Prefer PlanetEvolutionLevel + EvolvedPlanet.
 * Kept as a thin adapter for any leftover call sites.
 */
export type PlanetProgression = {
  level: PlanetEvolutionLevel;
  rings: boolean;
  moons: number;
  glow: number;
  showOrbitalDust: boolean;
};

export const PLANET_PAGES: Record<VoicePlanetId, PlanetPageContent> = {
  express: {
    id: "express",
    label: "Express",
    shortLine: "Put what you think and feel into words.",
    tryThis:
      "Someone asks why a particular song means so much to you. Explain it.",
    sessionCta: "Start Express session",
    sessionHref: "/session/express",
    growth: [],
    growthEmpty:
      "Feedback from your Express sessions will collect here.",
    recentSessions: [],
    recentEmpty: "No Express sessions yet.",
    journeyHref: "/journey?planet=express",
    journeyLabel: "See all Express sessions in Journey →",
    atmosphere: "warm",
  },
  stand: {
    id: "stand",
    label: "Stand",
    shortLine: "Trust yourself and speak up for what matters.",
    tryThis:
      "Your friends want to do something you don't want to do. Explain your decision.",
    sessionCta: "Start Stand session",
    sessionHref: "/session/stand",
    growth: [],
    growthEmpty:
      "Feedback from your Stand sessions will collect here.",
    recentSessions: [],
    recentEmpty: "No Stand sessions yet.",
    journeyHref: "/journey?planet=stand",
    journeyLabel: "See all Stand sessions in Journey →",
    atmosphere: "deep",
  },
  connect: {
    id: "connect",
    label: "Connect",
    shortLine: "Feel more comfortable connecting with others.",
    tryThis:
      "You arrive at a party where you barely know anyone. Start a conversation.",
    sessionCta: "Start Connect session",
    sessionHref: "/session/connect",
    growth: [],
    growthEmpty:
      "Feedback from your Connect sessions will collect here.",
    recentSessions: [],
    recentEmpty: "No Connect sessions yet.",
    journeyHref: "/journey?planet=connect",
    journeyLabel: "See all Connect sessions in Journey →",
    atmosphere: "soft",
  },
  explore: {
    id: "explore",
    label: "Explore",
    shortLine: "Understand yourself and the way you think.",
    tryThis:
      "You see photos of friends hanging out without you. Talk through what you might assume, and what else could explain it.",
    sessionCta: "Start Explore session",
    sessionHref: "/session/explore",
    growth: [],
    growthEmpty:
      "Feedback from your Explore sessions will collect here.",
    recentSessions: [],
    recentEmpty: "No Explore sessions yet.",
    journeyHref: "/journey?planet=explore",
    journeyLabel: "See all Explore sessions in Journey →",
    atmosphere: "spark",
  },
};

export function getPlanetPageContent(id: VoicePlanetId): PlanetPageContent {
  return PLANET_PAGES[id];
}
