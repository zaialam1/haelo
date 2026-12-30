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
import { getAnalysisProviderStatus } from "@/lib/sessions/analysisProvider";
import { parseMyVoiceSpeakingInsights } from "./speakingInsights";
import {
  buildMyVoiceSpeakingInsightsUserPrompt,
  MY_VOICE_SPEAKING_INSIGHTS_SYSTEM_PROMPT,
} from "./speakingInsightsPrompt";
import type {
  MyVoiceSpeakingInsights,
  MyVoiceSynthesisInput,
} from "./types";
import { SPEAKING_INSIGHT_AREAS } from "@/lib/sessions/types";

function tidyInsights(
  insights: MyVoiceSpeakingInsights,
): MyVoiceSpeakingInsights {
  if (!insights) return null;
  if (typeof insights === "string") return tidyGeneratedCopy(insights);
  const next: Record<string, string> = {};
  for (const key of SPEAKING_INSIGHT_AREAS) {
    const body = insights[key]?.trim();
    if (body) next[key] = tidyGeneratedCopy(body);
  }
  return Object.keys(next).length > 0 ? next : null;
}

export async function generateMyVoiceSpeakingInsights(
  input: MyVoiceSynthesisInput,
  userId?: string | null,
): Promise<MyVoiceSpeakingInsights> {
  const status = getAnalysisProviderStatus();
  if (!status.available || status.provider !== "openai") return null;

  const apiKey = getOpenAIApiKey();
  if (!apiKey) return null;

  if (input.responses.length < 2) return null;

  const payload = {
    evidenceSessionCount: input.evidenceSessionCount,
    planetCoverage: input.planetCoverage,
    timeRange: input.timeRange,
    speakingEvidence: input.speakingEvidence,
    responses: input.responses.map((item) => ({
      recordedAt: item.recordedAt,
      planet: item.planet,
      period: item.period,
      questionText: item.questionText,
      questionKind: item.questionKind,
      transcript: item.transcript,
      firstAttemptTranscript: item.firstAttemptTranscript ?? null,
      speakingInsightNotes: item.speakingInsightNotes ?? null,
    })),
  };

  const userPrompt = buildMyVoiceSpeakingInsightsUserPrompt(
    JSON.stringify(payload, null, 2),
  );
  const inputModeration = await moderateText(userPrompt);
  if (!inputModeration.ok || inputModeration.flagged) {
    throw new Error("My Voice isn’t available right now.");
  }

  const model = getOpenAIAnalysisModel();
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
          temperature: 0.4,
          messages: [
            {
              role: "system",
              content: `${MY_VOICE_SPEAKING_INSIGHTS_SYSTEM_PROMPT}\n\n${YOUTH_SAFETY_PROMPT_RULES}`,
            },
            { role: "user", content: userPrompt },
          ],
        }),
        userId,
      ),
    ),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(
      `OpenAI My Voice speaking insights failed (${response.status}): ${errText.slice(0, 200)}`,
    );
  }

  const json = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const contentText = json.choices?.[0]?.message?.content;
  if (!contentText) {
    throw new Error("OpenAI returned empty My Voice speaking insights.");
  }

  const outputModeration = await moderateText(contentText);
  if (
    !outputModeration.ok ||
    outputModeration.flagged ||
    analysisOutputLooksUnsafe(contentText)
  ) {
    throw new Error("My Voice isn’t available right now.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(contentText) as unknown;
  } catch {
    throw new Error("My Voice speaking insights returned invalid JSON.");
  }

  return tidyInsights(parseMyVoiceSpeakingInsights(parsed));
}
