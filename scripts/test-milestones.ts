import assert from "node:assert/strict";
import { MILESTONE_ART_KEYS } from "../src/components/milestones/MilestoneBadge";
import { CELESTIAL_CATALOG } from "../src/lib/gamification/catalog";
import { buildCollection, MILESTONE_DEFINITIONS, newMilestonesFrom } from "../src/lib/gamification/collection";
import { PLANET_IDS } from "../src/lib/gamification/config";
import { evaluateCelestialDiscoveries, planetCounts } from "../src/lib/gamification/discoveries";
import { evaluateMilestones, type MetricSample } from "../src/lib/gamification/milestones";
import type { EligibleSessionLite, GamificationReveal } from "../src/lib/gamification/types";
import { ORBIT_REGION_KEYS } from "../src/lib/orbits/regions";

const sessions = Array.from({ length: 200 }, (_, i) => ({ id: String(i), planet: PLANET_IDS[i % 4], experiment_tried_at: "2026-01-01" }) as EligibleSessionLite);
const metricSamples = (["directness", "listener_clarity", "expressiveness", "thought_clarity"] as const).flatMap((metric) =>
  Array.from({ length: 8 }, (_, i) => ({ sessionId: String(i), planet: "stand", recordedAt: `2026-01-0${i + 1}`, metric, score: i < 4 ? 30 : 80 }) as MetricSample));
const ctx = { event: { type: "session_completed", sessionId: "1" } as const, eligibleSessions: sessions, experienceByPlanet: planetCounts(sessions), completedRegions: [...ORBIT_REGION_KEYS], experimentCount: 60, weeklyGoalsCompletedAllTime: 10 };
const awarded = [
  ...evaluateMilestones({ ...ctx, completedOrbitCount: 10, extra: { thoughts: 10, decorations: 10, decoratedPlanets: 4 }, existingMilestoneKeys: new Set(), metricSamples }).map((m) => m.milestoneKey),
  ...evaluateCelestialDiscoveries({ ...ctx, supabase: {} as never, userId: "u", completedOrbitProgressIds: ["p"], completedOrbitKeys: ["x"], existingRewardKeys: new Set() }).map((d) => d.rewardKey),
];
const listed = MILESTONE_DEFINITIONS.flatMap((d) => (d.rewardKey ? [d.key, d.rewardKey] : [d.key]));
assert.deepEqual([...listed].sort(), [...awarded].sort(), "page lists exactly what the system awards");
assert.ok(Object.keys(CELESTIAL_CATALOG).every((k) => listed.includes(k)));
assert.deepEqual([...MILESTONE_ART_KEYS].sort(), MILESTONE_DEFINITIONS.map((d) => d.key).sort());

const input = { byPlanet: { connect: 3, stand: 1, explore: 0, express: 0 }, experiments: 0, scenarios: 0, weeklyGoals: 0, voiceSessions: 4, thoughts: 0, decorations: 0, decoratedPlanets: 0 };
const row = (key: string) => ({ key, title: "T", body: "Saved body", unlockedAt: "2026-01-01" });
const items = buildCollection([row("four_winds"), row("skill_directness_range"), row("legacy"), row("orbit_artifact:x")], input);
const get = (k: string) => items.find((i) => i.key === k)!;
assert.ok(get("first_all_planets").unlockedAt, "paired reward counts");
assert.equal(get("first_session").unlockedAt, null, "only stored unlocks count");
assert.equal(get("reflections_25").progress?.label, "4 of 25 sessions completed");
assert.equal(get("skill_directness_range").description, "Saved body");
assert.ok(get("legacy").unlockedAt);
assert.equal(items.length, MILESTONE_DEFINITIONS.length + 1);

const reveal = (id: string, revealType: string, payload: object) => ({ id, revealType, payload, title: "x" }) as GamificationReveal;
assert.deepEqual(newMilestonesFrom([reveal("1", "milestone", { milestoneKey: "first_all_planets" }), reveal("2", "celestial_discovery", { rewardKey: "four_winds" }), reveal("3", "planet_evolution", {})]),
  [{ key: "first_all_planets", title: "All four planets", revealIds: ["1"] }]);
console.log("milestone tests passed");
