import type { DisplayLevel, Planet } from "./types";

export type PlanetLevelTheme = {
  title: string;
  description: string;
};

/** Approved practice themes for each planet level. */
export const PLANET_LEVEL_THEMES: Record<
  Planet,
  Record<DisplayLevel, PlanetLevelTheme>
> = {
  express: {
    1: {
      title: "Finding words",
      description: "Low-pressure opportunities to express preferences, observations, and everyday experiences.",
    },
    2: {
      title: "Making meaning",
      description: "Connecting experiences to what matters, articulating opinions, and communicating with more detail.",
    },
    3: {
      title: "Expressing yourself honestly",
      description: "Explaining more nuanced experiences without requiring vulnerability or personal disclosures.",
    },
    4: {
      title: "Speaking with purpose",
      description: "Communicating nuanced ideas, values, and experiences in more challenging contexts.",
    },
    5: {
      title: "Owning your voice",
      description: "Expressing complex ideas and meaningful experiences with clarity, authenticity, and choice.",
    },
  },
  stand: {
    1: {
      title: "Speaking up in everyday moments",
      description: "Speaking up in everyday moments",
    },
    2: {
      title: "Boundaries and everyday confidence",
      description: "Boundaries and everyday confidence",
    },
    3: {
      title: "Advocating for yourself",
      description: "Advocating for yourself",
    },
    4: {
      title: "Standing firm and owning your decisions",
      description: "Standing firm and owning your decisions",
    },
    5: {
      title: "Speaking up on global issues",
      description: "Speaking up on global issues",
    },
  },
  connect: {
    1: {
      title: "Starting conversations and finding common ground",
      description: "Starting conversations and finding common ground",
    },
    2: {
      title: "Listening, empathy, and showing care",
      description: "Listening, empathy, and showing care",
    },
    3: {
      title: "Friendship, belonging, and online connection",
      description: "Friendship, belonging, and online connection",
    },
    4: {
      title: "Misunderstandings, difficult conversations, and repair",
      description: "Misunderstandings, difficult conversations, and repair",
    },
    5: {
      title: "Meaningful relationships and building community",
      description: "Meaningful relationships and building community",
    },
  },
  explore: {
    1: {
      title: "Noticing what matters to you",
      description: "Noticing what matters to you",
    },
    2: {
      title: "Identity, interests, and personal values",
      description: "Identity, interests, and personal values",
    },
    3: {
      title: "Digital well-being, comparison, and self-image",
      description: "Digital well-being, comparison, and self-image",
    },
    4: {
      title: "Navigating uncertainty, decisions, and change",
      description: "Navigating uncertainty, decisions, and change",
    },
    5: {
      title: "Purpose, growth, and shaping your future",
      description: "Purpose, growth, and shaping your future",
    },
  },
};

export function getPlanetLevelTheme(
  planet: Planet,
  level: DisplayLevel,
): PlanetLevelTheme {
  return PLANET_LEVEL_THEMES[planet][level];
}
