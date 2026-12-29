/**
 * Confirm the live regular-practice bank matches the approved 600 questions
 * exactly: wording, planet, level, and category. Does not rewrite content.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ALL_PROMPTS, getPromptById } from "../src/lib/prompts/catalog";
import { ALL_ORBITS } from "../src/lib/orbits/catalog";
import { validatePromptBank } from "../src/lib/prompts/validation";
import type { Planet } from "../src/lib/prompts/types";

const APPROVED_PATH = resolve(
  "scripts/approved/Halo_All_600_Approved_Questions.md",
);

const PLANET_HEADERS: Record<string, Planet> = {
  Express: "express",
  Stand: "stand",
  Connect: "connect",
  Explore: "explore",
};

type ApprovedQuestion = {
  id: string;
  planet: Planet;
  prompt: string;
  displayLevel: 1 | 2 | 3 | 4 | 5;
  category: "real_life_scenario" | "introspective";
};

function parseApprovedBank(markdown: string): ApprovedQuestion[] {
  const splits = markdown.split(/^## Halo — (\w+) question bank\s*$/m);
  const questions: ApprovedQuestion[] = [];

  for (let i = 1; i < splits.length; i += 2) {
    const planet = PLANET_HEADERS[splits[i] ?? ""];
    const body = splits[i + 1] ?? "";
    if (!planet) {
      throw new Error(`Unknown planet header: ${splits[i]}`);
    }

    let displayLevel: ApprovedQuestion["displayLevel"] | null = null;
    let category: ApprovedQuestion["category"] | null = null;

    for (const rawLine of body.split("\n")) {
      const line = rawLine.trimEnd();
      const levelMatch = line.match(/^### Level ([1-5]) — /);
      if (levelMatch) {
        displayLevel = Number(levelMatch[1]) as ApprovedQuestion["displayLevel"];
        category = null;
        continue;
      }
      if (
        line.startsWith("#### Real-life scenarios") ||
        line.startsWith("#### Realistic scenarios")
      ) {
        category = "real_life_scenario";
        continue;
      }
      if (line.startsWith("#### Introspective questions")) {
        category = "introspective";
        continue;
      }
      const questionMatch = line.match(/^(\d{3}) \| (.+)$/);
      if (!questionMatch) continue;
      if (!displayLevel || !category) {
        throw new Error(
          `${planet} ${questionMatch[1]} is missing level or category`,
        );
      }
      questions.push({
        id: `${planet}_${questionMatch[1]}`,
        planet,
        prompt: questionMatch[2] ?? "",
        displayLevel,
        category,
      });
    }
  }

  return questions;
}

const approved = parseApprovedBank(readFileSync(APPROVED_PATH, "utf8"));
assert.equal(approved.length, 600, `approved count ${approved.length}`);

const seenApproved = new Set<string>();
const seenWording = new Map<string, string>();
for (const item of approved) {
  assert.equal(seenApproved.has(item.id), false, `duplicate approved id ${item.id}`);
  seenApproved.add(item.id);
  const wordingKey = `${item.planet}::${item.prompt}`;
  const prior = seenWording.get(wordingKey);
  assert.equal(prior, undefined, `duplicate wording ${item.id} and ${prior}`);
  seenWording.set(wordingKey, item.id);

  const current = getPromptById(item.id);
  assert.ok(current, `missing live prompt ${item.id}`);
  assert.equal(current!.planet, item.planet, item.id);
  assert.equal(current!.prompt, item.prompt, `wording changed for ${item.id}`);
  assert.equal(current!.displayLevel, item.displayLevel, item.id);
  assert.equal(current!.category, item.category, item.id);
}

assert.equal(ALL_PROMPTS.length, 600);
for (const prompt of ALL_PROMPTS) {
  assert.equal(seenApproved.has(prompt.id), true, `unexpected live id ${prompt.id}`);
}

const bank = validatePromptBank(ALL_PROMPTS);
assert.equal(bank.ok, true, JSON.stringify(bank.issues.slice(0, 12)));

assert.equal(ALL_ORBITS.length, 50, `guided scenarios ${ALL_ORBITS.length}`);
const orbitQuestions = ALL_ORBITS.reduce(
  (sum, orbit) => sum + orbit.questions.length,
  0,
);
assert.equal(orbitQuestions, 300, `guided scenario questions ${orbitQuestions}`);

console.log("Approved question bank validation");
console.log("--------------------------------");
console.log("600 approved questions match live wording, levels, and categories.");
console.log("50 guided scenarios and 300 scenario questions are unchanged in count.");
