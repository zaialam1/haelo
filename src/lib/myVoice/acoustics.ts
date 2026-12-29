/**
 * Comparable acoustic evidence for optional My Voice speaking insights.
 * Numbers stay internal. The model sees qualitative notes only.
 */

import { validateAcousticMetrics } from "@/lib/audio/validateAcousticMetrics";
import type { AcousticMetrics } from "@/lib/sessions/analysisInput";
import type { MyVoiceAcousticEvidence, MyVoiceTrendDirection } from "./types";

export type TimedAcousticSample = {
  recordedAt: string;
  metrics: unknown;
};

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1]! + sorted[mid]!) / 2;
  }
  return sorted[mid]!;
}

function directionFor(
  earlier: number[],
  recent: number[],
): MyVoiceTrendDirection {
  const earlierMed = median(earlier);
  const recentMed = median(recent);
  if (earlierMed == null || recentMed == null) return "insufficient";
  const delta = recentMed - earlierMed;
  const scale = Math.max(Math.abs(earlierMed), Math.abs(recentMed));
  if (scale === 0) return "stable";
  if (Math.abs(delta) < scale * 0.18) return "stable";
  return delta > 0 ? "rising" : "falling";
}

function usableMetrics(raw: unknown): Extract<AcousticMetrics, { available: true }> | null {
  const metrics = validateAcousticMetrics(raw);
  if (!metrics.available) return null;
  if (metrics.quality === "low") return null;
  return metrics;
}

function noteFor(
  label: string,
  direction: MyVoiceTrendDirection,
): string | null {
  if (direction === "insufficient") return null;
  if (direction === "stable") {
    return `${label} stayed fairly consistent across comparable recordings.`;
  }
  if (direction === "variable") {
    return `${label} varied by session. Do not tell a single change story.`;
  }
  if (direction === "rising") {
    return `${label} was higher in more recent comparable recordings.`;
  }
  return `${label} was lower in more recent comparable recordings.`;
}

/**
 * Build qualitative acoustic evidence. Requires at least 4 reliable,
 * same-algorithm samples before any trend is described.
 */
export function buildMyVoiceAcousticEvidence(
  samples: TimedAcousticSample[],
): MyVoiceAcousticEvidence {
  const usable = samples
    .map((sample) => {
      const metrics = usableMetrics(sample.metrics);
      if (!metrics) return null;
      return { recordedAt: sample.recordedAt, metrics };
    })
    .filter(
      (
        sample,
      ): sample is {
        recordedAt: string;
        metrics: Extract<AcousticMetrics, { available: true }>;
      } => sample != null,
    )
    .sort(
      (a, b) =>
        new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime(),
    );

  const versions = new Set(
    usable.map((sample) => sample.metrics.algorithmVersion ?? "unknown"),
  );
  const comparable = versions.size <= 1;
  const pool = comparable
    ? usable
    : usable.filter(
        (sample) =>
          (sample.metrics.algorithmVersion ?? "unknown") ===
          [...versions][0],
      );

  if (pool.length < 4 || !comparable) {
    return {
      reliable: false,
      sampleCount: pool.length,
      comparable,
      notes: [
        "Not enough reliable, comparable acoustic measurements to describe a speaking trend.",
      ],
    };
  }

  const split = Math.floor(pool.length / 2);
  const earlier = pool.slice(0, split);
  const recent = pool.slice(split);
  const notes: string[] = [];

  const fields: Array<{
    label: string;
    read: (metrics: Extract<AcousticMetrics, { available: true }>) =>
      | number
      | undefined;
  }> = [
    {
      // Raw counts rise with recording length, so compare a rate instead.
      label: "How often pauses happened",
      read: (m) =>
        m.pauseCount != null && m.durationSeconds
          ? (m.pauseCount / m.durationSeconds) * 60
          : undefined,
    },
    { label: "Average pause length", read: (m) => m.averagePauseMs },
    { label: "Pitch variation", read: (m) => m.pitchVariation },
    { label: "Energy variation", read: (m) => m.energyVariation },
  ];

  for (const field of fields) {
    const earlierValues = earlier
      .map((sample) => field.read(sample.metrics))
      .filter((value): value is number => typeof value === "number");
    const recentValues = recent
      .map((sample) => field.read(sample.metrics))
      .filter((value): value is number => typeof value === "number");
    if (earlierValues.length < 2 || recentValues.length < 2) continue;
    const note = noteFor(field.label, directionFor(earlierValues, recentValues));
    if (note) notes.push(note);
  }

  if (notes.length === 0) {
    return {
      reliable: false,
      sampleCount: pool.length,
      comparable: true,
      notes: [
        "Acoustic measurements were present, but not complete enough to compare.",
      ],
    };
  }

  return {
    reliable: true,
    sampleCount: pool.length,
    comparable: true,
    notes,
  };
}
