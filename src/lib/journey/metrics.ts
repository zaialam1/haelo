/**
 * Journey metric definitions: internal scores (1–100).
 *
 * These never place anything on the Journey timeline. See layout.ts.
 *
 * Scores are observational communication qualities, not grades or personality.
 * Neither scores nor levels are shown to users. My Voice and milestones read
 * them to notice patterns across sessions.
 */

import type { VoicePlanetId } from "@/lib/home/voicePlanets";

/** Current metric rubric / mapping version. Bump when score meaning changes. */
export const JOURNEY_METRICS_VERSION = "2";

/** Prompt / calibration guidance version for journeyMetrics in analysis. */
export const JOURNEY_METRICS_PROMPT_VERSION = "2";

export type JourneyMetricKey =
  | "voice_confidence"
  | "directness"
  | "listener_clarity"
  | "thought_clarity"
  | "expressiveness";

export type JourneyMetricLevel = 1 | 2 | 3 | 4 | 5;

export type JourneyMetricStatus = "scored" | "insufficient_data";

export type JourneyMetricResult = {
  metric: JourneyMetricKey;
  /** Internal only — never show in UI */
  score: number | null;
  level: JourneyMetricLevel | null;
  status: JourneyMetricStatus;
};

export type JourneyMetricsPayload = {
  metrics: JourneyMetricResult[];
  /** Rubric/mapping version at score time */
  metricsVersion: string;
  /** Prompt calibration version at score time */
  promptVersion: string;
  /** Model id used when scored */
  model: string | null;
  scoredAt: string;
};

/** Minimum transcript words before we allow a confident score. */
export const JOURNEY_METRIC_MIN_WORDS = 8;

export const JOURNEY_METRIC_KEYS: readonly JourneyMetricKey[] = [
  "voice_confidence",
  "directness",
  "listener_clarity",
  "thought_clarity",
  "expressiveness",
] as const;

const PLANET_METRIC: Record<VoicePlanetId, JourneyMetricKey> = {
  stand: "directness",
  connect: "listener_clarity",
  explore: "thought_clarity",
  express: "expressiveness",
};

/** Internal metric names, used in milestone metadata. Never shown as ratings. */
export const JOURNEY_METRIC_LABELS: Record<JourneyMetricKey, string> = {
  voice_confidence: "Message steadiness",
  directness: "Directness",
  listener_clarity: "Listener Clarity",
  thought_clarity: "Thought Clarity",
  expressiveness: "Expressiveness",
};

export function planetMetricKey(
  planet: string | null | undefined,
): JourneyMetricKey | null {
  const key = planet?.trim().toLowerCase();
  if (key === "stand" || key === "connect" || key === "explore" || key === "express") {
    return PLANET_METRIC[key];
  }
  return null;
}

/** Expected metrics for a session on a given planet (always includes voice confidence). */
export function expectedMetricsForPlanet(
  planet: string | null | undefined,
): JourneyMetricKey[] {
  const planetMetric = planetMetricKey(planet);
  if (!planetMetric) return ["voice_confidence"];
  return ["voice_confidence", planetMetric];
}

export function scoreToLevel(score: number): JourneyMetricLevel {
  if (score <= 20) return 1;
  if (score <= 40) return 2;
  if (score <= 60) return 3;
  if (score <= 80) return 4;
  return 5;
}

export function isJourneyMetricKey(value: unknown): value is JourneyMetricKey {
  return (
    typeof value === "string" &&
    (JOURNEY_METRIC_KEYS as readonly string[]).includes(value)
  );
}

export function findMetricResult(
  metrics: JourneyMetricResult[] | null | undefined,
  key: JourneyMetricKey,
): JourneyMetricResult | null {
  if (!metrics?.length) return null;
  return metrics.find((m) => m.metric === key) ?? null;
}

export function getScoredMetricValue(
  metrics: JourneyMetricResult[] | null | undefined,
  key: JourneyMetricKey,
): number | null {
  const row = findMetricResult(metrics, key);
  if (!row || row.status !== "scored" || row.score == null) return null;
  if (!Number.isFinite(row.score)) return null;
  return row.score;
}

/**
 * Orbit cluster Voice Confidence: mean of valid individual voice_confidence scores.
 * Requires enough scored responses (at least 4, or all if fewer than 4 exist).
 */
export function averageOrbitVoiceConfidence(
  scores: Array<number | null | undefined>,
): number | null {
  const valid = scores.filter(
    (s): s is number => typeof s === "number" && Number.isFinite(s) && s >= 1 && s <= 100,
  );
  if (valid.length === 0) return null;
  const required = Math.min(4, scores.length > 0 ? scores.length : 4);
  if (valid.length < required) return null;
  return Math.round(valid.reduce((sum, s) => sum + s, 0) / valid.length);
}

export function insufficientMetricResult(
  metric: JourneyMetricKey,
): JourneyMetricResult {
  return {
    metric,
    score: null,
    level: null,
    status: "insufficient_data",
  };
}

export function scoredMetricResult(
  metric: JourneyMetricKey,
  score: number,
): JourneyMetricResult {
  const clamped = Math.round(Math.min(100, Math.max(1, score)));
  return {
    metric,
    score: clamped,
    level: scoreToLevel(clamped),
    status: "scored",
  };
}
