/**
 * Lightweight acoustic analysis from decoded PCM.
 *
 * Works in the browser via Web Audio, and in Node tests via raw samples.
 * Returns unavailable/partial values instead of invented numbers.
 * Does not infer emotion, personality, or psychological state.
 */

import type { AcousticMetrics } from "@/lib/sessions/analysisInput";

export const ACOUSTIC_ALGORITHM_VERSION = "1";

export type AcousticAnalysisResult = AcousticMetrics;

const FRAME_MS = 30;
const HOP_MS = 15;
const MIN_PAUSE_MS = 180;
const LONG_PAUSE_MS = 700;
const MIN_PITCH_HZ = 70;
const MAX_PITCH_HZ = 400;
const PITCH_CONFIDENCE = 0.35;

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function stdev(values: number[]): number | null {
  if (values.length < 2) return null;
  const avg = mean(values);
  if (avg == null) return null;
  const variance =
    values.reduce((sum, v) => sum + (v - avg) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

function coeffVar(values: number[]): number | null {
  const avg = mean(values);
  const sd = stdev(values);
  if (avg == null || sd == null || avg === 0) return null;
  return sd / Math.abs(avg);
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.floor((sorted.length - 1) * p)),
  );
  return sorted[idx] ?? 0;
}

function rms(frame: Float32Array): number {
  if (frame.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < frame.length; i++) {
    const v = frame[i] ?? 0;
    sum += v * v;
  }
  return Math.sqrt(sum / frame.length);
}

function estimatePitchHz(
  frame: Float32Array,
  sampleRate: number,
): { hz: number; confidence: number } | null {
  const minLag = Math.floor(sampleRate / MAX_PITCH_HZ);
  const maxLag = Math.min(frame.length - 2, Math.floor(sampleRate / MIN_PITCH_HZ));
  if (maxLag <= minLag + 2) return null;

  let bestLag = -1;
  let bestCorr = 0;
  let energy = 0;
  for (let i = 0; i < frame.length; i++) {
    const v = frame[i] ?? 0;
    energy += v * v;
  }
  if (energy < 1e-6) return null;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let corr = 0;
    for (let i = 0; i < frame.length - lag; i++) {
      corr += (frame[i] ?? 0) * (frame[i + lag] ?? 0);
    }
    const norm = corr / energy;
    if (norm > bestCorr) {
      bestCorr = norm;
      bestLag = lag;
    }
  }

  if (bestLag < 0 || bestCorr < PITCH_CONFIDENCE) return null;
  return { hz: sampleRate / bestLag, confidence: bestCorr };
}

function round(value: number | null, digits = 3): number | undefined {
  if (value == null || !Number.isFinite(value)) return undefined;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function analyzePcmSamples(
  samples: Float32Array,
  sampleRate: number,
): AcousticAnalysisResult {
  if (!samples.length || !Number.isFinite(sampleRate) || sampleRate < 8000) {
    return {
      available: false,
      reason: "Audio could not be decoded into usable samples.",
      algorithmVersion: ACOUSTIC_ALGORITHM_VERSION,
    };
  }

  const frameSize = Math.max(32, Math.round((FRAME_MS / 1000) * sampleRate));
  const hopSize = Math.max(16, Math.round((HOP_MS / 1000) * sampleRate));
  const frameRms: number[] = [];
  const frames: Float32Array[] = [];

  for (let start = 0; start + frameSize <= samples.length; start += hopSize) {
    const frame = samples.subarray(start, start + frameSize);
    frames.push(frame);
    frameRms.push(rms(frame));
  }

  if (frameRms.length < 8) {
    return {
      available: false,
      reason: "Recording is too short for reliable acoustic analysis.",
      algorithmVersion: ACOUSTIC_ALGORITHM_VERSION,
      durationSeconds: samples.length / sampleRate,
    };
  }

  const noiseFloor = percentile(frameRms, 0.2);
  const peak = Math.max(...frameRms);
  if (peak < 0.008) {
    return {
      available: false,
      reason: "Recording is too quiet or empty for reliable acoustic analysis.",
      algorithmVersion: ACOUSTIC_ALGORITHM_VERSION,
      durationSeconds: samples.length / sampleRate,
      quality: "low",
    };
  }

  const speechThreshold = Math.max(noiseFloor * 2.8, peak * 0.12, 0.01);
  const speechFlags = frameRms.map((value) => value >= speechThreshold);
  const speechRms = frameRms.filter((_, i) => speechFlags[i]);
  const speechFrameCount = speechRms.length;
  const speechRatio = speechFrameCount / frameRms.length;

  if (speechFrameCount < 6 || speechRatio < 0.08) {
    return {
      available: false,
      reason: "Not enough clear speech was detected for acoustic analysis.",
      algorithmVersion: ACOUSTIC_ALGORITHM_VERSION,
      durationSeconds: samples.length / sampleRate,
      quality: "low",
    };
  }

  const hopSeconds = hopSize / sampleRate;
  const durationSeconds = samples.length / sampleRate;
  const speechDurationSeconds = speechFrameCount * hopSeconds;
  const silenceDurationSeconds = Math.max(0, durationSeconds - speechDurationSeconds);

  const pauses: number[] = [];
  let currentSilence = 0;
  for (const speaking of speechFlags) {
    if (!speaking) {
      currentSilence += hopSeconds;
    } else if (currentSilence > 0) {
      if (currentSilence * 1000 >= MIN_PAUSE_MS) pauses.push(currentSilence);
      currentSilence = 0;
    }
  }
  if (currentSilence * 1000 >= MIN_PAUSE_MS) pauses.push(currentSilence);

  const pitches: number[] = [];
  for (let i = 0; i < frames.length; i++) {
    if (!speechFlags[i]) continue;
    const pitch = estimatePitchHz(frames[i]!, sampleRate);
    if (pitch) pitches.push(pitch.hz);
  }

  const third = Math.floor(frameRms.length / 3);
  const thirds = [0, 1, 2].map((part) => {
    const start = part * third;
    const end = part === 2 ? frameRms.length : (part + 1) * third;
    const sliceFlags = speechFlags.slice(start, end);
    const sliceRms = frameRms.slice(start, end).filter((_, i) => sliceFlags[i]);
    return mean(sliceRms);
  });

  const clipping = samples.some((v) => Math.abs(v) >= 0.99);
  const pitchCoverage = pitches.length / Math.max(1, speechFrameCount);
  const quality: "high" | "medium" | "low" =
    clipping || pitchCoverage < 0.15 || speechRatio < 0.15
      ? "low"
      : pitchCoverage < 0.35
        ? "medium"
        : "high";

  const energyVar = coeffVar(speechRms);
  const pitchVar = coeffVar(pitches);
  const startEnergy = thirds[0];
  const endEnergy = thirds[2];
  const deliveryShift =
    startEnergy && endEnergy && startEnergy > 0
      ? (endEnergy - startEnergy) / startEnergy
      : null;

  return {
    available: true,
    algorithmVersion: ACOUSTIC_ALGORITHM_VERSION,
    quality,
    durationSeconds: round(durationSeconds, 2),
    speechDurationSeconds: round(speechDurationSeconds, 2),
    silenceDurationSeconds: round(silenceDurationSeconds, 2),
    pauseCount: pauses.length,
    averagePauseMs: round(mean(pauses.map((p) => p * 1000)), 0),
    longPauseCount: pauses.filter((p) => p * 1000 >= LONG_PAUSE_MS).length,
    speakingRateVariation: round(coeffVar(speechRms), 3),
    pitchVariation: pitches.length >= 8 ? round(pitchVar, 3) : undefined,
    energyVariation: round(energyVar, 3),
    volumeVariation: round(energyVar, 3),
    deliveryShift: round(deliveryShift, 3),
    notes: [
      "Relative measures only. Do not compare absolute volume across devices.",
      pitches.length < 8
        ? "Pitch variation unavailable: not enough confident voiced frames."
        : undefined,
      clipping ? "Possible clipping detected; treat energy measures cautiously." : undefined,
    ].filter((note): note is string => Boolean(note)),
  };
}

function mixToMono(buffer: AudioBuffer): Float32Array {
  const length = buffer.length;
  const mixed = new Float32Array(length);
  const channels = buffer.numberOfChannels;
  for (let c = 0; c < channels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < length; i++) {
      mixed[i] += (data[i] ?? 0) / channels;
    }
  }
  return mixed;
}

/**
 * Browser entry: decode a recording blob locally and compute metrics.
 * Never uploads audio for this step.
 */
export async function analyzeRecordingBlob(
  blob: Blob,
): Promise<AcousticAnalysisResult> {
  if (typeof window === "undefined") {
    return {
      available: false,
      reason: "Acoustic analysis runs on the device after recording.",
      algorithmVersion: ACOUSTIC_ALGORITHM_VERSION,
    };
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) {
    return {
      available: false,
      reason: "This browser does not support local audio analysis.",
      algorithmVersion: ACOUSTIC_ALGORITHM_VERSION,
    };
  }

  const context = new AudioCtx();
  try {
    const raw = await blob.arrayBuffer();
    const decoded = await context.decodeAudioData(raw.slice(0));
    const samples = mixToMono(decoded);
    return analyzePcmSamples(samples, decoded.sampleRate);
  } catch {
    return {
      available: false,
      reason: "This recording format could not be analyzed on this device.",
      algorithmVersion: ACOUSTIC_ALGORITHM_VERSION,
    };
  } finally {
    void context.close().catch(() => {});
  }
}
