/**
 * Parse + validate My Voice structured JSON.
 * New summaries use adaptive sections. Stored legacy summaries still parse.
 */

import { tidyGeneratedCopy } from "@/lib/ai/brandVoice";
import type { VoicePlanetId } from "@/lib/home/voicePlanets";
import { getOrbitByKey } from "@/lib/orbits/catalog";
import {
  myVoiceSpeakingInsightsPlainText,
  parseMyVoiceSpeakingInsights,
} from "./speakingInsights";
import type {
  MyVoiceAdaptiveSummaryContent,
  MyVoiceExploreNext,
  MyVoiceLegacySummaryContent,
  MyVoiceSection,
  MyVoiceSpeakingInsights,
  MyVoiceSummaryContent,
} from "./types";
import { isAdaptiveMyVoiceContent } from "./types";

const PLANETS = new Set<VoicePlanetId>([
  "connect",
  "stand",
  "explore",
  "express",
]);

function requireNonEmptyString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`My Voice summary missing ${field}.`);
  }
  return tidyGeneratedCopy(value.trim());
}

function optionalTidied(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  return tidyGeneratedCopy(value.trim());
}

function parseTidiedSpeakingInsights(raw: unknown): MyVoiceSpeakingInsights {
  const parsed = parseMyVoiceSpeakingInsights(raw);
  if (!parsed) return null;
  if (typeof parsed === "string") return tidyGeneratedCopy(parsed);
  return {
    pacing: parsed.pacing ? tidyGeneratedCopy(parsed.pacing) : null,
    tone: parsed.tone ? tidyGeneratedCopy(parsed.tone) : null,
    phrasing: parsed.phrasing ? tidyGeneratedCopy(parsed.phrasing) : null,
    structure: parsed.structure ? tidyGeneratedCopy(parsed.structure) : null,
  };
}

function approximateWordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function parsePlanet(value: unknown): VoicePlanetId | null {
  if (typeof value !== "string") return null;
  const planet = value.trim().toLowerCase();
  return PLANETS.has(planet as VoicePlanetId)
    ? (planet as VoicePlanetId)
    : null;
}

function parseSections(raw: unknown): MyVoiceSection[] {
  if (!Array.isArray(raw)) {
    throw new Error("My Voice summary missing sections.");
  }
  const sections: MyVoiceSection[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const obj = entry as Record<string, unknown>;
    const title = requireNonEmptyString(obj.title, "section title");
    const body = requireNonEmptyString(obj.body, "section body");
    sections.push({ title, body });
    if (sections.length >= 5) break;
  }
  if (sections.length === 0) {
    throw new Error("My Voice summary needs at least one section.");
  }
  return sections;
}

function parseExploreNext(raw: unknown): MyVoiceExploreNext | null {
  if (!raw) return null;
  if (typeof raw === "string" && raw.trim()) {
    return { planet: null, body: tidyGeneratedCopy(raw.trim()) };
  }
  if (typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const body = optionalTidied(obj.body ?? obj.suggestion ?? obj.text);
  if (!body) return null;
  const requestedKey =
    typeof obj.scenarioKey === "string" ? obj.scenarioKey.trim() : "";
  if (requestedKey) {
    const orbit = getOrbitByKey(requestedKey);
    // The body would describe a scenario that does not exist.
    if (!orbit?.isActive) return null;
    return {
      planet: orbit.homePlanet,
      body,
      scenarioKey: orbit.orbitKey,
      scenarioTitle: orbit.title,
    };
  }
  return {
    planet: parsePlanet(obj.planet),
    body,
    scenarioKey: null,
    scenarioTitle: null,
  };
}

function adaptiveWordCount(content: MyVoiceAdaptiveSummaryContent): number {
  const parts = [
    ...content.sections.flatMap((section) => [section.title, section.body]),
    content.exploreNext?.body ?? "",
  ];
  return approximateWordCount(parts.join(" "));
}

function speakingInsightsWordCount(
  content: MyVoiceAdaptiveSummaryContent,
): number {
  return approximateWordCount(
    myVoiceSpeakingInsightsPlainText(content.speakingInsights),
  );
}

function legacyWordCount(content: MyVoiceLegacySummaryContent): number {
  return approximateWordCount(
    [
      content.openingSynthesis,
      content.takingShape,
      content.stillExploring,
      content.acrossYourVoice,
      content.carryForward ?? "",
    ].join(" "),
  );
}

/**
 * Soft length guard. Throws only when the model runs away.
 */
export function assertMyVoiceLengthReasonable(
  content: MyVoiceSummaryContent,
): void {
  const words = isAdaptiveMyVoiceContent(content)
    ? adaptiveWordCount(content)
    : legacyWordCount(content);
  const limit = isAdaptiveMyVoiceContent(content) ? 480 : 320;
  if (words > limit) {
    throw new Error(
      `My Voice summary too long (${words} words). Expected a shorter reflection.`,
    );
  }
  if (isAdaptiveMyVoiceContent(content)) {
    const insightWords = speakingInsightsWordCount(content);
    if (insightWords > 420) {
      throw new Error(
        `My Voice speaking insights too long (${insightWords} words). Expected a shorter reflection.`,
      );
    }
  }
}

function parseLegacyMyVoiceJson(
  parsed: Record<string, unknown>,
): MyVoiceLegacySummaryContent {
  const carryForward = optionalTidied(parsed.carryForward);
  const content: MyVoiceLegacySummaryContent = {
    schemaVersion: 1,
    openingSynthesis: requireNonEmptyString(
      parsed.openingSynthesis,
      "openingSynthesis",
    ),
    takingShape: requireNonEmptyString(parsed.takingShape, "takingShape"),
    stillExploring: requireNonEmptyString(
      parsed.stillExploring,
      "stillExploring",
    ),
    acrossYourVoice: requireNonEmptyString(
      parsed.acrossYourVoice,
      "acrossYourVoice",
    ),
    carryForward,
  };
  assertMyVoiceLengthReasonable(content);
  return content;
}

function parseAdaptiveMyVoiceJson(
  parsed: Record<string, unknown>,
): MyVoiceAdaptiveSummaryContent {
  const content: MyVoiceAdaptiveSummaryContent = {
    schemaVersion: 2,
    sections: parseSections(parsed.sections),
    exploreNext: parseExploreNext(parsed.exploreNext),
    speakingInsights: parseTidiedSpeakingInsights(parsed.speakingInsights),
  };
  assertMyVoiceLengthReasonable(content);
  return content;
}

export function parseMyVoiceSummaryJson(raw: string): MyVoiceSummaryContent {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    throw new Error("My Voice summary returned invalid JSON.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("My Voice summary returned invalid JSON.");
  }
  const obj = parsed as Record<string, unknown>;
  if (Array.isArray(obj.sections)) {
    return parseAdaptiveMyVoiceJson(obj);
  }
  return parseLegacyMyVoiceJson(obj);
}

/** New generations must use the adaptive schema. */
export function parseGeneratedMyVoiceJson(
  raw: string,
): MyVoiceAdaptiveSummaryContent {
  const content = parseMyVoiceSummaryJson(raw);
  if (!isAdaptiveMyVoiceContent(content)) {
    throw new Error("My Voice summary used an outdated schema.");
  }
  return content;
}

/** Validate a stored jsonb row shape. Accepts legacy and adaptive summaries. */
export function parseStoredMyVoiceContent(
  value: unknown,
): MyVoiceSummaryContent | null {
  if (!value || typeof value !== "object") return null;
  try {
    return parseMyVoiceSummaryJson(JSON.stringify(value));
  } catch {
    return null;
  }
}

export function previousSummaryFromContent(
  content: MyVoiceSummaryContent | null | undefined,
  promptVersion?: string | null,
): {
  promptVersion: string | null;
  sectionTitles: string[];
  nextStep: string | null;
} | null {
  if (!content) return null;
  if (isAdaptiveMyVoiceContent(content)) {
    const next =
      content.exploreNext?.body ??
      content.sections.find((section) =>
        /next|experiment|try|practice/i.test(section.title),
      )?.body ??
      null;
    return {
      promptVersion: promptVersion ?? "2",
      sectionTitles: content.sections.map((section) => section.title),
      nextStep: next,
    };
  }
  return {
    promptVersion: promptVersion ?? "1",
    sectionTitles: [
      "What's consistent",
      "What still varies",
      "Across planets",
      "Something to try",
    ],
    nextStep: content.carryForward ?? null,
  };
}
