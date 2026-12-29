import type { Planet } from "@/lib/prompts";
import {
  getPlanetLevelTheme,
  getPromptById,
  isPlanet,
  snapshotMatchesCurrentPrompt,
} from "@/lib/prompts";
import type { SessionSource } from "@/lib/sessions/types";
import {
  deriveSpeechMetrics,
  type SpeechMetrics,
} from "@/lib/sessions/speechMetrics";

/**
 * Acoustic / prosody features from the recording itself.
 * Populated by on-device analysis when reliable. Never invented.
 */
export type AcousticMetrics =
  | {
      available: false;
      reason: string;
      algorithmVersion?: string;
      durationSeconds?: number;
      quality?: "high" | "medium" | "low";
    }
  | {
      available: true;
      algorithmVersion?: string;
      quality?: "high" | "medium" | "low";
      durationSeconds?: number;
      speechDurationSeconds?: number;
      silenceDurationSeconds?: number;
      averagePauseMs?: number;
      pauseCount?: number;
      longPauseCount?: number;
      speakingRateVariation?: number;
      pitchVariation?: number;
      energyVariation?: number;
      volumeVariation?: number;
      volumeConsistency?: number;
      deliveryShift?: number;
      notes?: string[];
    };

export type OrbitAnalysisContext = {
  orbitTitle: string;
  orbitSituation: string;
  orbitQuestionKey?: string;
};

export type AnalysisQuestionContext = {
  sourceType: SessionSource;
  promptId?: string | null;
  orbit?: OrbitAnalysisContext | null;
  promptFormat?: string | null;
  psychologicalObjective?: string | null;
  communicationTask?: string | null;
  topicTags?: readonly string[] | null;
  displayLevel?: number | null;
  category?: string | null;
  levelTitle?: string | null;
  levelDescription?: string | null;
};

/**
 * Canonical input for individual session analysis (Universe + Orbit).
 * Extend this object rather than changing the prompt ad hoc.
 */
export type SessionAnalysisInput = {
  sessionId: string;
  planet: Planet | string;
  questionPrompt: string;
  transcript: string | null;
  sourceType: SessionSource;
  attemptNumber: number;
  priorTranscript?: string | null;
  priorFeedback?: {
    strength?: { title: string; description: string } | null;
    content?: { title: string; description: string } | null;
    delivery?: { title: string; description: string } | null;
    experiment?: {
      title: string;
      instruction: string;
      kind?: "speaking" | "real_life";
    } | null;
    sections?: { title: string; body: string }[] | null;
  } | null;
  speechMetrics: SpeechMetrics | null;
  acousticMetrics: AcousticMetrics;
  priorAcousticMetrics?: AcousticMetrics | null;
  questionContext: AnalysisQuestionContext;
  durationSeconds?: number | null;
};

export type BuildSessionAnalysisInputArgs = {
  sessionId: string;
  planet: Planet | string;
  promptText: string;
  transcript: string | null;
  sourceType: SessionSource;
  attemptNumber: number;
  priorTranscript?: string | null;
  priorFeedback?: SessionAnalysisInput["priorFeedback"];
  durationSeconds?: number | null;
  promptId?: string | null;
  orbit?: OrbitAnalysisContext | null;
  acousticMetrics?: AcousticMetrics | null;
  priorAcousticMetrics?: AcousticMetrics | null;
};

export function unavailableAcousticMetrics(
  reason = "No acoustic analysis is available for this recording.",
): AcousticMetrics {
  return { available: false, reason };
}

function promptMeta(promptId?: string | null) {
  if (!promptId) return null;
  return getPromptById(promptId) ?? null;
}

/**
 * Build the analysis input object used by the LLM provider boundary.
 */
export function buildSessionAnalysisInput(
  args: BuildSessionAnalysisInputArgs,
): SessionAnalysisInput {
  const transcript = args.transcript?.trim() ? args.transcript.trim() : null;
  const speechMetrics = transcript
    ? deriveSpeechMetrics(transcript, args.durationSeconds)
    : null;
  const meta = snapshotMatchesCurrentPrompt(args.promptId, args.promptText)
    ? promptMeta(args.promptId)
    : null;
  const levelTheme =
    meta && isPlanet(meta.planet)
      ? getPlanetLevelTheme(meta.planet, meta.displayLevel)
      : null;

  return {
    sessionId: args.sessionId,
    planet: args.planet,
    questionPrompt: args.promptText,
    transcript,
    sourceType: args.sourceType,
    attemptNumber: args.attemptNumber,
    priorTranscript: args.priorTranscript?.trim() || undefined,
    priorFeedback: args.priorFeedback ?? null,
    speechMetrics,
    acousticMetrics: args.acousticMetrics ?? unavailableAcousticMetrics(),
    priorAcousticMetrics: args.priorAcousticMetrics ?? null,
    questionContext: {
      sourceType: args.sourceType,
      promptId: args.promptId ?? null,
      orbit: args.orbit ?? null,
      promptFormat: meta?.format ?? null,
      psychologicalObjective: meta?.psychologicalObjective ?? null,
      communicationTask: meta?.communicationTask ?? null,
      topicTags: meta?.topicTags ?? null,
      displayLevel: meta?.displayLevel ?? null,
      category: meta?.category ?? null,
      levelTitle: levelTheme?.title ?? null,
      levelDescription: levelTheme?.description ?? null,
    },
    durationSeconds: args.durationSeconds ?? null,
  };
}
