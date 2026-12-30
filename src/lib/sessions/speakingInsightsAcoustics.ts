/**
 * Qualitative delivery evidence for Speaking Insights.
 * Numbers stay internal. The model sees notes, never a score to repeat.
 */

import type { AcousticMetrics } from "@/lib/sessions/analysisInput";
import type { SpeechMetrics } from "@/lib/sessions/speechMetrics";

export type SpeakingDeliveryEvidence = {
  sufficient: boolean;
  reason: string | null;
  notes: string[];
};

function band(
  value: number | undefined,
  low: number,
  high: number,
): "low" | "mid" | "high" | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  if (value < low) return "low";
  if (value > high) return "high";
  return "mid";
}

export function acousticEvidenceIsSufficient(
  metrics: AcousticMetrics | null | undefined,
): boolean {
  if (!metrics || metrics.available !== true) return false;
  if (metrics.quality === "low") return false;
  const duration = metrics.durationSeconds ?? metrics.speechDurationSeconds ?? 0;
  return duration >= 3;
}

/**
 * Build qualitative notes from existing on-device measurements.
 * Does not invent pause locations or compare absolute volume.
 */
export function describeDeliveryEvidence(opts: {
  acousticMetrics: AcousticMetrics | null | undefined;
  speechMetrics?: SpeechMetrics | null;
}): SpeakingDeliveryEvidence {
  const metrics = opts.acousticMetrics;
  if (!acousticEvidenceIsSufficient(metrics) || !metrics || metrics.available !== true) {
    const reason =
      metrics && metrics.available === false
        ? metrics.reason
        : metrics?.available === true && metrics.quality === "low"
          ? "Acoustic measurements were too thin to support delivery notes."
          : "Acoustic measurements are not available for this recording.";
    return { sufficient: false, reason, notes: [] };
  }

  const notes: string[] = [
    "Relative measures only. Do not quote numbers. Do not compare absolute volume across devices.",
    "These measurements do not show where a pause fell in the transcript. Do not claim a pause landed on a specific word.",
  ];

  const wpm = opts.speechMetrics?.wordsPerMinute;
  if (typeof wpm === "number" && Number.isFinite(wpm)) {
    if (wpm < 110) notes.push("Overall speaking rate was on the slower side for this recording.");
    else if (wpm > 165) notes.push("Overall speaking rate was on the quicker side for this recording.");
    else notes.push("Overall speaking rate was moderate for this recording.");
  } else if (metrics.speechDurationSeconds && metrics.durationSeconds) {
    const speechShare = metrics.speechDurationSeconds / metrics.durationSeconds;
    if (speechShare < 0.55) {
      notes.push("A smaller share of the recording was speech rather than silence.");
    } else if (speechShare > 0.85) {
      notes.push("Most of the recording was speech, with little silence.");
    }
  }

  const duration = metrics.durationSeconds ?? 0;
  if (typeof metrics.pauseCount === "number" && duration > 0) {
    const pausesPerMinute = (metrics.pauseCount / duration) * 60;
    if (pausesPerMinute < 6) notes.push("Pauses were relatively infrequent.");
    else if (pausesPerMinute > 16) notes.push("Pauses happened fairly often.");
    else notes.push("Pauses happened at a moderate rate.");
  }

  if (typeof metrics.longPauseCount === "number") {
    if (metrics.longPauseCount === 0) notes.push("There were no long pauses.");
    else if (metrics.longPauseCount === 1) notes.push("There was one long pause.");
    else notes.push("There were several long pauses.");
  }

  const pauseLength = band(metrics.averagePauseMs, 280, 700);
  if (pauseLength === "low") notes.push("Average pauses were brief.");
  if (pauseLength === "high") notes.push("Average pauses were relatively long.");

  const pitch = band(metrics.pitchVariation, 0.12, 0.28);
  if (pitch === "low") notes.push("Pitch stayed relatively even.");
  if (pitch === "mid") notes.push("Pitch moved somewhat across the recording.");
  if (pitch === "high") notes.push("Pitch varied more across the recording.");
  if (metrics.pitchVariation == null) {
    notes.push("Pitch variation was not reliable enough to describe.");
  }

  const energy = band(metrics.energyVariation, 0.12, 0.28);
  if (energy === "low") notes.push("Energy stayed relatively steady.");
  if (energy === "mid") notes.push("Energy shifted somewhat across the recording.");
  if (energy === "high") notes.push("Energy varied more across the recording.");

  if (typeof metrics.deliveryShift === "number") {
    if (metrics.deliveryShift > 0.18) {
      notes.push("Energy was higher toward the end than at the start.");
    } else if (metrics.deliveryShift < -0.18) {
      notes.push("Energy was lower toward the end than at the start.");
    } else {
      notes.push("Energy stayed fairly even from start to end.");
    }
  }

  if (metrics.notes?.length) {
    notes.push(...metrics.notes.slice(0, 3));
  }

  return { sufficient: true, reason: null, notes };
}
