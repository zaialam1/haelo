import type {
  MyVoiceSpeakingInsightAreas,
  MyVoiceSpeakingInsights,
} from "./types";
import { SPEAKING_INSIGHT_AREAS } from "@/lib/sessions/types";

function asTrimmed(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function parseMyVoiceSpeakingInsights(
  raw: unknown,
): MyVoiceSpeakingInsights {
  if (!raw) return null;
  if (typeof raw === "string") {
    const body = raw.trim();
    return body ? body : null;
  }
  if (typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.body === "string" && !SPEAKING_INSIGHT_AREAS.some((key) => obj[key])) {
    const body = obj.body.trim();
    return body ? body : null;
  }
  const areas: MyVoiceSpeakingInsightAreas = {};
  let any = false;
  for (const key of SPEAKING_INSIGHT_AREAS) {
    const value = obj[key];
    const body =
      typeof value === "string"
        ? value.trim()
        : value && typeof value === "object"
          ? asTrimmed((value as Record<string, unknown>).body)
          : "";
    if (body) {
      areas[key] = body;
      any = true;
    }
  }
  return any ? areas : asTrimmed(obj.body) || null;
}

export function myVoiceSpeakingInsightsPlainText(
  insights: MyVoiceSpeakingInsights | undefined,
): string {
  if (!insights) return "";
  if (typeof insights === "string") return insights.trim();
  return SPEAKING_INSIGHT_AREAS.map((key) => insights[key]?.trim() ?? "")
    .filter(Boolean)
    .join(" ");
}

export function hasStructuredMyVoiceSpeakingInsights(
  insights: MyVoiceSpeakingInsights | undefined,
): insights is MyVoiceSpeakingInsightAreas {
  if (!insights || typeof insights !== "object") return false;
  return SPEAKING_INSIGHT_AREAS.some(
    (key) => typeof insights[key] === "string" && Boolean(insights[key]?.trim()),
  );
}
