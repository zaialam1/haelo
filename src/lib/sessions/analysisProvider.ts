/**
 * Session analysis integration boundary.
 *
 * OpenAI chat completions are used when OPENAI_API_KEY is set.
 * Anthropic is detected but not implemented yet.
 *
 * Required env:
 * - OPENAI_API_KEY
 * Optional:
 * - OPENAI_ANALYSIS_MODEL (default gpt-6.2-sol)
 *
 * The model receives transcript + derived speech metrics — not raw audio.
 */

import { tidyGeneratedCopy } from "@/lib/ai/brandVoice";
import {
  analysisOutputLooksUnsafe,
  moderateText,
  withSafetyIdentifier,
  YOUTH_SAFETY_PROMPT_RULES,
} from "@/lib/openaiSafety";
import {
  buildOpenAIChatCompletionBody,
  getOpenAIAnalysisModel,
  getOpenAIApiKey,
} from "@/lib/openai";
import {
  buildSessionAnalysisInput,
  type BuildSessionAnalysisInputArgs,
  type SessionAnalysisInput,
} from "@/lib/sessions/analysisInput";
import {
  ANALYSIS_SCHEMA_VERSION,
  ANALYSIS_SYSTEM_PROMPT,
  buildAnalysisUserPayload,
} from "@/lib/sessions/analysisPrompt";
import {
  collectObservationEvidence,
  stripUngroundedQuotes,
} from "@/lib/sessions/quoteGrounding";
import {
  hasInsufficientJourneyEvidence,
  parseJourneyMetrics,
} from "@/lib/sessions/journeyMetricsParse";
import type { JourneyMetricResult } from "@/lib/journey/metrics";
import {
  serializeComparisonFeedback,
  type ComparisonFeedback,
} from "@/lib/sessions/comparison";
import {
  legacySectionsFromAnalysis,
  parseExperimentKind,
  parseFeedbackSections,
  parseSpeakingInsights,
} from "@/lib/sessions/feedbackPayload";
import type {
  AnalysisEvidence,
  FeedbackExperiment,
  FeedbackSection,
  SpeakingInsights,
} from "@/lib/sessions/types";

export type AnalysisProviderStatus =
  | { available: false; reason: string }
  | { available: true; provider: string };

export function getAnalysisProviderStatus(): AnalysisProviderStatus {
  const openaiRaw = process.env.OPENAI_API_KEY;
  const openaiKey = getOpenAIApiKey();
  const anthropicRaw = process.env.ANTHROPIC_API_KEY;
  if (openaiRaw !== undefined && !openaiKey) {
    return {
      available: false,
      reason: "Feedback isn’t available right now. Your recording is saved.",
    };
  }
  if (openaiKey) {
    return { available: true, provider: "openai" };
  }
  if (anthropicRaw?.trim()) {
    return { available: true, provider: "anthropic" };
  }
  return {
    available: false,
    reason: "Feedback isn’t available right now. Your recording is saved.",
  };
}

/** @deprecated Prefer SessionAnalysisInput via generateSessionAnalysis. */
export type GenerateAnalysisInput = BuildSessionAnalysisInputArgs;

export type GenerateAnalysisResult = {
  strength: { title: string; description: string };
  observation: { title: string; description: string };
  content?: { title: string; description: string };
  delivery?: { title: string; description: string };
  sections: FeedbackSection[];
  speakingInsights?: SpeakingInsights | null;
  evidence: AnalysisEvidence[];
  experiment?: FeedbackExperiment | null;
  comparisonObservation?: string;
  comparison?: ComparisonFeedback;
  analysisSchemaVersion?: string;
  safetyFlag?: string | null;
  /** Internal Journey scores — not shown in analysis UI */
  journeyMetrics: JourneyMetricResult[];
  /** Model id used for this analysis (for journey metric versioning) */
  model?: string | null;
};

type RawAnalysisJson = {
  strength?: { title?: unknown; description?: unknown } | string;
  observation?: { title?: unknown; description?: unknown } | string;
  content?: { title?: unknown; description?: unknown } | string;
  delivery?: { title?: unknown; description?: unknown } | string;
  sections?: unknown;
  speakingInsights?: unknown;
  evidence?: unknown;
  experiment?:
    | {
        title?: unknown;
        instruction?: unknown;
        description?: unknown;
        kind?: unknown;
        type?: unknown;
      }
    | string
    | null;
  comparisonObservation?: unknown;
  comparison?: unknown;
  journeyMetrics?: unknown;
  safetyFlag?: unknown;
};

function parseComparisonFromModel(
  raw: RawAnalysisJson,
  transcript: string,
): ComparisonFeedback {
  const source =
    raw.comparison && typeof raw.comparison === "object"
      ? (raw.comparison as Record<string, unknown>)
      : null;
  const blurbRaw =
    source?.blurb ?? source?.summary ?? raw.comparisonObservation;
  if (typeof blurbRaw === "string" && blurbRaw.trim()) {
    const blurb = stripUngroundedQuotes(
      requireNonEmptyString(blurbRaw, "comparison.blurb"),
      transcript,
    );
    return {
      blurb,
      whatChanged: blurb,
      whatWorked: "",
      keepPracticing: "",
    };
  }
  const whatChanged = requireNonEmptyString(
    source?.whatChanged ?? source?.what_changed,
    "comparison.whatChanged",
  );
  const whatWorked = requireNonEmptyString(
    source?.whatWorked ?? source?.what_worked,
    "comparison.whatWorked",
  );
  const keepPracticing = requireNonEmptyString(
    source?.keepPracticing ?? source?.keep_practicing,
    "comparison.keepPracticing",
  );
  return {
    whatChanged: stripUngroundedQuotes(whatChanged, transcript),
    whatWorked: stripUngroundedQuotes(whatWorked, transcript),
    keepPracticing: stripUngroundedQuotes(keepPracticing, transcript),
  };
}

function requireNonEmptyString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Analysis response missing ${field}.`);
  }
  // Model-written prose only. Evidence quotes are grounded separately and
  // stay verbatim.
  return tidyGeneratedCopy(value.trim());
}

/**
 * Models sometimes return strength/observation/experiment as plain strings
 * instead of { title, description }. Normalize before strict field checks.
 */
function normalizeTitledSection(
  value: unknown,
  fallbackTitle: string,
  descriptionKeys: readonly string[] = ["description"],
): { title: unknown; description: unknown } {
  if (typeof value === "string") {
    return { title: fallbackTitle, description: value };
  }
  if (!value || typeof value !== "object") {
    return { title: undefined, description: undefined };
  }
  const obj = value as Record<string, unknown>;
  let description: unknown = undefined;
  for (const key of descriptionKeys) {
    if (typeof obj[key] === "string" && obj[key].trim()) {
      description = obj[key];
      break;
    }
  }
  if (description === undefined && typeof obj.body === "string") {
    description = obj.body;
  }
  return {
    title:
      typeof obj.title === "string" && obj.title.trim()
        ? obj.title
        : fallbackTitle,
    description,
  };
}

export type ParseAnalysisJsonOptions = {
  planet?: string;
  forceInsufficientJourneyMetrics?: boolean;
  model?: string | null;
  acousticAvailable?: boolean;
};

/**
 * Parse + ground model JSON. Exported for offline tests.
 */
export function parseAnalysisJson(
  raw: RawAnalysisJson,
  transcript: string,
  includeComparison: boolean,
  opts?: ParseAnalysisJsonOptions,
): GenerateAnalysisResult {
  let sections = parseFeedbackSections(raw.sections).map((section) => ({
    title: tidyGeneratedCopy(section.title),
    body: stripUngroundedQuotes(tidyGeneratedCopy(section.body), transcript),
  }));

  const strength = normalizeTitledSection(raw.strength, "What I heard");
  const contentSource = raw.content ?? raw.observation;
  const content = normalizeTitledSection(contentSource, "What you said");
  const delivery = raw.delivery
    ? normalizeTitledSection(raw.delivery, "Speaking insights")
    : null;

  if (sections.length === 0) {
    const legacyStrengthTitle =
      typeof strength.title === "string" ? strength.title : "What I heard";
    const legacyStrengthBody =
      typeof strength.description === "string" ? strength.description : "";
    const legacyContentTitle =
      typeof content.title === "string" ? content.title : "What you said";
    const legacyContentBody =
      typeof content.description === "string" ? content.description : "";
    sections = legacySectionsFromAnalysis({
      strength: legacyStrengthBody
        ? {
            title: tidyGeneratedCopy(legacyStrengthTitle),
            description: stripUngroundedQuotes(
              tidyGeneratedCopy(legacyStrengthBody),
              transcript,
            ),
          }
        : null,
      content: legacyContentBody
        ? {
            title: tidyGeneratedCopy(legacyContentTitle),
            description: stripUngroundedQuotes(
              tidyGeneratedCopy(legacyContentBody),
              transcript,
            ),
          }
        : null,
    });
  }

  if (sections.length === 0) {
    throw new Error("Analysis response missing sections.");
  }

  const strengthTitle = sections[0]!.title;
  const strengthDescription = sections[0]!.body;
  const observationTitle = sections[1]?.title ?? sections[0]!.title;
  const observationDescription = sections[1]?.body ?? sections[0]!.body;

  let experiment: FeedbackExperiment | null = null;
  if (raw.experiment) {
    const experimentRaw = normalizeTitledSection(raw.experiment, "A little experiment", [
      "instruction",
      "description",
    ]);
    if (typeof experimentRaw.description === "string" && experimentRaw.description.trim()) {
      const kind =
        raw.experiment && typeof raw.experiment === "object"
          ? parseExperimentKind(
              (raw.experiment as { kind?: unknown; type?: unknown }).kind ??
                (raw.experiment as { type?: unknown }).type,
            )
          : undefined;
      experiment = {
        title: requireNonEmptyString(
          experimentRaw.title ?? "A little experiment",
          "experiment.title",
        ),
        instruction: stripUngroundedQuotes(
          requireNonEmptyString(
            experimentRaw.description,
            "experiment.instruction",
          ),
          transcript,
        ),
        ...(kind ? { kind } : {}),
      };
    }
  }

  let speakingInsights: SpeakingInsights | null = null;
  if (opts?.acousticAvailable !== false) {
    const parsedInsights = parseSpeakingInsights(raw.speakingInsights);
    if (parsedInsights?.body) {
      speakingInsights = {
        body: stripUngroundedQuotes(
          tidyGeneratedCopy(parsedInsights.body),
          transcript,
        ),
      };
    } else if (delivery?.description && typeof delivery.description === "string") {
      speakingInsights = {
        body: stripUngroundedQuotes(
          tidyGeneratedCopy(delivery.description),
          transcript,
        ),
      };
    }
  }

  let deliverySection: { title: string; description: string } | undefined;
  if (speakingInsights?.body) {
    deliverySection = {
      title: "Speaking insights",
      description: speakingInsights.body,
    };
  }

  const planet = opts?.planet ?? "stand";
  const journeyMetrics = parseJourneyMetrics(raw.journeyMetrics, planet, {
    forceInsufficient: opts?.forceInsufficientJourneyMetrics,
  });

  const result: GenerateAnalysisResult = {
    strength: { title: strengthTitle, description: strengthDescription },
    observation: {
      title: observationTitle,
      description: observationDescription,
    },
    content: {
      title: observationTitle,
      description: observationDescription,
    },
    delivery: deliverySection,
    sections,
    speakingInsights,
    evidence: collectObservationEvidence(
      raw.evidence,
      sections.map((section) => section.body).join(" "),
      transcript,
      { maxItems: 2 },
    ),
    experiment,
    analysisSchemaVersion: ANALYSIS_SCHEMA_VERSION,
    safetyFlag:
      typeof raw.safetyFlag === "string" && raw.safetyFlag.trim()
        ? raw.safetyFlag.trim()
        : null,
    journeyMetrics,
    model: opts?.model ?? null,
  };

  if (includeComparison) {
    const comparison = parseComparisonFromModel(raw, transcript);
    result.comparison = comparison;
    result.comparisonObservation = serializeComparisonFeedback(comparison);
  }

  return result;
}

async function generateWithOpenAI(
  input: SessionAnalysisInput,
  userId?: string | null,
): Promise<GenerateAnalysisResult> {
  const apiKey = getOpenAIApiKey();
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not set.");
  }

  const transcript = input.transcript?.trim() ?? "";
  if (!transcript) {
    throw new Error(
      "Cannot analyze without a transcript. Transcription may still be unavailable.",
    );
  }
  const letterWords = transcript.split(/\s+/).filter((word) => /[A-Za-z]/.test(word));
  if (letterWords.length < 1) {
    throw new Error(
      "Feedback isn’t available for this recording yet. Your recording is saved.",
    );
  }

  const includeComparison = Boolean(input.priorTranscript?.trim());
  const model = getOpenAIAnalysisModel();

  const inputModeration = await moderateText(transcript);
  if (!inputModeration.ok) {
    throw new Error("Feedback isn’t available right now. Your recording is saved.");
  }
  if (inputModeration.flagged) {
    throw new Error("SAFETY_MODERATION_FLAGGED");
  }

  const userPayload = buildAnalysisUserPayload(input);
  const forceInsufficient = hasInsufficientJourneyEvidence(
    transcript,
    input.speechMetrics,
  );

  async function requestAnalysis(): Promise<RawAnalysisJson> {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(
        withSafetyIdentifier(
          buildOpenAIChatCompletionBody({
            model,
            // Slightly lower than prior 0.4 to improve journey metric consistency
            temperature: 0.3,
            messages: [
              {
                role: "system",
                content: `${ANALYSIS_SYSTEM_PROMPT}\n\n${YOUTH_SAFETY_PROMPT_RULES}`,
              },
              {
                role: "user",
                content: JSON.stringify(userPayload),
              },
            ],
          }),
          userId,
        ),
      ),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(
        `OpenAI analysis failed (${response.status})${detail ? `: ${detail.slice(0, 240)}` : "."}`,
      );
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      throw new Error("OpenAI analysis returned empty content.");
    }
    const outputModeration = await moderateText(content);
    if (!outputModeration.ok || outputModeration.flagged || analysisOutputLooksUnsafe(content)) {
      throw new Error("Feedback isn’t available right now. Your recording is saved.");
    }

    try {
      return JSON.parse(content) as RawAnalysisJson;
    } catch {
      throw new Error("OpenAI analysis returned invalid JSON.");
    }
  }

  const parseOpts = {
    planet: String(input.planet),
    forceInsufficientJourneyMetrics: forceInsufficient,
    model,
    acousticAvailable: input.acousticMetrics?.available === true,
  };

  try {
    return parseAnalysisJson(
      await requestAnalysis(),
      transcript,
      includeComparison,
      parseOpts,
    );
  } catch (error) {
    if (!includeComparison) throw error;
    return parseAnalysisJson(
      await requestAnalysis(),
      transcript,
      includeComparison,
      parseOpts,
    );
  }
}

/**
 * Real analysis entry point. Throws if no provider is configured.
 * Never returns fabricated coaching content.
 *
 * Accepts either the canonical SessionAnalysisInput or legacy build args.
 */
export async function generateSessionAnalysis(
  input: SessionAnalysisInput | BuildSessionAnalysisInputArgs,
  userId?: string | null,
): Promise<GenerateAnalysisResult> {
  const status = getAnalysisProviderStatus();
  if (!status.available) {
    throw new Error(status.reason);
  }

  const normalized: SessionAnalysisInput =
    "questionPrompt" in input && "speechMetrics" in input
      ? (input as SessionAnalysisInput)
      : buildSessionAnalysisInput(input as BuildSessionAnalysisInputArgs);

  if (status.provider === "openai") {
    return generateWithOpenAI(normalized, userId);
  }

  throw new Error(
    `Analysis provider "${status.provider}" is detected via env but not implemented yet. Use OPENAI_API_KEY.`,
  );
}

export { ANALYSIS_SYSTEM_PROMPT, buildAnalysisUserPayload };
