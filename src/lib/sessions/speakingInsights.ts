import type {
  SpeakingInsightArea,
  SpeakingInsightAreaKey,
  SpeakingInsights,
} from "@/lib/sessions/types";
import { SPEAKING_INSIGHT_AREAS } from "@/lib/sessions/types";

export const SPEAKING_INSIGHT_LABELS: Record<SpeakingInsightAreaKey, string> = {
  pacing: "Pacing",
  tone: "Tone",
  phrasing: "Phrasing",
  structure: "Structure",
};

export const SPEAKING_INSIGHT_UNAVAILABLE: Record<
  "pacing" | "tone",
  string
> = {
  pacing:
    "There isn't enough clear speech in this recording to comment on pacing. A slightly longer answer in a quiet place usually gives Halo enough to work with.",
  tone: "There isn't enough reliable pitch or energy measurement in this recording to comment on tone. Halo will not guess from the transcript alone.",
};

function asTrimmed(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function parseSpeakingInsightArea(
  raw: unknown,
): SpeakingInsightArea | null {
  if (typeof raw === "string" && raw.trim()) {
    return { body: raw.trim() };
  }
  if (!raw || typeof raw !== "object") return null;
  const body = asTrimmed(
    (raw as Record<string, unknown>).body ??
      (raw as Record<string, unknown>).description ??
      (raw as Record<string, unknown>).text,
  );
  return body ? { body } : null;
}

export function composeSpeakingInsightsBody(
  insights: Pick<
    SpeakingInsights,
    "pacing" | "tone" | "phrasing" | "structure" | "body"
  >,
): string {
  const parts = SPEAKING_INSIGHT_AREAS.map((key) => {
    const body = insights[key]?.body?.trim();
    return body ? `${SPEAKING_INSIGHT_LABELS[key]}. ${body}` : "";
  }).filter(Boolean);
  if (parts.length > 0) return parts.join(" ");
  return insights.body?.trim() ?? "";
}

export function hasStructuredSpeakingInsights(
  insights: SpeakingInsights | null | undefined,
): boolean {
  if (!insights) return false;
  return SPEAKING_INSIGHT_AREAS.some((key) => Boolean(insights[key]?.body?.trim()));
}

export function speakingInsightsPlainText(
  insights: SpeakingInsights | string | null | undefined,
): string {
  if (!insights) return "";
  if (typeof insights === "string") return insights.trim();
  if (hasStructuredSpeakingInsights(insights)) {
    return composeSpeakingInsightsBody(insights);
  }
  return insights.body?.trim() ?? "";
}

export function speakingInsightAreas(
  insights: SpeakingInsights | null | undefined,
): Array<{ key: SpeakingInsightAreaKey; label: string; body: string }> {
  if (!insights) return [];
  return SPEAKING_INSIGHT_AREAS.flatMap((key) => {
    const body = insights[key]?.body?.trim();
    return body
      ? [{ key, label: SPEAKING_INSIGHT_LABELS[key], body }]
      : [];
  });
}
