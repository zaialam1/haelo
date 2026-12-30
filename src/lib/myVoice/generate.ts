/**
 * Generate My Voice synthesis via the shared OpenAI analysis boundary.
 */

import {
  buildOpenAIChatCompletionBody,
  getOpenAIAnalysisModel,
  getOpenAIApiKey,
} from "@/lib/openai";
import { getAnalysisProviderStatus } from "@/lib/sessions/analysisProvider";
import {
  analysisOutputLooksUnsafe,
  moderateText,
  withSafetyIdentifier,
  YOUTH_SAFETY_PROMPT_RULES,
} from "@/lib/openaiSafety";
import {
  findGuessingOthersMinds,
  removeGuessingOthersMinds,
} from "./othersMinds";
import { parseGeneratedMyVoiceJson } from "./parse";
import { buildMyVoiceUserPrompt, MY_VOICE_SYSTEM_PROMPT } from "./prompt";
import { generateMyVoiceSpeakingInsights } from "./speakingInsightsGenerate";
import { MY_VOICE_PROMPT_VERSION } from "./thresholds";
import type {
  MyVoiceAdaptiveSummaryContent,
  MyVoicePreviousSummary,
  MyVoiceSynthesisInput,
} from "./types";

export async function generateMyVoiceSummaryContent(
  input: MyVoiceSynthesisInput,
  userId?: string | null,
  previousSummary?: MyVoicePreviousSummary | null,
): Promise<{
  content: MyVoiceAdaptiveSummaryContent;
  modelVersion: string;
  promptVersion: string;
  modelMetadata: Record<string, unknown>;
}> {
  const status = getAnalysisProviderStatus();
  if (!status.available) {
    throw new Error(status.reason);
  }
  if (status.provider !== "openai") {
    throw new Error("My Voice synthesis currently requires OPENAI_API_KEY.");
  }

  const apiKey = getOpenAIApiKey();
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not set.");
  }
  const model = getOpenAIAnalysisModel();

  const safeInput: MyVoiceSynthesisInput = {
    ...input,
    previousSummary: previousSummary ?? input.previousSummary ?? null,
    speakingEvidence: {
      reliable: input.speakingEvidence.reliable,
      sampleCount: input.speakingEvidence.sampleCount,
      comparable: input.speakingEvidence.comparable,
      notes: input.speakingEvidence.notes,
    },
  };

  const userPrompt = buildMyVoiceUserPrompt(JSON.stringify(safeInput, null, 2));
  const inputModeration = await moderateText(userPrompt);
  if (!inputModeration.ok || inputModeration.flagged) {
    throw new Error("My Voice isn’t available right now.");
  }

  const messages: ChatMessage[] = [
    {
      role: "system",
      content: `${MY_VOICE_SYSTEM_PROMPT}\n\n${YOUTH_SAFETY_PROMPT_RULES}`,
    },
    { role: "user", content: userPrompt },
  ];

  let draft = await requestDraft({ apiKey, model, messages, userId });
  let guesses = findGuessingOthersMinds(draft.content);
  if (guesses.length > 0) {
    draft = await requestDraft({
      apiKey,
      model,
      userId,
      messages: [
        ...messages,
        { role: "assistant", content: draft.contentText },
        {
          role: "user",
          content: `These lines ask them to guess what someone else thinks or feels:\n${guesses
            .map((line) => `- ${line}`)
            .join(
              "\n",
            )}\n\nReturn the full JSON again. Replace those lines with something they can know, say, or ask directly. Keep the rest.`,
        },
      ],
    });
    guesses = findGuessingOthersMinds(draft.content);
  }

  const content =
    guesses.length > 0
      ? removeGuessingOthersMinds(draft.content)
      : draft.content;
  if (!safeInput.speakingEvidence.reliable) {
    content.speakingInsights = null;
  }

  try {
    const speakingInsights = await generateMyVoiceSpeakingInsights(
      safeInput,
      userId,
    );
    if (speakingInsights) {
      content.speakingInsights = speakingInsights;
    }
  } catch (error) {
    console.error("[myVoice] speaking insights failed:", error);
  }

  return {
    content,
    modelVersion: draft.modelVersion,
    promptVersion: MY_VOICE_PROMPT_VERSION,
    modelMetadata: {
      provider: "openai",
      model: draft.modelVersion,
      usage: draft.usage,
    },
  };
}

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

/** One model call, moderated and parsed. */
async function requestDraft(opts: {
  apiKey: string;
  model: string;
  messages: ChatMessage[];
  userId?: string | null;
}): Promise<{
  content: MyVoiceAdaptiveSummaryContent;
  contentText: string;
  modelVersion: string;
  usage: unknown;
}> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${opts.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(
      withSafetyIdentifier(
        buildOpenAIChatCompletionBody({
          model: opts.model,
          temperature: 0.45,
          messages: opts.messages,
        }),
        opts.userId,
      ),
    ),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(
      `OpenAI My Voice synthesis failed (${response.status}): ${errText.slice(0, 200)}`,
    );
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    model?: string;
    usage?: unknown;
  };

  const contentText = payload.choices?.[0]?.message?.content;
  if (!contentText) {
    throw new Error("OpenAI returned an empty My Voice summary.");
  }

  const outputModeration = await moderateText(contentText);
  if (
    !outputModeration.ok ||
    outputModeration.flagged ||
    analysisOutputLooksUnsafe(contentText)
  ) {
    throw new Error("My Voice isn’t available right now.");
  }

  return {
    content: parseGeneratedMyVoiceJson(contentText),
    contentText,
    modelVersion: payload.model ?? opts.model,
    usage: payload.usage ?? null,
  };
}
