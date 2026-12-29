import { CONNECT_PROMPTS } from "./connect";
import { EXPLORE_PROMPTS } from "./explore";
import { EXPRESS_PROMPTS } from "./express";
import { STAND_PROMPTS } from "./stand";
import { AUDIENCE_EXPANSION_PREVIOUS_TEXTS } from "./audienceExpansionPreviousTexts";
import { LEGACY_PROMPT_TEXTS } from "./legacyTexts";
import { PREVIOUS_BANK_PROMPT_TEXTS } from "./previousBankTexts";
import type { HaloPrompt, Planet } from "./types";
import { PLANETS } from "./types";

export const PROMPTS_BY_PLANET: Record<Planet, readonly HaloPrompt[]> = {
  express: EXPRESS_PROMPTS,
  stand: STAND_PROMPTS,
  connect: CONNECT_PROMPTS,
  explore: EXPLORE_PROMPTS,
};

/** Flat curriculum across all four planets — 600 prompts. */
export const ALL_PROMPTS: readonly HaloPrompt[] = PLANETS.flatMap(
  (planet) => PROMPTS_BY_PLANET[planet],
);

const BY_ID = new Map(ALL_PROMPTS.map((p) => [p.id, p]));

export function getPromptById(id: string): HaloPrompt | undefined {
  return BY_ID.get(id);
}

export function getPromptsForPlanet(planet: Planet): readonly HaloPrompt[] {
  return PROMPTS_BY_PLANET[planet];
}

export function isPlanet(value: string): value is Planet {
  return (PLANETS as readonly string[]).includes(value);
}

export {
  AUDIENCE_EXPANSION_PREVIOUS_TEXTS,
  LEGACY_PROMPT_TEXTS,
  PREVIOUS_BANK_PROMPT_TEXTS,
};

function normalizePromptText(text: string): string {
  return text
    .trim()
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ");
}

/** Current catalog text, falling back to earlier wording if needed. */
export function getPromptTextForLookup(id: string): string | undefined {
  return (
    getPromptById(id)?.prompt ??
    AUDIENCE_EXPANSION_PREVIOUS_TEXTS[id] ??
    PREVIOUS_BANK_PROMPT_TEXTS[id] ??
    LEGACY_PROMPT_TEXTS[id]
  );
}

/**
 * Historical wording for a reused prompt ID.
 * Prefer the session snapshot, then the wording that was live before the
 * audience-expansion replacements, then the previous approved bank, then
 * even older legacy wording. Never substitute the newly approved question
 * when a historical snapshot or previous text exists.
 */
export function getHistoricalPromptText(
  id: string,
  snapshot?: string | null,
): string | undefined {
  const fromSnapshot = snapshot?.trim();
  if (fromSnapshot) return fromSnapshot;
  return (
    AUDIENCE_EXPANSION_PREVIOUS_TEXTS[id] ??
    PREVIOUS_BANK_PROMPT_TEXTS[id] ??
    LEGACY_PROMPT_TEXTS[id] ??
    getPromptById(id)?.prompt
  );
}

/** True when the stored snapshot still matches the current catalog wording. */
export function snapshotMatchesCurrentPrompt(
  id: string | null | undefined,
  snapshot: string | null | undefined,
): boolean {
  if (!id || !snapshot?.trim()) return false;
  const current = getPromptById(id)?.prompt;
  if (!current) return false;
  return normalizePromptText(current) === normalizePromptText(snapshot);
}
