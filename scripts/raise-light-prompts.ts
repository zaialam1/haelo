/**
 * Raise light/fun prompt share toward 15% while keeping scenarios at 40%.
 * Reused IDs keep historical snapshots. Previous wording is stored in
 * LEGACY_PROMPT_TEXTS when the spoken question changes.
 */
import { writeFileSync } from "node:fs";
import { EXPRESS_PROMPTS } from "../src/lib/prompts/express";
import { STAND_PROMPTS } from "../src/lib/prompts/stand";
import { CONNECT_PROMPTS } from "../src/lib/prompts/connect";
import { EXPLORE_PROMPTS } from "../src/lib/prompts/explore";
import { LEGACY_PROMPT_TEXTS } from "../src/lib/prompts/legacyTexts";
import type { HaloPrompt, PromptFormat } from "../src/lib/prompts/types";

type Patch = {
  prompt: string;
  format?: PromptFormat;
  depth?: HaloPrompt["depth"];
  challenge?: HaloPrompt["challenge"];
  communicationTask?: string;
};

const LIGHT_TASK = "Answer a low-pressure question out loud";

const PATCHES: Record<string, Patch> = {
  express_035: {
    prompt: "What's a random topic you could talk about until someone has to stop you?",
    format: "light",
    depth: "light",
    challenge: "beginner",
    communicationTask: LIGHT_TASK,
  },
  express_048: {
    prompt: "What's a tiny win from this week that still counts?",
    format: "light",
    depth: "light",
    challenge: "beginner",
    communicationTask: LIGHT_TASK,
  },
  express_051: {
    prompt: "What's something small that made today better?",
    format: "light",
    depth: "light",
    challenge: "beginner",
    communicationTask: LIGHT_TASK,
  },
  express_096: {
    prompt: "What's a strangely specific thing you take very seriously?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  express_119: {
    prompt: "If you changed your mind about a snack, show, or plan, how would you announce it?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  express_140: {
    prompt: "What's one way you already talk that feels easy?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  express_147: {
    prompt: "What's a simple way you get unstuck when your words stall?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  stand_098: {
    prompt: "What's a boundary you've seen someone set that you quietly respected?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  stand_120: {
    prompt: "If you got a real vote on one ordinary decision this week, what would it be?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  stand_128: {
    prompt: "What does quiet confidence look like in real life, not a movie version?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  stand_140: {
    prompt: "Who do you know who can disagree without making it weird? What do they do?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  stand_144: {
    prompt: "What's something you like about yourself that has nothing to do with photos or grades?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  connect_012: {
    prompt: "What makes someone easy to talk to in the first five minutes?",
    format: "light",
    depth: "light",
    challenge: "beginner",
    communicationTask: LIGHT_TASK,
  },
  connect_017: {
    prompt: "How can you join a conversation without trying to be the most interesting person there?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  connect_071: {
    prompt: "What's one phrase people say when trying to help that sometimes feels unhelpful?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  connect_106: {
    prompt: "What's a memory with someone that still makes you smile?",
    format: "light",
    depth: "light",
    challenge: "beginner",
    communicationTask: LIGHT_TASK,
  },
  connect_108: {
    prompt: "What makes a friendship feel easy instead of like work?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  connect_112: {
    prompt: "What's something kind someone said that you still remember?",
    format: "light",
    depth: "light",
    challenge: "beginner",
    communicationTask: LIGHT_TASK,
  },
  connect_113: {
    prompt: "What's a small favor or check-in that meant more than the person probably realized?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  connect_119: {
    prompt: "What's something you wish you said thanks for sooner?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  connect_126: {
    prompt: "Who can you talk to without rehearsing first?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  connect_127: {
    prompt: "What does a good listener do that makes talking feel easy?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  connect_131: {
    prompt: "What's your usual recovery move after an awkward conversation?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  connect_134: {
    prompt: "How can you tell when a friend is actually listening?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  connect_142: {
    prompt: "How do you want people to feel after a normal conversation with you?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  connect_144: {
    prompt: "Who do you go to when you want a straight answer?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  explore_020: {
    prompt: "What part of growing up are you weirdly curious about?",
    format: "light",
    depth: "light",
    challenge: "beginner",
    communicationTask: LIGHT_TASK,
  },
  explore_026: {
    prompt: "What matters to you more than being popular?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  explore_054: {
    prompt: "What role do you usually play in your friend group?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  explore_055: {
    prompt: "Do you actually like the role you play with friends?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  explore_064: {
    prompt: "What about younger you is still around?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  explore_104: {
    prompt: "What's something future you might thank you for, even if it's small?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  explore_106: {
    prompt: "What do you want to become more curious about?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  explore_109: {
    prompt: "What kind of people do you actually like being around?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  explore_113: {
    prompt: "What do you hope your life contains more of in five years?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  explore_114: {
    prompt: "What do you hope takes up less space in your life later?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  explore_126: {
    prompt: "What made a recent day feel like it counted?",
    format: "light",
    depth: "light",
    communicationTask: LIGHT_TASK,
  },
  express_067: {
    prompt: "What's something about how you react that people usually miss?",
  },
  express_079: {
    prompt: "What's a part of you that people often get slightly wrong?",
  },
  express_080: {
    prompt: "What's something about being your age that adults often flatten?",
  },
  connect_145: {
    prompt: "Why do you trust that person with a straight answer?",
  },
  explore_057: {
    prompt: "How is the role you play at home different from the one you play with friends?",
  },
};

function serializePrompt(prompt: HaloPrompt): string {
  const tags = (prompt.topicTags ?? []).map((t) => JSON.stringify(t)).join(", ");
  const skills = (prompt.skills ?? []).map((t) => JSON.stringify(t)).join(", ");
  return `  {
    id: ${JSON.stringify(prompt.id)},
    planet: ${JSON.stringify(prompt.planet)},
    category: ${JSON.stringify(prompt.category)},
    prompt: ${JSON.stringify(prompt.prompt)},
    depth: ${JSON.stringify(prompt.depth)},
    skill: ${JSON.stringify(prompt.skill)},
    challenge: ${JSON.stringify(prompt.challenge)},
    displayLevel: ${prompt.displayLevel},
    format: ${JSON.stringify(prompt.format)},
    psychologicalObjective: ${JSON.stringify(prompt.psychologicalObjective)},
    communicationTask: ${JSON.stringify(prompt.communicationTask)},
    skills: [${skills}],
    topicTags: [${tags}],
    sensitivity: ${JSON.stringify(prompt.sensitivity)},
  }`;
}

function writeBank(filename: string, exportName: string, prompts: HaloPrompt[]) {
  const body = `import type { HaloPrompt } from "./types";

export const ${exportName}: HaloPrompt[] = [
${prompts.map(serializePrompt).join(",\n")},
];
`;
  writeFileSync(filename, body);
}

function applyPatches(bank: HaloPrompt[], legacy: Record<string, string>) {
  return bank.map((prompt) => {
    const patch = PATCHES[prompt.id];
    if (!patch) return prompt;
    if (patch.prompt !== prompt.prompt && !legacy[prompt.id]) {
      legacy[prompt.id] = prompt.prompt;
    }
    return {
      ...prompt,
      prompt: patch.prompt,
      format: patch.format ?? prompt.format,
      depth: patch.depth ?? prompt.depth,
      challenge: patch.challenge ?? prompt.challenge,
      communicationTask: patch.communicationTask ?? prompt.communicationTask,
      sensitivity: patch.format === "light" ? "low" : prompt.sensitivity,
    };
  });
}

function main() {
  const legacy = { ...LEGACY_PROMPT_TEXTS };
  const express = applyPatches(EXPRESS_PROMPTS, legacy);
  const stand = applyPatches(STAND_PROMPTS, legacy);
  const connect = applyPatches(CONNECT_PROMPTS, legacy);
  const explore = applyPatches(EXPLORE_PROMPTS, legacy);

  writeBank("src/lib/prompts/express.ts", "EXPRESS_PROMPTS", express);
  writeBank("src/lib/prompts/stand.ts", "STAND_PROMPTS", stand);
  writeBank("src/lib/prompts/connect.ts", "CONNECT_PROMPTS", connect);
  writeBank("src/lib/prompts/explore.ts", "EXPLORE_PROMPTS", explore);

  const legacyFile = `/**
 * Original prompt text for IDs whose meaning changed substantially.
 * Historical sessions keep prompt_text_snapshot. This map is a fallback
 * if a lookup needs the pre-revision wording.
 */
export const LEGACY_PROMPT_TEXTS: Record<string, string> = ${JSON.stringify(legacy, null, 2)};
`;
  writeFileSync("src/lib/prompts/legacyTexts.ts", legacyFile);

  const all = [...express, ...stand, ...connect, ...explore];
  const counts = { scenario: 0, reflection: 0, opinion: 0, light: 0 };
  for (const prompt of all) {
    const format = prompt.format ?? "reflection";
    counts[format] += 1;
  }
  console.log(counts);
  console.log("light%", ((counts.light / all.length) * 100).toFixed(1));
  console.log("legacy", Object.keys(legacy).length);
}

main();
