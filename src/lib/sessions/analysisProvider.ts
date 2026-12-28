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
import type { AnalysisEvidence } from "@/lib/sessions/types";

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
  evidence: AnalysisEvidence[];
  experiment: { title: string; instruction: string };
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
  evidence?: unknown;
  experiment?:
    | { title?: unknown; instruction?: unknown; description?: unknown }
    | string;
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
  const whatChanged = requireNonEmptyString(
    source?.whatChanged ?? source?.what_changed ?? raw.comparisonObservation,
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
  const strength = normalizeTitledSection(raw.strength, "What worked");
  const contentSource = raw.content ?? raw.observation;
  const content = normalizeTitledSection(contentSource, "What you said");
  const delivery = raw.delivery
    ? normalizeTitledSection(raw.delivery, "How you said it")
    : null;
  const experimentRaw = normalizeTitledSection(raw.experiment, "Try this", [
    "instruction",
    "description",
  ]);

  const strengthTitle = requireNonEmptyString(strength.title, "strength.title");
  let strengthDescription = requireNonEmptyString(
    strength.description,
    "strength.description",
  );
  strengthDescription = stripUngroundedQuotes(strengthDescription, transcript);
  const observationTitle = requireNonEmptyString(
    content.title,
    "content.title",
  );
  let observationDescription = requireNonEmptyString(
    content.description,
    "content.description",
  );
  const experimentTitle = requireNonEmptyString(
    experimentRaw.title,
    "experiment.title",
  );
  let experimentInstruction = requireNonEmptyString(
    experimentRaw.description,
    "experiment.instruction",
  );

  observationDescription = stripUngroundedQuotes(
    observationDescription,
    transcript,
  );
  experimentInstruction = stripUngroundedQuotes(
    experimentInstruction,
    transcript,
  );

  let deliverySection: { title: string; description: string } | undefined;
  if (delivery?.description) {
    const deliveryTitle = requireNonEmptyString(delivery.title, "delivery.title");
    let deliveryDescription = requireNonEmptyString(
      delivery.description,
      "delivery.description",
    );
    deliveryDescription = stripUngroundedQuotes(deliveryDescription, transcript);
    deliverySection = { title: deliveryTitle, description: deliveryDescription };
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
    evidence: collectObservationEvidence(
      raw.evidence,
      observationDescription,
      transcript,
      { maxItems: 2 },
    ),
    experiment: {
      title: experimentTitle,
      instruction: experimentInstruction,
    },
    analysisSchemaVersion: "2",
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
  if (letterWords.length < 4) {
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
