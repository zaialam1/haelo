import type { AcousticMetrics } from "@/lib/sessions/analysisInput";
import { ACOUSTIC_ALGORITHM_VERSION } from "@/lib/audio/acousticAnalysis";

function finiteNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function bounded(value: unknown, min: number, max: number): number | undefined {
  const n = finiteNumber(value);
  if (n == null) return undefined;
  if (n < min || n > max) return undefined;
  return n;
}

/**
 * Server-side validation for client-computed acoustic metrics.
 * Drops impossible values instead of trusting the browser blindly.
 */
export function validateAcousticMetrics(raw: unknown): AcousticMetrics {
  if (!raw || typeof raw !== "object") {
    return {
      available: false,
      reason: "No acoustic metrics were provided.",
    };
  }

  const obj = raw as Record<string, unknown>;
  if (obj.available !== true) {
    return {
      available: false,
      reason:
        typeof obj.reason === "string" && obj.reason.trim()
          ? obj.reason.trim().slice(0, 240)
          : "Acoustic analysis was unavailable for this recording.",
      algorithmVersion:
        typeof obj.algorithmVersion === "string"
          ? obj.algorithmVersion
          : ACOUSTIC_ALGORITHM_VERSION,
      quality:
        obj.quality === "high" || obj.quality === "medium" || obj.quality === "low"
          ? obj.quality
          : undefined,
    };
  }

  const durationSeconds = bounded(obj.durationSeconds, 0.2, 180);
  const speechDurationSeconds = bounded(obj.speechDurationSeconds, 0, 180);
  const silenceDurationSeconds = bounded(obj.silenceDurationSeconds, 0, 180);
  const pauseCount = bounded(obj.pauseCount, 0, 200);
  const averagePauseMs = bounded(obj.averagePauseMs, 0, 20000);
  const longPauseCount = bounded(obj.longPauseCount, 0, 200);
  const pitchVariation = bounded(obj.pitchVariation, 0, 3);
  const energyVariation = bounded(obj.energyVariation, 0, 3);
  const volumeVariation = bounded(obj.volumeVariation, 0, 3);
  const speakingRateVariation = bounded(obj.speakingRateVariation, 0, 3);
  const deliveryShift = bounded(obj.deliveryShift, -3, 3);

  if (durationSeconds == null && speechDurationSeconds == null) {
    return {
      available: false,
      reason: "Acoustic metrics were incomplete or out of range.",
      algorithmVersion: ACOUSTIC_ALGORITHM_VERSION,
    };
  }

  const quality =
    obj.quality === "high" || obj.quality === "medium" || obj.quality === "low"
      ? obj.quality
      : "medium";

  const notes = Array.isArray(obj.notes)
    ? obj.notes
        .filter((n): n is string => typeof n === "string")
        .map((n) => n.slice(0, 180))
        .slice(0, 4)
    : undefined;

  return {
    available: true,
    algorithmVersion:
      typeof obj.algorithmVersion === "string"
        ? obj.algorithmVersion.slice(0, 20)
        : ACOUSTIC_ALGORITHM_VERSION,
    quality,
    durationSeconds,
    speechDurationSeconds,
    silenceDurationSeconds,
    pauseCount: pauseCount != null ? Math.round(pauseCount) : undefined,
    averagePauseMs: averagePauseMs != null ? Math.round(averagePauseMs) : undefined,
    longPauseCount:
      longPauseCount != null ? Math.round(longPauseCount) : undefined,
    speakingRateVariation,
    pitchVariation,
    energyVariation,
    volumeVariation,
    deliveryShift,
    notes,
  };
}
