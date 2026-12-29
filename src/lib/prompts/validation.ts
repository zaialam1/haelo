import { ALL_PROMPTS, PROMPTS_BY_PLANET } from "./catalog";
import type {
  DisplayLevel,
  HaloPrompt,
  Planet,
  PromptBankCategory,
  PromptChallenge,
  PromptDepth,
  PromptFormat,
  PromptSkill,
} from "./types";
import {
  PLANETS,
  PROMPT_BANK_CATEGORIES,
  PROMPT_FORMATS,
  PROMPT_SENSITIVITIES,
  SKILLS_BY_PLANET,
} from "./types";

const DEPTHS: readonly PromptDepth[] = ["light", "personal", "deep"];
const CHALLENGES: readonly PromptChallenge[] = [
  "beginner",
  "developing",
  "stretch",
];
const LEVELS: readonly DisplayLevel[] = [1, 2, 3, 4, 5];

const STANDALONE_FOLLOWUPS = [
  /^why\??$/i,
  /^say that out loud\.?$/i,
  /^what might you have said\??$/i,
  /^what might be a better response\??$/i,
  /^what helped you do that\??$/i,
  /^what caused the change\??$/i,
  /^what changed it\??$/i,
  /^do you like that role\??$/i,
  /^why did it matter\??$/i,
  /^what happened that made it easier\??$/i,
];

export type PromptValidationIssue = {
  code: string;
  message: string;
  promptId?: string;
  planet?: Planet;
};

export type PromptValidationResult = {
  ok: boolean;
  issues: PromptValidationIssue[];
  counts: Record<Planet, number> & { total: number };
};

function isDepth(value: string): value is PromptDepth {
  return (DEPTHS as readonly string[]).includes(value);
}

function isChallenge(value: string): value is PromptChallenge {
  return (CHALLENGES as readonly string[]).includes(value);
}

function isDisplayLevel(value: number): value is DisplayLevel {
  return (LEVELS as readonly number[]).includes(value);
}

export function validatePromptBank(
  prompts: readonly HaloPrompt[] = ALL_PROMPTS,
): PromptValidationResult {
  const issues: PromptValidationIssue[] = [];
  const counts = {
    express: 0,
    stand: 0,
    connect: 0,
    explore: 0,
    total: prompts.length,
  } as Record<Planet, number> & { total: number };

  const seenIds = new Set<string>();

  for (const planet of PLANETS) {
    const planetPrompts = prompts.filter((p) => p.planet === planet);
    counts[planet] = planetPrompts.length;

    if (planetPrompts.length !== 150) {
      issues.push({
        code: "count",
        planet,
        message: `Expected 150 prompts for ${planet}, found ${planetPrompts.length}. Do not invent fillers.`,
      });
    }

    for (let i = 1; i <= 150; i++) {
      const expectedId = `${planet}_${String(i).padStart(3, "0")}`;
      const found = planetPrompts.find((p) => p.id === expectedId);
      if (!found) {
        issues.push({
          code: "missing_id",
          planet,
          promptId: expectedId,
          message: `Missing expected id ${expectedId}`,
        });
      }
    }
  }

  if (prompts.length !== 600) {
    issues.push({
      code: "total",
      message: `Expected 600 total prompts, found ${prompts.length}.`,
    });
  }

  for (const prompt of prompts) {
    if (seenIds.has(prompt.id)) {
      issues.push({
        code: "duplicate_id",
        promptId: prompt.id,
        planet: prompt.planet,
        message: `Duplicate id ${prompt.id}`,
      });
    }
    seenIds.add(prompt.id);

    if (!prompt.id) {
      issues.push({
        code: "missing_field",
        planet: prompt.planet,
        message: "Prompt missing id",
      });
    }
    if (!prompt.planet) {
      issues.push({
        code: "missing_field",
        promptId: prompt.id,
        message: "Prompt missing planet",
      });
    }
    if (!prompt.category) {
      issues.push({
        code: "missing_field",
        promptId: prompt.id,
        planet: prompt.planet,
        message: "Prompt missing category",
      });
    } else if (
      !(PROMPT_BANK_CATEGORIES as readonly string[]).includes(prompt.category)
    ) {
      issues.push({
        code: "category",
        promptId: prompt.id,
        planet: prompt.planet,
        message: `Invalid approved-bank category ${String(prompt.category)}`,
      });
    }
    if (!prompt.prompt || !prompt.prompt.trim()) {
      issues.push({
        code: "empty_prompt",
        promptId: prompt.id,
        planet: prompt.planet,
        message: "Prompt text is empty",
      });
    }
    if (!isDepth(prompt.depth)) {
      issues.push({
        code: "depth",
        promptId: prompt.id,
        planet: prompt.planet,
        message: `Invalid depth ${String(prompt.depth)}`,
      });
    }
    if (!isChallenge(prompt.challenge)) {
      issues.push({
        code: "challenge",
        promptId: prompt.id,
        planet: prompt.planet,
        message: `Invalid challenge ${String(prompt.challenge)}`,
      });
    }
    if (!isDisplayLevel(prompt.displayLevel)) {
      issues.push({
        code: "displayLevel",
        promptId: prompt.id,
        planet: prompt.planet,
        message: `Invalid displayLevel ${String(prompt.displayLevel)}`,
      });
    }

    const allowedSkills = SKILLS_BY_PLANET[prompt.planet] as readonly PromptSkill[];
    if (!allowedSkills.includes(prompt.skill as PromptSkill)) {
      issues.push({
        code: "skill",
        promptId: prompt.id,
        planet: prompt.planet,
        message: `Skill "${prompt.skill}" is not allowed for planet ${prompt.planet}`,
      });
    }

    if (prompt.planet && !PROMPTS_BY_PLANET[prompt.planet]) {
      issues.push({
        code: "planet",
        promptId: prompt.id,
        message: `Unknown planet ${String(prompt.planet)}`,
      });
    }

    if (!prompt.format || !(PROMPT_FORMATS as readonly string[]).includes(prompt.format)) {
      issues.push({
        code: "format",
        promptId: prompt.id,
        planet: prompt.planet,
        message: `Missing or invalid format ${String(prompt.format)}`,
      });
    }
    if (!prompt.psychologicalObjective?.trim()) {
      issues.push({
        code: "psychologicalObjective",
        promptId: prompt.id,
        planet: prompt.planet,
        message: "Missing psychologicalObjective",
      });
    }
    if (!prompt.communicationTask?.trim()) {
      issues.push({
        code: "communicationTask",
        promptId: prompt.id,
        planet: prompt.planet,
        message: "Missing communicationTask",
      });
    }
    if (!prompt.sensitivity || !(PROMPT_SENSITIVITIES as readonly string[]).includes(prompt.sensitivity)) {
      issues.push({
        code: "sensitivity",
        promptId: prompt.id,
        planet: prompt.planet,
        message: `Missing or invalid sensitivity ${String(prompt.sensitivity)}`,
      });
    }

    const trimmed = prompt.prompt.trim();
    if (
      STANDALONE_FOLLOWUPS.some((pattern) => pattern.test(trimmed)) ||
      trimmed.split(/\s+/).length < 4
    ) {
      issues.push({
        code: "standalone_context",
        promptId: prompt.id,
        planet: prompt.planet,
        message: `Prompt is not understandable on its own: "${trimmed}"`,
      });
    }
  }

  for (const planet of PLANETS) {
    const planetPrompts = prompts.filter((p) => p.planet === planet);
    const formats: Record<PromptFormat, number> = {
      scenario: 0,
      reflection: 0,
      opinion: 0,
      light: 0,
    };
    const categories: Record<PromptBankCategory, number> = {
      real_life_scenario: 0,
      introspective: 0,
    };
    for (const prompt of planetPrompts) {
      if (prompt.format) formats[prompt.format] += 1;
      if (
        prompt.category === "real_life_scenario" ||
        prompt.category === "introspective"
      ) {
        categories[prompt.category] += 1;
      }
    }
    if (formats.scenario !== 75) {
      issues.push({
        code: "format_distribution",
        planet,
        message: `${planet} needs 75 scenario prompts, found ${formats.scenario}.`,
      });
    }
    if (formats.reflection !== 75) {
      issues.push({
        code: "format_distribution",
        planet,
        message: `${planet} needs 75 reflection prompts, found ${formats.reflection}.`,
      });
    }
    if (categories.real_life_scenario !== 75 || categories.introspective !== 75) {
      issues.push({
        code: "category_distribution",
        planet,
        message: `${planet} needs 75 real-life scenarios and 75 introspective questions.`,
      });
    }

    for (const level of LEVELS) {
      const levelPrompts = planetPrompts.filter((p) => p.displayLevel === level);
      if (levelPrompts.length !== 30) {
        issues.push({
          code: "level_count",
          planet,
          message: `${planet} level ${level} needs 30 prompts, found ${levelPrompts.length}.`,
        });
      }
      const scenarios = levelPrompts.filter(
        (p) => p.category === "real_life_scenario",
      ).length;
      const introspective = levelPrompts.filter(
        (p) => p.category === "introspective",
      ).length;
      if (scenarios !== 15 || introspective !== 15) {
        issues.push({
          code: "level_category_count",
          planet,
          message: `${planet} level ${level} needs 15 real-life scenarios and 15 introspective questions, found ${scenarios} and ${introspective}.`,
        });
      }
    }
  }

  return {
    ok: issues.length === 0,
    issues,
    counts,
  };
}
