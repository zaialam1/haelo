/**
 * Second pass: raise scenario coverage and restore light/opinion variety.
 * Run after scripts/revise-prompt-bank.ts
 */
import { writeFileSync } from "node:fs";
import { EXPRESS_PROMPTS } from "../src/lib/prompts/express";
import { STAND_PROMPTS } from "../src/lib/prompts/stand";
import { CONNECT_PROMPTS } from "../src/lib/prompts/connect";
import { EXPLORE_PROMPTS } from "../src/lib/prompts/explore";
import { LEGACY_PROMPT_TEXTS } from "../src/lib/prompts/legacyTexts";
import type { HaloPrompt, PromptFormat } from "../src/lib/prompts/types";

type Patch = { prompt: string; format: PromptFormat };

const PATCHES: Record<string, Patch> = {
  express_014: {
    prompt: "A younger student asks how you got better at something. What do you tell them?",
    format: "scenario",
  },
  express_017: {
    prompt: "Someone asks what you've learned about yourself this year. How would you answer?",
    format: "scenario",
  },
  express_022: {
    prompt: "You're telling a friend about your day. Include one detail other people usually miss.",
    format: "scenario",
  },
  express_028: {
    prompt: "A friend calls something fun that felt more complicated for you. How would you explain that?",
    format: "scenario",
  },
  express_029: {
    prompt: "Someone asks what made today a good day or a rough one. Describe it.",
    format: "scenario",
  },
  express_032: {
    prompt: "You're waiting around with nothing to do. Describe what boredom feels like for you.",
    format: "scenario",
  },
  express_033: {
    prompt: "You're about to do something you're excited about. Describe that feeling before you even speak.",
    format: "scenario",
  },
  express_039: {
    prompt: "A friend asks what annoyed you today. Describe it without using the word annoying.",
    format: "scenario",
  },
  express_042: {
    prompt: "You finally understand something that confused you for a long time. Tell the story.",
    format: "scenario",
  },
  express_045: {
    prompt: "You're in a conversation and you know exactly what you want to say. Describe that moment, then say it.",
    format: "scenario",
  },
  express_049: {
    prompt: "Someone asks if something matters to you, and you're trying not to show that it does. What do you say?",
    format: "scenario",
  },
  express_052: {
    prompt: "A friend asks what you're looking forward to. Tell them.",
    format: "scenario",
  },
  express_053: {
    prompt: "Something disappointed you more than you expected. How would you explain that to a friend?",
    format: "scenario",
  },
  express_054: {
    prompt: "You did something that made you nervous. Tell the story.",
    format: "scenario",
  },
  express_055: {
    prompt: "You felt proud of something and didn't tell anyone. Say it now, as if a friend asked.",
    format: "scenario",
  },
  express_062: {
    prompt: "Something recently made you feel relieved. Tell a friend what happened.",
    format: "scenario",
  },
  express_070: {
    prompt: "You're writing a short thank-you to someone you're grateful for but rarely mention. What do you say?",
    format: "scenario",
  },
  express_074: {
    prompt: "You felt two different emotions at once. Describe that moment to someone who wasn't there.",
    format: "scenario",
  },
  express_101: {
    prompt: "You've wanted to tell someone something and couldn't find the words. Try saying it now, even if it's imperfect.",
    format: "scenario",
  },
  express_103: {
    prompt: "Think of a past conversation. What do you wish you had said, and say it now.",
    format: "scenario",
  },
  express_106: {
    prompt: "Someone asks if you're okay. What could you say instead of just fine, if you wanted to be honest?",
    format: "scenario",
  },
  express_111: {
    prompt: "Tell someone something you appreciate about them that you don't usually say.",
    format: "scenario",
  },
  express_113: {
    prompt: "You need space. What would you say, cleanly, without making it a fight?",
    format: "scenario",
  },
  express_116: {
    prompt: "You feel overlooked in a group. What would you say?",
    format: "scenario",
  },
  express_120: {
    prompt: "Say something you want to say without starting with sorry.",
    format: "scenario",
  },
  express_125: {
    prompt: "What's something you've been meaning to say? Say it as if the person were here.",
    format: "scenario",
  },
  express_126: {
    prompt: "Share an idea as if you weren't worried whether people would agree.",
    format: "scenario",
  },
  express_131: {
    prompt: "If you weren't trying to sound impressive, what would you talk about with a new person?",
    format: "scenario",
  },
  express_137: {
    prompt: "Tell the story of a time you spoke more openly than usual.",
    format: "scenario",
  },
  express_005: {
    prompt: "What's a topic you always have an opinion about?",
    format: "opinion",
  },
  express_023: {
    prompt: "What's a small opinion you have that you feel strangely strongly about?",
    format: "opinion",
  },

  stand_001: { prompt: "What's a school rule you would change, and why?", format: "opinion" },
  stand_002: {
    prompt: "What's something people your age are expected to care about that you think is overrated?",
    format: "opinion",
  },
  stand_004: { prompt: "Should students have homework every night? Defend your answer.", format: "opinion" },
  stand_009: { prompt: "Should schools care more about effort or results?", format: "opinion" },
  stand_013: { prompt: "Is it better to be very ambitious or very balanced?", format: "opinion" },
  stand_016: { prompt: "What should schools teach that they usually don't?", format: "opinion" },
  stand_040: {
    prompt: "Start with \"I get why you see it that way, but…\" and finish the thought with a real disagreement.",
    format: "scenario",
  },
  stand_050: { prompt: "Practice disagreeing without starting with sorry.", format: "scenario" },
  stand_051: { prompt: "Ask a teacher to clarify something you actually don't get.", format: "scenario" },
  stand_092: { prompt: "What makes a no land as firm without sounding mean?", format: "opinion" },
  stand_122: {
    prompt: "What's the difference between demanding something and advocating for yourself?",
    format: "opinion",
  },
  stand_003: { prompt: "What's something adults often get wrong about teenagers?", format: "opinion" },
  stand_010: {
    prompt: "What's one thing social media improves and one thing it makes worse?",
    format: "opinion",
  },
  stand_005: {
    prompt: "If a new student asked who is worth listening to at school, how would you answer?",
    format: "scenario",
  },
  stand_014: {
    prompt: "A friend asks whether similarity or difference matters more in friendship. What's your take?",
    format: "opinion",
  },
  stand_015: {
    prompt: "What's something society treats as important that you don't think matters much?",
    format: "opinion",
  },
  stand_041: {
    prompt: "Describe a disagreement where both sides could have a point.",
    format: "opinion",
  },
  stand_047: { prompt: "How can you make your point without insulting theirs?", format: "opinion" },
  stand_008: { prompt: "What makes a friendship worth keeping?", format: "opinion" },
  stand_012: { prompt: "What makes an apology feel real?", format: "opinion" },
  stand_018: { prompt: "Is it more important to be liked or respected?", format: "opinion" },
  stand_022: { prompt: "When is changing your mind a strength?", format: "opinion" },
  stand_023: { prompt: "Should loyalty ever have limits?", format: "opinion" },
  stand_042: {
    prompt: "What's the difference between respecting someone and agreeing with them?",
    format: "opinion",
  },
  stand_006: { prompt: "Should people always forgive someone who apologizes?", format: "opinion" },
  stand_007: { prompt: "Is being honest always more important than being polite?", format: "opinion" },
  stand_011: { prompt: "Should people have to explain why they say no?", format: "opinion" },
  stand_017: { prompt: "When does competition help people, and when does it hurt?", format: "opinion" },
  stand_020: {
    prompt: "Should people speak up when a joke makes them uncomfortable even if everyone else is laughing?",
    format: "opinion",
  },
  stand_024: {
    prompt: "What should people do when they see someone being treated unfairly?",
    format: "opinion",
  },
  stand_025: {
    prompt: "What's one belief you'd defend even if everyone else in the room disagreed?",
    format: "opinion",
  },

  connect_001: {
    prompt: "What's a question you could ask someone to get beyond small talk?",
    format: "light",
  },
  connect_002: {
    prompt: "Tell someone about one interesting thing that happened today.",
    format: "light",
  },
  connect_004: {
    prompt: "What's something you could ask a new person that would actually interest you?",
    format: "light",
  },
  connect_006: {
    prompt: "What topic makes it easy for you to keep a conversation going?",
    format: "light",
  },
  connect_014: { prompt: "What's a better question than \"How was your day?\"", format: "light" },
  connect_016: {
    prompt: "How do you show someone you're interested in what they're saying?",
    format: "opinion",
  },
  connect_055: {
    prompt: "What's the difference between listening and waiting for your turn to speak?",
    format: "opinion",
  },
  connect_086: { prompt: "What makes an apology feel sincere to you?", format: "opinion" },
  connect_101: {
    prompt: "Tell a friend something specific you appreciate about them.",
    format: "scenario",
  },
  connect_005: {
    prompt: "Tell someone about something you've been enjoying lately and invite them into the conversation.",
    format: "scenario",
  },
  connect_008: {
    prompt: "Practice responding to someone who says, \"My weekend was kind of weird.\"",
    format: "scenario",
  },
  connect_019: { prompt: "How would you gracefully end a conversation?", format: "scenario" },
  connect_026: {
    prompt: "Explain something you care about to someone who knows almost nothing about it.",
    format: "scenario",
  },
  connect_059: { prompt: "Respond to: \"I'm really proud of myself.\"", format: "scenario" },
  connect_062: { prompt: "What do you say when you have no idea how to respond?", format: "scenario" },
  connect_103: {
    prompt: "Give a compliment that has nothing to do with appearance.",
    format: "scenario",
  },
  connect_109: {
    prompt: "Tell someone you're proud of them in a way that feels specific.",
    format: "scenario",
  },

  explore_015: {
    prompt: "A friend asks what you want to experience at least once. What do you say?",
    format: "scenario",
  },
  explore_023: {
    prompt: "If you had a completely free month with no grades, what would you explore, and how would you explain that choice?",
    format: "scenario",
  },
  explore_029: {
    prompt: "A friend asks you to cover for them. Telling the full truth could hurt someone. How do you decide what honesty looks like?",
    format: "scenario",
  },
  explore_032: {
    prompt: "Someone says being brave always looks loud. Describe a quieter example, real or hypothetical.",
    format: "scenario",
  },
  explore_037: {
    prompt: "You see a stranger being treated unfairly in a hallway. Talk through what responsibility, if any, you think people have.",
    format: "scenario",
  },
  explore_040: {
    prompt: "You're offered a chance to get ahead if you drop something you care about. What should never be sacrificed just to succeed?",
    format: "scenario",
  },
  explore_046: {
    prompt: "You're making a hard decision this week. What principle do you want to remember?",
    format: "scenario",
  },
  explore_050: {
    prompt: "Someone asks what your recent choices say about what matters to you. How would you answer?",
    format: "scenario",
  },
  explore_060: {
    prompt: "Someone assumes something about you that isn't quite accurate. How would you correct it?",
    format: "scenario",
  },
  explore_073: {
    prompt: "You start questioning yourself after a small mistake. Talk through what usually sets that off.",
    format: "scenario",
  },
  explore_078: {
    prompt: "Tell the story of the last time someone actually changed your mind.",
    format: "scenario",
  },
  explore_084: {
    prompt: "An adult states a belief you're unsure about. How would you talk through your uncertainty without pretending you're sure?",
    format: "scenario",
  },
  explore_086: {
    prompt: "You realize you've changed your mind in front of friends. What makes that hard to admit, and what could you say?",
    format: "scenario",
  },
  explore_091: {
    prompt: "A friend forwards a dramatic claim from social media. How do you decide whether it's trustworthy?",
    format: "scenario",
  },
  explore_093: {
    prompt: "Pick an opinion you hold. What's the strongest argument against it?",
    format: "opinion",
  },
  explore_094: {
    prompt: "What's something where you understand both sides?",
    format: "opinion",
  },
  explore_095: {
    prompt: "What issue do you think people oversimplify?",
    format: "opinion",
  },
  explore_099: {
    prompt: "When does confidence turn into stubbornness?",
    format: "opinion",
  },
  explore_101: {
    prompt: "A future version of you asks what kind of person you're trying to become this year. What do you say?",
    format: "scenario",
  },
  explore_105: {
    prompt: "What's one thing you want to stop backing away from, and what would trying it look like?",
    format: "scenario",
  },
  explore_117: {
    prompt: "Someone expects a future for you that you're not sure you want. How would you talk that through?",
    format: "scenario",
  },
  explore_123: {
    prompt: "There's a risk you keep postponing that still interests you. Talk through what trying it would actually involve.",
    format: "scenario",
  },
  explore_125: {
    prompt: "Imagine a hard conversation a year from now. How do you want to sound in it?",
    format: "scenario",
  },
  explore_130: {
    prompt: "Describe something difficult that helped you understand yourself better, or a hypothetical if that feels too personal.",
    format: "scenario",
  },
  explore_132: {
    prompt: "What do you think people spend too much time chasing?",
    format: "opinion",
  },
  explore_135: {
    prompt: "You achieve something and it feels strangely empty. Talk through what might be going on.",
    format: "scenario",
  },
  explore_137: {
    prompt: "You're facing a hard decision. What would make it feel right even if it's uncomfortable?",
    format: "scenario",
  },
  explore_139: {
    prompt: "You're about to ask someone else to make a call you could make yourself. Talk through why, and what you actually think.",
    format: "scenario",
  },
  explore_142: {
    prompt: "You feel pressure to become someone else. What do you want to remember?",
    format: "scenario",
  },
  explore_147: {
    prompt: "Someone asks what matters to you. What do you hope they understand?",
    format: "scenario",
  },
  explore_030: { prompt: "What makes something fair?", format: "opinion" },
  explore_035: { prompt: "What makes someone trustworthy?", format: "opinion" },
  explore_036: { prompt: "What makes someone a good friend?", format: "opinion" },
  explore_041: {
    prompt: "Which matters more to you: being dependable or being flexible?",
    format: "opinion",
  },
  explore_027: { prompt: "What behavior makes you lose respect for someone?", format: "opinion" },
  explore_038: {
    prompt: "What responsibility do friends have toward one another?",
    format: "opinion",
  },
  explore_047: {
    prompt: "What do you think people owe one another in a community?",
    format: "opinion",
  },
  explore_098: { prompt: "What's useful about not having an answer yet?", format: "opinion" },
  explore_100: {
    prompt: "What's something you hope you're always willing to reconsider?",
    format: "opinion",
  },
  explore_133: {
    prompt: "What do you think people don't spend enough time appreciating?",
    format: "opinion",
  },
  explore_001: {
    prompt: "What have you been thinking about lately when nobody else is around?",
    format: "light",
  },
  explore_003: {
    prompt: "What's something you're curious about but haven't explored yet?",
    format: "light",
  },
  explore_004: {
    prompt: "What kind of problem do you naturally like trying to solve?",
    format: "light",
  },
  explore_008: { prompt: "What kind of conversation energizes you?", format: "light" },
  explore_011: { prompt: "When do you feel most mentally awake?", format: "light" },
  explore_017: {
    prompt: "What subject could you imagine becoming fascinated by if someone introduced it well?",
    format: "light",
  },
  explore_022: {
    prompt: "What's something you would learn even if nobody graded you on it?",
    format: "light",
  },
};

function apply(prompt: HaloPrompt, legacy: Record<string, string>): HaloPrompt {
  const patch = PATCHES[prompt.id];
  if (!patch) return prompt;
  if (patch.prompt !== prompt.prompt && !legacy[prompt.id]) {
    legacy[prompt.id] = prompt.prompt;
  }
  return {
    ...prompt,
    prompt: patch.prompt,
    format: patch.format,
    communicationTask:
      patch.format === "scenario"
        ? prompt.communicationTask
        : patch.format === "opinion"
          ? "State and explain a view"
          : patch.format === "light"
            ? "Answer a low-pressure question out loud"
            : prompt.communicationTask,
  };
}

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
  writeFileSync(
    filename,
    `import type { HaloPrompt } from "./types";

export const ${exportName}: HaloPrompt[] = [
${prompts.map(serializePrompt).join(",\n")},
];
`,
  );
}

function count(prompts: HaloPrompt[]) {
  const out: Record<string, number> = {
    scenario: 0,
    reflection: 0,
    opinion: 0,
    light: 0,
  };
  for (const p of prompts) out[p.format ?? "reflection"] += 1;
  return out;
}

function main() {
  const legacy = { ...LEGACY_PROMPT_TEXTS };
  const express = EXPRESS_PROMPTS.map((p) => apply(p, legacy));
  const stand = STAND_PROMPTS.map((p) => apply(p, legacy));
  const connect = CONNECT_PROMPTS.map((p) => apply(p, legacy));
  const explore = EXPLORE_PROMPTS.map((p) => apply(p, legacy));

  writeBank("src/lib/prompts/express.ts", "EXPRESS_PROMPTS", express);
  writeBank("src/lib/prompts/stand.ts", "STAND_PROMPTS", stand);
  writeBank("src/lib/prompts/connect.ts", "CONNECT_PROMPTS", connect);
  writeBank("src/lib/prompts/explore.ts", "EXPLORE_PROMPTS", explore);
  writeFileSync(
    "src/lib/prompts/legacyTexts.ts",
    `/**
 * Original prompt text for IDs whose meaning changed substantially.
 * Historical sessions keep prompt_text_snapshot. This map is a fallback
 * if a lookup needs the pre-revision wording.
 */
export const LEGACY_PROMPT_TEXTS: Record<string, string> = ${JSON.stringify(legacy, null, 2)};
`,
  );

  console.log({
    express: count(express),
    stand: count(stand),
    connect: count(connect),
    explore: count(explore),
  });
}

main();
