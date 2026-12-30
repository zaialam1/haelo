import type { VoicePlanetId } from "@/lib/home/voicePlanets";
import type { JourneyMetricKey } from "@/lib/journey/metrics";

/** Legacy structured output. Still displayed when a stored summary uses it. */
export type MyVoiceLegacySummaryContent = {
  schemaVersion?: 1;
  openingSynthesis: string;
  takingShape: string;
  stillExploring: string;
  acrossYourVoice: string;
  carryForward?: string | null;
};

export type MyVoiceSection = {
  title: string;
  body: string;
};

export type MyVoiceExploreNext = {
  planet: VoicePlanetId | null;
  body: string;
  /** Set only when the scenario exists in the current catalog. */
  scenarioKey?: string | null;
  scenarioTitle?: string | null;
};

export type MyVoiceSpeakingInsightAreas = {
  pacing?: string | null;
  tone?: string | null;
  phrasing?: string | null;
  structure?: string | null;
};

/** Legacy summaries store a single string. New summaries store four areas. */
export type MyVoiceSpeakingInsights =
  | string
  | MyVoiceSpeakingInsightAreas
  | null;

/** Adaptive My Voice output. Primary experience after the redesign. */
export type MyVoiceAdaptiveSummaryContent = {
  schemaVersion: 2;
  sections: MyVoiceSection[];
  exploreNext?: MyVoiceExploreNext | null;
  speakingInsights?: MyVoiceSpeakingInsights;
};

/** Structured AI output for My Voice. Never includes numeric scores. */
export type MyVoiceSummaryContent =
  | MyVoiceLegacySummaryContent
  | MyVoiceAdaptiveSummaryContent;

export type MyVoiceSummaryStatus = "ready" | "failed";

export type UserVoiceSummaryRow = {
  id: string;
  user_id: string;
  summary_version: number;
  generated_at: string;
  session_count_at_generation: number;
  latest_session_at_generation: string | null;
  completed_orbit_count_at_generation: number;
  synthesis_json: MyVoiceSummaryContent;
  model_version: string | null;
  prompt_version: string;
  status: MyVoiceSummaryStatus;
  created_at: string;
  updated_at: string;
};

export type MyVoicePlanetCoverage = Record<VoicePlanetId, number>;

export type MyVoiceTrendDirection =
  | "rising"
  | "stable"
  | "falling"
  | "variable"
  | "insufficient";

/** Internal trend signal for the LLM. Never shown as numbers in UI. */
export type MyVoiceMetricTrend = {
  metric: JourneyMetricKey;
  direction: MyVoiceTrendDirection;
  sampleSize: number;
  /** Qualitative only for the model (e.g. "earlier lower, recent higher"). */
  note: string;
};

export type MyVoiceQuestionKind =
  | "open_or_personal"
  | "imagined_setup"
  | "scenario_practice";

export type MyVoiceResponseEvidence = {
  recordedAt: string;
  planet: VoicePlanetId | "uncategorized";
  source: "planet" | "daily" | "orbit";
  period: "earlier" | "middle" | "recent";
  questionText: string;
  questionKind: MyVoiceQuestionKind;
  historicalQuestion: boolean;
  transcript: string | null;
  firstAttemptTranscript?: string | null;
  retakeComparison?: string | null;
  selfReportedComfort?: number | null;
  feelingReflection?: string | null;
  /** Stored session Speaking Insights, used only for longitudinal patterns. */
  speakingInsightNotes?: {
    pacing?: string | null;
    tone?: string | null;
    phrasing?: string | null;
    structure?: string | null;
    body?: string | null;
  } | null;
};

export type MyVoiceOrbitSummativeSnippet = {
  orbitKey: string;
  orbitTitle: string;
  completedAt: string;
  whatBecameClearer: string;
  howYourVoiceMoved: string;
  whatKeptComingUp?: string | null;
};

/** A real, active Halo scenario the model may recommend. */
export type MyVoiceAvailableScenario = {
  key: string;
  title: string;
  planet: VoicePlanetId;
  about: string;
  alreadyPracticed: boolean;
};

export type MyVoiceAcousticEvidence = {
  reliable: boolean;
  sampleCount: number;
  comparable: boolean;
  notes: string[];
};

export type MyVoicePreviousSummary = {
  promptVersion: string | null;
  sectionTitles: string[];
  nextStep: string | null;
};

/**
 * Deterministic evidence package sent to the model.
 * Uses authorized session transcripts, question snapshots, and optional
 * self-reports. Does not create a persistent psychological profile.
 */
export type MyVoiceSynthesisInput = {
  totalSessions: number;
  evidenceSessionCount: number;
  planetCoverage: MyVoicePlanetCoverage;
  timeRange: {
    firstSessionAt: string;
    latestSessionAt: string;
  };
  responses: MyVoiceResponseEvidence[];
  orbitSummaries: MyVoiceOrbitSummativeSnippet[];
  selfReportedComfort?: {
    responseCount: number;
    note: string;
  } | null;
  speakingEvidence: MyVoiceAcousticEvidence;
  availableScenarios: MyVoiceAvailableScenario[];
  previousSummary?: MyVoicePreviousSummary | null;
};

export type MyVoicePhase =
  | "empty"
  | "beginning"
  | "ready"
  | "generating"
  | "error";

export type MyVoiceViewModel =
  | {
      phase: "empty";
      sessionCount: number;
    }
  | {
      phase: "beginning";
      sessionCount: number;
      planetCoverage: MyVoicePlanetCoverage;
    }
  | {
      phase: "ready";
      sessionCount: number;
      content: MyVoiceSummaryContent;
      generatedAt: string;
      sessionCountAtGeneration: number;
      updatedLabel: string;
      /** True when a fresher summary is being built in the background. */
      refreshing?: boolean;
    }
  | {
      phase: "generating";
      sessionCount: number;
    }
  | {
      phase: "error";
      sessionCount: number;
      message: string;
      /** Stale ready summary if generation failed but cache exists. */
      content?: MyVoiceSummaryContent;
      generatedAt?: string;
      updatedLabel?: string;
    };

export type OpenMyVoiceResult =
  | { ok: true; view: MyVoiceViewModel }
  | {
      ok: false;
      error: "unauthenticated" | "forbidden" | "not_eligible";
      message: string;
    };

export function isAdaptiveMyVoiceContent(
  content: MyVoiceSummaryContent,
): content is MyVoiceAdaptiveSummaryContent {
  return (
    "sections" in content &&
    Array.isArray(content.sections) &&
    content.sections.length > 0
  );
}

export function isLegacyMyVoiceContent(
  content: MyVoiceSummaryContent,
): content is MyVoiceLegacySummaryContent {
  return "openingSynthesis" in content && !isAdaptiveMyVoiceContent(content);
}
