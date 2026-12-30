/**
 * Count-based milestones added after the original set. The evaluator and the
 * Milestones page both read this list, so rules and progress always agree.
 */
import { PLANET_IDS, WEEKLY_VOICE_GOAL } from "@/lib/gamification/config";
import type { EligibleSessionLite, MilestoneCategory, PlanetExperienceCounts } from "@/lib/gamification/types";
import type { VoicePlanetId } from "@/lib/home/voicePlanets";
import { MY_VOICE_MIN_SESSIONS_FOR_SYNTHESIS } from "@/lib/myVoice/thresholds";

export type MilestoneCounts = {
  byPlanet: PlanetExperienceCounts;
  experiments: number;
  scenarios: number;
  weeklyGoals: number;
  /** Sessions as My Voice counts them: one per scenario question. */
  voiceSessions: number;
  thoughts: number;
  decorations: number;
  decoratedPlanets: number;
};

export type CountMilestone = {
  key: string;
  group: "start" | "planets" | "practice" | "scenarios" | "decorate";
  category: MilestoneCategory;
  title: string;
  description: string;
  requirement: string;
  target: number;
  unit: string;
  value: (c: MilestoneCounts) => number;
};

/** Same rule as selectEligibleMyVoiceSessions. */
export function countVoiceSessions(sessions: Pick<EligibleSessionLite, "id" | "source" | "orbit_question_key" | "user_orbit_progress_id">[]): number {
  return new Set(sessions.map((s) => (s.source === "orbit" ? `${s.user_orbit_progress_id ?? "none"}:${s.orbit_question_key ?? s.id}` : s.id))).size;
}

const total = (c: MilestoneCounts) => PLANET_IDS.reduce((n, id) => n + (c.byPlanet[id] ?? 0), 0);
const S = "sessions completed";

const PLANET_NAMES: Record<VoicePlanetId, [string, string, string]> = {
  connect: ["Connect", "Twin Moons", "Harbor Galaxy"],
  stand: ["Stand", "North Star", "Beacon Nebula"],
  explore: ["Explore", "Far Horizon", "Wayfinder Galaxy"],
  express: ["Express", "Solar Corona", "Prism Galaxy"],
};

export const COUNT_MILESTONES: readonly CountMilestone[] = [
  { key: "my_voice_unlocked", group: "start", category: "exploration", title: "My Voice unlocked", description: "Enough answers for Halo to start looking across them.", requirement: `Complete ${MY_VOICE_MIN_SESSIONS_FOR_SYNTHESIS} sessions to open My Voice.`, target: MY_VOICE_MIN_SESSIONS_FOR_SYNTHESIS, unit: S, value: (c) => c.voiceSessions },
  { key: "first_thought", group: "start", category: "behavior", title: "A thought in writing", description: "Something you noticed, written down after a session.", requirement: "Add a written thought to 1 session.", target: 1, unit: "thoughts written", value: (c) => c.thoughts },

  { key: "all_planets_5", group: "planets", category: "exploration", title: "Balanced sky", description: "Time spent in every corner of your Universe.", requirement: "Complete 5 sessions on each planet.", target: 4, unit: "planets with 5 sessions", value: (c) => PLANET_IDS.filter((id) => c.byPlanet[id] >= 5).length },
  ...[25, 50].flatMap((n, i) => PLANET_IDS.map((id): CountMilestone => ({
    key: `${id}_${n}`, group: "planets", category: "exploration", title: PLANET_NAMES[id][i + 1]!,
    description: `${n} sessions on ${PLANET_NAMES[id][0]}.`, requirement: `Complete ${n} ${PLANET_NAMES[id][0]} sessions.`,
    target: n, unit: S, value: (c) => c.byPlanet[id] ?? 0,
  }))),

  ...([[10, "Ten answers across your Universe."], [100, "One hundred answers across your Universe."], [200, "Two hundred answers across your Universe."]] as const).map(([n, d]): CountMilestone => ({
    key: `reflections_${n}`, group: "practice", category: "exploration", title: `${n} sessions`, description: d, requirement: `Complete ${n} sessions.`, target: n, unit: S, value: total,
  })),
  { key: "experiments_10", group: "practice", category: "behavior", title: "Ten experiments", description: "Ten times you tried saying something another way.", requirement: "Try 10 experiments from your feedback.", target: 10, unit: "experiments tried", value: (c) => c.experiments },
  { key: "thoughts_10", group: "practice", category: "behavior", title: "Ten written thoughts", description: "A small record of what you’ve noticed along the way.", requirement: "Add a written thought to 10 sessions.", target: 10, unit: "thoughts written", value: (c) => c.thoughts },
  { key: "weekly_goal_x10", group: "practice", category: "behavior", title: "Ten weekly goals", description: "Ten weeks with a bit more practice, in any order.", requirement: `Reach the weekly goal of ${WEEKLY_VOICE_GOAL} sessions in any 10 weeks.`, target: 10, unit: "weekly goals reached", value: (c) => c.weeklyGoals },

  ...([[5, "Five scenarios", "Five real-life situations worked through."], [10, "Ten scenarios", "Ten real-life situations worked through."]] as const).map(([n, t, d]): CountMilestone => ({
    key: `scenarios_${n}`, group: "scenarios", category: "exploration", title: t, description: d, requirement: `Complete ${n} guided scenarios.`, target: n, unit: "scenarios completed", value: (c) => c.scenarios,
  })),

  { key: "decorations_1", group: "decorate", category: "behavior", title: "First decoration", description: "The first thing you added to your Universe.", requirement: "Place 1 decoration.", target: 1, unit: "decorations placed", value: (c) => c.decorations },
  { key: "decorations_5", group: "decorate", category: "behavior", title: "Five decorations", description: "Your Universe is starting to look like yours.", requirement: "Have 5 decorations placed at once.", target: 5, unit: "decorations placed", value: (c) => c.decorations },
  { key: "decorations_10", group: "decorate", category: "behavior", title: "Ten decorations", description: "A Universe full of things you picked.", requirement: "Have 10 decorations placed at once.", target: 10, unit: "decorations placed", value: (c) => c.decorations },
  { key: "decorated_all_planets", group: "decorate", category: "behavior", title: "Dressed-up planets", description: "Something for each of your four planets.", requirement: "Have a decoration on each planet at the same time.", target: 4, unit: "planets decorated", value: (c) => c.decoratedPlanets },
];
