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
import type { SessionAnalysisInput } from "@/lib/sessions/analysisInput";
import { getAnalysisProviderStatus } from "@/lib/sessions/analysisProvider";
import { parseSpeakingInsights } from "@/lib/sessions/feedbackPayload";
import { stripUngroundedQuotes } from "@/lib/sessions/quoteGrounding";
import {
  composeSpeakingInsightsBody,
  hasStructuredSpeakingInsights,
  SPEAKING_INSIGHT_UNAVAILABLE,
} from "@/lib/sessions/speakingInsights";
import {
  pacingEvidenceIsSufficient,
  toneEvidenceIsSufficient,
} from "@/lib/sessions/speakingInsightsAcoustics";
import {
  buildSpeakingInsightsUserPayload,
  SPEAKING_INSIGHTS_SYSTEM_PROMPT,
} from "@/lib/sessions/speakingInsightsPrompt";
import type { SpeakingInsights } from "@/lib/sessions/types";
import { SPEAKING_INSIGHT_AREAS } from "@/lib/sessions/types";

function tidyArea(
  body: string | undefined,
  transcript: string,
): { body: string } | null {
  if (!body?.trim()) return null;
  return {
    body: stripUngroundedQuotes(tidyGeneratedCopy(body.trim()), transcript),
  };
}

export function finalizeSpeakingInsights(
  raw: unknown,
  transcript: string,
  acousticSufficient: boolean | { pacing: boolean; tone: boolean },
): SpeakingInsights | null {
  const parsed = parseSpeakingInsights(raw);
  if (!parsed) return null;

  const pacingOk =
    typeof acousticSufficient === "boolean"
      ? acousticSufficient
      : acousticSufficient.pacing;
  const toneOk =
    typeof acousticSufficient === "boolean"
      ? acousticSufficient
      : acousticSufficient.tone;

  const next: SpeakingInsights = {
    body: "",
    pacing: tidyArea(parsed.pacing?.body, transcript),
    tone: tidyArea(parsed.tone?.body, transcript),
    phrasing: tidyArea(parsed.phrasing?.body, transcript),
    structure: tidyArea(parsed.structure?.body, transcript),
  };

  if (!pacingOk) {
    next.pacing = { body: SPEAKING_INSIGHT_UNAVAILABLE.pacing };
  } else if (!next.pacing) {
    next.pacing = {
      body: "The pacing measurements for this recording weren't clear enough to add a more specific note.",
    };
  }

  if (!toneOk) {
    next.tone = { body: SPEAKING_INSIGHT_UNAVAILABLE.tone };
  } else if (!next.tone) {
    next.tone = {
      body: "The tone measurements for this recording weren't clear enough to add a more specific note.",
    };
  }

  if (!next.phrasing && !next.structure && !hasStructuredSpeakingInsights(parsed)) {
    return parsed.body ? { body: tidyGeneratedCopy(parsed.body) } : null;
  }

  if (!next.phrasing || !next.structure) {
    if (!next.phrasing && !next.structure) return null;
  }

  next.body = composeSpeakingInsightsBody(next);
  return next.body ? next : null;
}

async function requestSpeakingInsightsJson(
  input: SessionAnalysisInput,
  userId?: string | null,
): Promise<unknown> {
  const apiKey = getOpenAIApiKey();
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not set.");
  }

  const model = getOpenAIAnalysisModel();
  const userPayload = buildSpeakingInsightsUserPayload(input);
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
          temperature: 0.3,
          messages: [
            {
              role: "system",
              content: `${SPEAKING_INSIGHTS_SYSTEM_PROMPT}\n\n${YOUTH_SAFETY_PROMPT_RULES}`,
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
      `OpenAI speaking insights failed (${response.status})${detail ? `: ${detail.slice(0, 240)}` : "."}`,
    );
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: unknown } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("OpenAI speaking insights returned empty content.");
  }
  const outputModeration = await moderateText(content);
  if (
    !outputModeration.ok ||
    outputModeration.flagged ||
    analysisOutputLooksUnsafe(content)
  ) {
    throw new Error("Speaking insights aren't available right now.");
  }

  try {
    return JSON.parse(content) as unknown;
  } catch {
    throw new Error("OpenAI speaking insights returned invalid JSON.");
  }
}

/**
 * Generate structured Speaking Insights for one spoken answer.
 * Never invents delivery notes.
 */
export async function generateSpeakingInsights(
  input: SessionAnalysisInput,
  userId?: string | null,
): Promise<SpeakingInsights | null> {
  const transcript = input.transcript?.trim() ?? "";
  if (!transcript) return null;

  const status = getAnalysisProviderStatus();
  if (!status.available || status.provider !== "openai") return null;

  const raw = await requestSpeakingInsightsJson(input, userId);
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    const allNull = SPEAKING_INSIGHT_AREAS.every((key) => obj[key] == null);
    if (allNull) return null;
  }

  return finalizeSpeakingInsights(raw, transcript, {
    pacing: pacingEvidenceIsSufficient(input.acousticMetrics),
    tone: toneEvidenceIsSufficient(input.acousticMetrics),
  });
}
