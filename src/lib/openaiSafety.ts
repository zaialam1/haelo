import { createHash } from "node:crypto";
import { getOpenAIApiKey } from "@/lib/openai";

export type ModerationResult =
  | { ok: true; flagged: boolean; categories: string[] }
  | { ok: false; message: string };

const BLOCK_CATEGORIES = [
  "sexual",
  "sexual/minors",
  "harassment",
  "harassment/threatening",
  "hate",
  "hate/threatening",
  "violence",
  "violence/graphic",
  "self-harm",
  "self-harm/intent",
  "self-harm/instructions",
] as const;

export function safetyIdentifierForUser(userId: string): string {
  return createHash("sha256").update(`halo:${userId}`).digest("hex");
}

export async function moderateText(input: string): Promise<ModerationResult> {
  const apiKey = getOpenAIApiKey();
  if (!apiKey) {
    return { ok: false, message: "Moderation is not configured." };
  }
  const text = input.trim();
  if (!text) return { ok: true, flagged: false, categories: [] };

  try {
    const response = await fetch("https://api.openai.com/v1/moderations", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "omni-moderation-latest",
        input: text.slice(0, 8000),
      }),
    });
    if (!response.ok) {
      return { ok: false, message: "Could not complete the safety check." };
    }
    const payload = (await response.json()) as {
      results?: Array<{
        flagged?: boolean;
        categories?: Record<string, boolean>;
      }>;
    };
    const result = payload.results?.[0];
    const categories = BLOCK_CATEGORIES.filter(
      (key) => result?.categories?.[key],
    );
    return {
      ok: true,
      flagged: Boolean(result?.flagged) || categories.length > 0,
      categories,
    };
  } catch {
    return { ok: false, message: "Could not complete the safety check." };
  }
}

export function moderationLooksLikeCrisis(categories: string[]): boolean {
  return categories.some((category) => category.startsWith("self-harm"));
}

export function withSafetyIdentifier<T extends Record<string, unknown>>(
  body: T,
  userId?: string | null,
): T & { safety_identifier?: string } {
  if (!userId) return body;
  return { ...body, safety_identifier: safetyIdentifierForUser(userId) };
}

export function analysisOutputLooksUnsafe(text: string): boolean {
  return /\b(you (have|seem|sound) (anxious|depressed|traumatized|bipolar)|diagnos(e|is|ed)|personality disorder|you are (an introvert|an extrovert))\b/i.test(
    text,
  );
}

export const YOUTH_SAFETY_PROMPT_RULES = `YOUTH SAFETY:
- The audience includes teenagers and young adults. Keep every reply age-appropriate, including for users as young as 13.
- Do not include sexual content, graphic violence, graphic self-harm, dangerous challenges, disordered eating advice, or appearance shaming.
- Do not diagnose, and do not infer anxiety, depression, trauma, personality, or emotion from voice, pauses, pitch, or word choice.
- Observations about pacing, pauses, structure, clarity, and delivery are allowed when the transcript or metrics support them.
- If the user describes danger, abuse, or self-harm, do not coach speaking. Encourage a trusted adult or local emergency services. Halo cannot monitor emergencies.`;
