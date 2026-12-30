import {
  composeSpeakingInsightsBody,
  hasStructuredSpeakingInsights,
  parseSpeakingInsightArea,
} from "@/lib/sessions/speakingInsights";
import type {
  AnalysisEvidence,
  ExperimentKind,
  FeedbackAttempt,
  FeedbackExperiment,
  FeedbackSection,
  SpeakingInsights,
} from "@/lib/sessions/types";

export const FEEDBACK_PAYLOAD_VERSION = 3;

export type StoredFeedbackPayload = {
  v: typeof FEEDBACK_PAYLOAD_VERSION;
  quotes: AnalysisEvidence[];
  sections: FeedbackSection[];
  speakingInsights: SpeakingInsights | null;
  experiment: FeedbackExperiment | null;
  priorAttempt: FeedbackAttempt | null;
};

function asTrimmed(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function parseExperimentKind(raw: unknown): ExperimentKind | undefined {
  if (typeof raw !== "string") return undefined;
  const value = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (value === "speaking" || value === "retake") return "speaking";
  if (value === "real_life" || value === "reallife" || value === "life") {
    return "real_life";
  }
  return undefined;
}

export function parseFeedbackExperiment(
  raw: unknown,
  fallbackTitle = "A little experiment",
): FeedbackExperiment | null {
  if (!raw) return null;
  if (typeof raw === "string" && raw.trim()) {
    return { title: fallbackTitle, instruction: raw.trim() };
  }
  if (typeof raw !== "object") return null;
  const exp = raw as Record<string, unknown>;
  const title = asTrimmed(exp.title);
  const instruction = asTrimmed(exp.instruction ?? exp.description);
  if (!instruction) return null;
  const kind = parseExperimentKind(exp.kind ?? exp.type);
  return {
    title: title || fallbackTitle,
    instruction,
    ...(kind ? { kind } : {}),
  };
}

/** Historical experiments without a kind were retake practices. */
export function isSpeakingExperiment(
  experiment: FeedbackExperiment | null | undefined,
): boolean {
  return Boolean(experiment?.instruction) && experiment?.kind !== "real_life";
}

export function experimentKindLabel(
  experiment: FeedbackExperiment | null | undefined,
): string | null {
  if (!experiment?.instruction) return null;
  if (experiment.kind === "real_life") return "Real-life experiment";
  if (experiment.kind === "speaking") return "Speaking experiment";
  return null;
}

export function parseFeedbackSections(raw: unknown): FeedbackSection[] {
  if (!Array.isArray(raw)) return [];
  const sections: FeedbackSection[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const obj = entry as Record<string, unknown>;
    const title = asTrimmed(obj.title);
    const body = asTrimmed(obj.body ?? obj.description ?? obj.text);
    if (!body) continue;
    sections.push({
      title: title || "Feedback",
      body,
    });
    if (sections.length >= 5) break;
  }
  return sections;
}

export function parseSpeakingInsights(raw: unknown): SpeakingInsights | null {
  if (!raw) return null;
  if (typeof raw === "string" && raw.trim()) {
    return { body: raw.trim() };
  }
  if (typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const pacing = parseSpeakingInsightArea(obj.pacing);
  const tone = parseSpeakingInsightArea(obj.tone);
  const phrasing = parseSpeakingInsightArea(obj.phrasing);
  const structure = parseSpeakingInsightArea(obj.structure);
  const structured = { pacing, tone, phrasing, structure };
  const legacyBody = asTrimmed(obj.body ?? obj.description);
  if (hasStructuredSpeakingInsights({ body: legacyBody, ...structured })) {
    const insights: SpeakingInsights = {
      body: legacyBody || composeSpeakingInsightsBody({ body: "", ...structured }),
      pacing,
      tone,
      phrasing,
      structure,
    };
    insights.body = composeSpeakingInsightsBody(insights);
    return insights;
  }
  return legacyBody ? { body: legacyBody } : null;
}

export function parseFeedbackAttempt(raw: unknown): FeedbackAttempt | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const sections = parseFeedbackSections(obj.sections);
  if (sections.length === 0) return null;
  const experiment = parseFeedbackExperiment(obj.experiment);
  return {
    sections,
    speakingInsights: parseSpeakingInsights(obj.speakingInsights),
    experiment,
    evidence: Array.isArray(obj.evidence)
      ? (obj.evidence as AnalysisEvidence[])
      : Array.isArray(obj.quotes)
        ? (obj.quotes as AnalysisEvidence[])
        : undefined,
  };
}

export function isStoredFeedbackPayload(
  raw: unknown,
): raw is StoredFeedbackPayload {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;
  return obj.v === FEEDBACK_PAYLOAD_VERSION && Array.isArray(obj.sections);
}

export function parseStoredFeedbackPayload(
  raw: unknown,
): StoredFeedbackPayload | null {
  if (!isStoredFeedbackPayload(raw) && !(raw && typeof raw === "object" && !Array.isArray(raw) && Array.isArray((raw as Record<string, unknown>).sections))) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const sections = parseFeedbackSections(obj.sections);
  if (sections.length === 0) return null;
  const quotes = Array.isArray(obj.quotes)
    ? (obj.quotes as AnalysisEvidence[])
    : Array.isArray(obj.evidence)
      ? (obj.evidence as AnalysisEvidence[])
      : [];
  const experiment = parseFeedbackExperiment(obj.experiment);
  return {
    v: FEEDBACK_PAYLOAD_VERSION,
    quotes,
    sections,
    speakingInsights: parseSpeakingInsights(obj.speakingInsights),
    experiment,
    priorAttempt: parseFeedbackAttempt(obj.priorAttempt),
  };
}

export function serializeStoredFeedbackPayload(
  payload: Omit<StoredFeedbackPayload, "v">,
): StoredFeedbackPayload {
  return {
    v: FEEDBACK_PAYLOAD_VERSION,
    quotes: payload.quotes,
    sections: payload.sections,
    speakingInsights: payload.speakingInsights,
    experiment: payload.experiment,
    priorAttempt: payload.priorAttempt,
  };
}

export function legacySectionsFromAnalysis(input: {
  strength?: { title: string; description: string } | null;
  content?: { title: string; description: string } | null;
  observation?: { title: string; description: string } | null;
}): FeedbackSection[] {
  const sections: FeedbackSection[] = [];
  if (input.strength?.description) {
    sections.push({
      title: input.strength.title,
      body: input.strength.description,
    });
  }
  const content = input.content ?? input.observation;
  if (content?.description) {
    sections.push({
      title: content.title,
      body: content.description,
    });
  }
  return sections;
}
