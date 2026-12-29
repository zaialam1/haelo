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
  tryThisId?: string | null;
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
    shortLine:
      "Become more comfortable communicating your thoughts, ideas, and emotions with clarity and confidence.",
    tryThis:
      "A friend asks what made you smile today. Tell them about one small moment and why it stood out.",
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
    shortLine:
      "Develop the confidence to express your opinions, establish boundaries, and speak up for what matters to you.",
    tryThis:
      "A friend borrows your pencil and forgets to return it. What would you say to get it back?",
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
    shortLine:
      "Build social confidence by exploring how you start conversations, form relationships, and navigate everyday interactions.",
    tryThis:
      "You arrive at a club meeting where you don't know anyone. What might you say to start a conversation with someone nearby?",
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
    shortLine:
      "Build self-awareness by reflecting on your values, experiences, identity, and aspirations.",
    tryThis:
      "You have an unexpected afternoon free from schoolwork and activities. How would you decide what to do with it?",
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
