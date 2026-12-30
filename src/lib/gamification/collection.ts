/**
 * View of the existing milestones for the Milestones page.
 * Nothing in this file awards anything. Unlocks come only from stored rows, which
 * processGamificationEvent writes (including its safety-flag exclusions).
 */
import { CELESTIAL_CATALOG, planetTenRewardKey, regionRewardKey } from "@/lib/gamification/catalog";
import { COUNT_MILESTONES, type MilestoneCounts } from "@/lib/gamification/countMilestones";
import { PLANET_IDS, PLANET_STAGE_THRESHOLDS, WEEKLY_VOICE_GOAL } from "@/lib/gamification/config";
import type { GamificationReveal } from "@/lib/gamification/types";
import { getVoicePlanetById, type VoicePlanetId } from "@/lib/home/voicePlanets";
import { ORBIT_REGIONS } from "@/lib/orbits/regions";
import type { OrbitRegionKey } from "@/lib/orbits/types";

export type MilestoneProgressInput = MilestoneCounts;

export type EarnedMilestone = { key: string; title: string; body: string | null; unlockedAt: string };

export type MilestoneGroupId = "start" | "planets" | "practice" | "scenarios" | "decorate" | "growth";

export const MILESTONE_GROUPS: { id: MilestoneGroupId; title: string; note?: string }[] = [
  { id: "start", title: "Firsts" },
  { id: "planets", title: "Planets" },
  { id: "practice", title: "Practice over time", note: "These add up whenever you practice. Breaks don’t reset them." },
  { id: "scenarios", title: "Scenarios" },
  { id: "decorate", title: "Decorating", note: "Once unlocked, these stay even if you rearrange." },
  { id: "growth", title: "How you speak", note: "These show up on their own when your answers shift over several sessions." },
];

type Definition = {
  key: string;
  /** Reward unlocked by the same achievement. */
  rewardKey?: string;
  group: MilestoneGroupId;
  title: string;
  description: string;
  requirement: string;
  progress?: { target: number; unit: string; value: (p: MilestoneProgressInput) => number };
};

const total = (p: MilestoneProgressInput) => PLANET_IDS.reduce((sum, id) => sum + (p.byPlanet[id] ?? 0), 0);
const sessions = (target: number, value: (p: MilestoneProgressInput) => number = total) => ({
  target,
  unit: "sessions completed",
  value,
});

const PLANET_COPY: Record<VoicePlanetId, string> = {
  connect: "For the time you’ve put into conversations with other people.",
  stand: "For the time you’ve put into speaking up.",
  explore: "For the time you’ve put into getting to know yourself.",
  express: "For the time you’ve put into saying what you think and feel.",
};

const REGION_COPY: Record<OrbitRegionKey, string> = {
  friendships_people: "You worked through a situation with friends or the people around you.",
  speaking_up: "You worked through a situation about boundaries or disagreement.",
  figuring_things_out: "You worked through a decision or a change.",
  putting_yourself_out_there: "You worked through taking a chance on something.",
  life_in_a_digital_world: "You worked through a situation about life online.",
};

const ORIGINAL: readonly Definition[] = [
  { key: "first_session", group: "start", title: "First session", description: "Your first answer, said out loud.", requirement: "Complete 1 session." },
  { key: "first_experiment", rewardKey: "experiment_spark", group: "start", title: "First experiment", description: "A second take on the same question, said a different way.", requirement: "Try an experiment suggested in your feedback." },
  { key: "first_orbit", rewardKey: "first_orbit_moon", group: "start", title: "First scenario", description: "One real-life situation, worked through from start to finish.", requirement: "Complete 1 guided scenario." },

  { key: "first_evolution_bloom", group: "planets", title: CELESTIAL_CATALOG.first_evolution_bloom!.title, description: "The first time one of your planets changed.", requirement: `Complete ${PLANET_STAGE_THRESHOLDS[2]} sessions on any one planet.`, progress: sessions(PLANET_STAGE_THRESHOLDS[2], (p) => Math.max(...PLANET_IDS.map((id) => p.byPlanet[id] ?? 0))) },
  { key: "first_all_planets", rewardKey: "four_winds", group: "planets", title: "All four planets", description: "A visit to Connect, Stand, Explore, and Express.", requirement: "Complete 1 session on each planet.", progress: { target: 4, unit: "planets visited", value: (p) => PLANET_IDS.filter((id) => p.byPlanet[id] > 0).length } },
  ...PLANET_IDS.map((id): Definition => {
    const label = getVoicePlanetById(id)?.label ?? id;
    const key = planetTenRewardKey(id);
    return { key, group: "planets", title: CELESTIAL_CATALOG[key]!.title, description: PLANET_COPY[id], requirement: `Complete 10 ${label} sessions.`, progress: sessions(10, (p) => p.byPlanet[id] ?? 0) };
  }),

  { key: "experiments_5", group: "practice", title: "Five experiments", description: "Five times you tried saying something another way.", requirement: "Try 5 experiments from your feedback.", progress: { target: 5, unit: "experiments tried", value: (p) => p.experiments } },
  { key: "weekly_goal_x3", rewardKey: "weekly_triad", group: "practice", title: "Three weekly goals", description: "Three weeks with a bit more practice. They don’t have to be in a row.", requirement: `Reach the weekly goal of ${WEEKLY_VOICE_GOAL} sessions in any 3 weeks.`, progress: { target: 3, unit: "weekly goals reached", value: (p) => p.weeklyGoals } },
  { key: "reflections_25", rewardKey: "voice_25", group: "practice", title: "25 sessions", description: "Twenty-five answers across your Universe.", requirement: "Complete 25 sessions.", progress: sessions(25) },
  { key: "reflections_50", rewardKey: "voice_50", group: "practice", title: "50 sessions", description: "Fifty answers across your Universe.", requirement: "Complete 50 sessions.", progress: sessions(50) },

  ...ORBIT_REGIONS.map((r): Definition => ({
    key: `first_orbit_region:${r.key}`,
    rewardKey: CELESTIAL_CATALOG[regionRewardKey(r.key)] ? regionRewardKey(r.key) : undefined,
    group: "scenarios",
    title: r.title,
    description: REGION_COPY[r.key],
    requirement: `Complete 1 scenario in ${r.title}.`,
  })),

  { key: "skill_directness_range", group: "growth", title: "More direct", description: "Getting to the point sooner.", requirement: "Unlocks when your recent answers are more direct than your earlier ones." },
  { key: "skill_listener_clarity_range", group: "growth", title: "Easier to follow", description: "Answers someone else can follow more easily.", requirement: "Unlocks when your recent Connect answers are easier to follow than your earlier ones." },
  { key: "skill_expressiveness_range", group: "growth", title: "More specific", description: "More concrete detail in what you say.", requirement: "Unlocks when your recent Express answers use more detail than your earlier ones." },
  { key: "skill_thought_clarity_range", group: "growth", title: "Clearer thinking out loud", description: "Spelling out what you’re figuring out.", requirement: "Unlocks when your recent Explore answers are clearer than your earlier ones." },
];

const ADDED: Definition[] = COUNT_MILESTONES.map((m) => ({
  key: m.key, group: m.group, title: m.title, description: m.description, requirement: m.requirement,
  progress: m.target > 1 ? { target: m.target, unit: m.unit, value: m.value } : undefined,
}));
const series = (d: Definition) => d.key.replace(/_x?\d+$/, "");
// Slot each new step next to its relatives, lowest first.
export const MILESTONE_DEFINITIONS: readonly Definition[] = ADDED.reduce<Definition[]>((list, d) => {
  const same = list.map((o, i) => (series(o) === series(d) ? i : -1)).filter((i) => i >= 0);
  if (!same.length) return [...list, d];
  const after = same.find((i) => (list[i]!.progress?.target ?? 0) > (d.progress?.target ?? 0));
  list.splice(after ?? same[same.length - 1]! + 1, 0, d);
  return list;
}, [...ORIGINAL]);

const BY_KEY = new Map<string, Definition>();
for (const d of MILESTONE_DEFINITIONS) {
  BY_KEY.set(d.key, d);
  if (d.rewardKey) BY_KEY.set(d.rewardKey, d);
}

export type CollectionItem = {
  key: string;
  group: MilestoneGroupId;
  title: string;
  description: string;
  requirement: string;
  unlockedAt: string | null;
  progress: { value: number; target: number; label: string } | null;
};

export function buildCollection(earned: EarnedMilestone[], input: MilestoneProgressInput): CollectionItem[] {
  const owned = new Map(earned.map((e) => [e.key, e]));
  const items = MILESTONE_DEFINITIONS.map((d): CollectionItem => {
    const row = owned.get(d.key) ?? (d.rewardKey ? owned.get(d.rewardKey) : undefined);
    let progress: CollectionItem["progress"] = null;
    if (d.progress && !row) {
      const value = Math.min(d.progress.value(input), d.progress.target);
      progress = { value, target: d.progress.target, label: `${value} of ${d.progress.target} ${d.progress.unit}` };
    }
    return {
      key: d.key,
      group: d.group,
      title: d.title,
      // Keep the personal wording saved for skill milestones.
      description: row?.body && d.group === "growth" ? row.body : d.description,
      requirement: d.requirement,
      unlockedAt: row?.unlockedAt ?? null,
      progress,
    };
  });
  // Anything earned under an older key stays visible.
  for (const e of earned) {
    if (BY_KEY.has(e.key) || e.key.startsWith("orbit_artifact:")) continue;
    items.push({ key: e.key, group: "practice", title: e.title, description: e.body ?? "", requirement: "Earned earlier in Halo.", unlockedAt: e.unlockedAt, progress: null });
  }
  return items;
}

export type NewMilestone = { key: string; title: string; revealIds: string[] };

/** Milestones announced by pending reveals, one entry per achievement. */
export function newMilestonesFrom(reveals: GamificationReveal[]): NewMilestone[] {
  const out = new Map<string, NewMilestone>();
  for (const r of reveals) {
    const raw = r.revealType === "milestone" ? r.payload.milestoneKey : r.revealType === "celestial_discovery" ? r.payload.rewardKey : null;
    if (typeof raw !== "string") continue;
    const d = BY_KEY.get(raw);
    const key = d?.key ?? raw;
    const entry = out.get(key) ?? { key, title: d?.title ?? r.title, revealIds: [] };
    if (r.revealType === "milestone" && !r.payload.firstStardust) entry.revealIds.push(r.id);
    out.set(key, entry);
  }
  return [...out.values()];
}
