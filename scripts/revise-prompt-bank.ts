/**
 * One-shot curriculum revision:
 * - keep 150 IDs per planet
 * - fix standalone follow-up prompts
 * - add scenario coverage and prompt metadata
 * - write src/lib/prompts/{express,stand,connect,explore}.ts
 * - write src/lib/prompts/legacyTexts.ts for substantially changed IDs
 *
 * Run: npx tsx scripts/revise-prompt-bank.ts
 */
import { writeFileSync } from "node:fs";
import { EXPRESS_PROMPTS } from "../src/lib/prompts/express";
import { STAND_PROMPTS } from "../src/lib/prompts/stand";
import { CONNECT_PROMPTS } from "../src/lib/prompts/connect";
import { EXPLORE_PROMPTS } from "../src/lib/prompts/explore";
import type {
  HaloPrompt,
  Planet,
  PromptFormat,
  PromptSensitivity,
} from "../src/lib/prompts/types";

type Rewrite = {
  prompt: string;
  format?: PromptFormat;
  depth?: HaloPrompt["depth"];
  challenge?: HaloPrompt["challenge"];
  displayLevel?: HaloPrompt["displayLevel"];
  substantial?: boolean;
};

const REWRITES: Record<string, Rewrite> = {
  // Context-dependent follow-ups
  express_138: {
    prompt:
      "When have you spoken more openly than usual, and what helped you do that?",
    format: "reflection",
    substantial: true,
  },
  stand_119: {
    prompt:
      "Think of a situation where you wish you had spoken up sooner. What would you say if it happened again?",
    format: "scenario",
    substantial: true,
  },
  stand_136: {
    prompt:
      "Think of an opinion you have become more willing to express. What made that easier?",
    format: "reflection",
    substantial: true,
  },
  stand_149: {
    prompt:
      "If the hardest part of speaking up got easier, what would change in an ordinary day?",
    format: "reflection",
  },
  connect_050: {
    prompt:
      "What's something you wish a specific person understood about how you see things? Say it as clearly as you can.",
    format: "reflection",
    substantial: true,
  },
  connect_066: {
    prompt:
      "When can sharing your own similar experience accidentally shift attention away from the other person?",
    format: "opinion",
    substantial: true,
  },
  connect_070: {
    prompt:
      "How do you want people to respond when you share something difficult, and how do you try to respond when someone else shares?",
    format: "reflection",
    substantial: true,
  },
  connect_072: {
    prompt:
      "What's one phrase people say when trying to help that sometimes feels unhelpful, and what could you say instead?",
    format: "opinion",
    substantial: true,
  },
  connect_090: {
    prompt:
      "After you pause an argument, how would you return to the conversation later?",
    format: "scenario",
  },
  connect_096: {
    prompt:
      "Think of a conflict that could have gone differently with clearer communication. What might you have said?",
    format: "reflection",
    substantial: true,
  },
  connect_097: {
    prompt:
      "Think of a conflict that could have gone differently. What would you have wanted the other person to say?",
    format: "reflection",
    substantial: true,
  },
  connect_113: {
    prompt:
      "What's something kind someone once said to you that you still remember, and why did it matter?",
    format: "reflection",
    substantial: true,
  },
  connect_121: {
    prompt:
      "Why do positive feelings sometimes feel awkward to say out loud, and what would make them easier to express?",
    format: "reflection",
    substantial: true,
  },
  connect_125: {
    prompt:
      "What would you want someone you care about to know, even if you assumed they already did? Say it out loud.",
    format: "reflection",
    substantial: true,
  },
  connect_127: {
    prompt:
      "Who can you talk to without editing yourself mid-sentence, and what do they do that makes talking easy?",
    format: "reflection",
  },
  connect_135: {
    prompt:
      "When do you feel most listened to, and how could you ask for more of that?",
    format: "reflection",
  },
  connect_139: {
    prompt:
      "What type of relationship do you want to communicate better in, and what would that sound like?",
    format: "reflection",
  },
  connect_145: {
    prompt:
      "Who do you talk to when you actually want a straight answer, and why them?",
    format: "reflection",
    substantial: true,
  },
  connect_147: {
    prompt:
      "Around whom do you get quieter than you mean to, and what would make that situation easier?",
    format: "reflection",
    substantial: true,
  },
  explore_014: {
    prompt:
      "What's something you've changed your mind about recently, and what caused the change?",
    format: "reflection",
    substantial: true,
  },
  explore_055: {
    prompt:
      "What role do you tend to play in your friend group, and do you like that role?",
    format: "reflection",
    substantial: true,
  },
  explore_057: {
    prompt:
      "What role do you tend to play in your family, and how is that different from who you are with friends?",
    format: "reflection",
  },
  explore_059: {
    prompt:
      "What part of yourself feels most stable right now, and what part feels like it's changing?",
    format: "reflection",
  },
  explore_077: {
    prompt:
      "What belief did you have when you were younger that you no longer have, and what changed it?",
    format: "reflection",
    substantial: true,
  },
  explore_079: {
    prompt:
      "When was the last time someone actually changed your mind, and what made their argument convincing?",
    format: "reflection",
    substantial: true,
  },
  explore_090: {
    prompt:
      "What belief of yours has never really been tested, and what question could challenge it?",
    format: "reflection",
  },
  explore_146: {
    prompt: "What do you think people give too much attention to, and why?",
    format: "opinion",
    substantial: true,
  },

  // Express scenarios and reflections from the new brief
  express_007: {
    prompt: "Someone asks you to describe the best day of your life. Tell the story.",
    format: "scenario",
    substantial: true,
  },
  express_009: {
    prompt:
      "You have one minute to introduce something you are passionate about to an unfamiliar audience.",
    format: "scenario",
    substantial: true,
  },
  express_011: {
    prompt: "You made something you're proud of. Describe why it matters to you.",
    format: "scenario",
    substantial: true,
  },
  express_021: {
    prompt:
      "A friend gives you a thoughtful gift. Express your appreciation without simply saying thank you.",
    format: "scenario",
    substantial: true,
  },
  express_026: {
    prompt:
      "It's your grandfather's 80th birthday, and everyone expects you to give a heartfelt speech. What do you say?",
    format: "scenario",
    depth: "personal",
    challenge: "developing",
    displayLevel: 2,
    substantial: true,
  },
  express_027: {
    prompt: "You just won an award. Give a short acceptance speech.",
    format: "scenario",
    substantial: true,
  },
  express_031: {
    prompt: "You are introducing a performance at school. What do you say?",
    format: "scenario",
    substantial: true,
  },
  express_034: {
    prompt: "Someone asks why a particular song means so much to you. Explain it.",
    format: "scenario",
    substantial: true,
  },
  express_036: {
    prompt: "What does it feel like when someone really understands you?",
    format: "reflection",
  },
  express_037: {
    prompt:
      "Your best friend is moving away. Tell them what their friendship has meant to you.",
    format: "scenario",
    depth: "personal",
    challenge: "developing",
    displayLevel: 3,
    substantial: true,
  },
  express_044: {
    prompt:
      "Your family asks what has been on your mind lately. How would you explain it?",
    format: "scenario",
    substantial: true,
  },
  express_048: {
    prompt: "Describe a time when you felt proud of yourself.",
    format: "reflection",
  },
  express_050: {
    prompt: "What is an emotion you sometimes find difficult to put into words?",
    format: "reflection",
  },
  express_068: {
    prompt: "When do you feel most comfortable being yourself?",
    format: "reflection",
  },
  express_079: {
    prompt: "What is something you wish people understood about you?",
    format: "reflection",
  },
  express_088: {
    prompt:
      "What is a quality you value in yourself that has nothing to do with your achievements?",
    format: "reflection",
  },
  express_095: {
    prompt:
      "You're asked to introduce yourself to a new club without listing achievements. What do you say?",
    format: "scenario",
    substantial: true,
  },
  express_102: {
    prompt:
      "You want to thank a teacher who actually helped you. What do you say?",
    format: "scenario",
  },
  express_109: {
    prompt:
      "A coach asks how the last practice felt. How would you answer honestly without making it a speech?",
    format: "scenario",
    substantial: true,
  },
  express_115: {
    prompt:
      "You don't understand the homework instructions. How would you ask for help in class?",
    format: "scenario",
  },
  express_118: {
    prompt:
      "Someone compliments work you did. How would you take the compliment without brushing it off?",
    format: "scenario",
  },

  // Stand scenarios and reflections
  stand_027: {
    prompt: "Someone criticizes a hobby you care about. Respond respectfully.",
    format: "scenario",
  },
  stand_030: {
    prompt:
      "Your friends want to do something you don't want to do. Explain your decision.",
    format: "scenario",
  },
  stand_032: {
    prompt:
      "Your group project teammates keep interrupting you. What do you say?",
    format: "scenario",
    substantial: true,
  },
  stand_033: {
    prompt:
      "Someone makes a joke at your expense in front of your friends. What would you say?",
    format: "scenario",
    substantial: true,
  },
  stand_054: {
    prompt:
      "Your friends are making plans without asking for your opinion. Speak up.",
    format: "scenario",
    substantial: true,
  },
  stand_073: {
    prompt:
      "You are interviewing for a leadership position. Explain why you would be a good fit.",
    format: "scenario",
    substantial: true,
  },
  stand_077: {
    prompt:
      "A friend pressures you to post something online that you are uncomfortable sharing. Respond.",
    format: "scenario",
  },
  stand_088: {
    prompt:
      "You are asked to take on another responsibility when you already have too much to do. How would you respond?",
    format: "scenario",
    substantial: true,
  },
  stand_091: {
    prompt: "What makes it difficult to say no?",
    format: "reflection",
  },
  stand_093: {
    prompt: "What is the difference between being kind and always agreeing?",
    format: "reflection",
  },
  stand_101: {
    prompt: "A teacher misunderstands your intentions. Explain your perspective.",
    format: "scenario",
  },
  stand_115: {
    prompt:
      "Someone tells you that you're too quiet to be a good leader. What do you say?",
    format: "scenario",
    substantial: true,
  },
  stand_128: {
    prompt:
      "What does confidence look like when you are not the loudest person in the room?",
    format: "reflection",
    substantial: true,
  },
  stand_141: {
    prompt:
      "How do you remind yourself of your worth when you feel overlooked?",
    format: "reflection",
    substantial: true,
  },
  stand_144: {
    prompt:
      "What is something you like about yourself that has nothing to do with your appearance?",
    format: "reflection",
    substantial: true,
  },
  stand_036: {
    prompt: "When is it worth disagreeing with someone you admire?",
    format: "reflection",
  },

  // Connect scenarios and reflections
  connect_003: {
    prompt: "A new student joins your class. Introduce yourself.",
    format: "scenario",
    substantial: true,
  },
  connect_009: {
    prompt:
      "Someone tells you about a hobby you know nothing about. Ask thoughtful follow-up questions.",
    format: "scenario",
  },
  connect_010: {
    prompt: "You arrive at a party where you barely know anyone. Start a conversation.",
    format: "scenario",
    substantial: true,
  },
  connect_011: {
    prompt: "Someone is sitting alone at lunch. What could you say?",
    format: "scenario",
    substantial: true,
  },
  connect_012: {
    prompt: "What makes someone easy to talk to?",
    format: "reflection",
  },
  connect_018: {
    prompt:
      "You want to invite someone to spend time with you but aren't sure if they'll say yes. What would you say?",
    format: "scenario",
    substantial: true,
  },
  connect_023: {
    prompt:
      "You are meeting a friend's parents for the first time. Start a natural conversation.",
    format: "scenario",
    substantial: true,
  },
  connect_051: {
    prompt:
      "You notice a friend has become unusually quiet. How would you check in?",
    format: "scenario",
    substantial: true,
  },
  connect_053: {
    prompt:
      "Your friend tells you they didn't get into a program they really wanted. Respond.",
    format: "scenario",
    substantial: true,
  },
  connect_077: {
    prompt:
      "You've accidentally interrupted someone several times. What would you say?",
    format: "scenario",
  },
  connect_080: {
    prompt:
      "You and a friend have had an awkward disagreement. How would you restart the conversation?",
    format: "scenario",
  },
  connect_108: {
    prompt: "What makes a friendship feel genuine?",
    format: "reflection",
    substantial: true,
  },
  connect_128: {
    prompt: "What makes you feel that you belong somewhere?",
    format: "reflection",
    substantial: true,
  },
  connect_131: {
    prompt: "What helps you recover from an awkward conversation?",
    format: "reflection",
  },
  connect_134: {
    prompt: "How do you know when a friend is really listening?",
    format: "reflection",
    substantial: true,
  },
  connect_017: {
    prompt:
      "How can you participate in a conversation without feeling pressure to be impressive?",
    format: "reflection",
  },

  // Explore scenarios and reflections
  explore_013: {
    prompt:
      "You didn't get selected for something you worked hard for. What would you tell yourself?",
    format: "scenario",
    substantial: true,
  },
  explore_021: {
    prompt:
      "You see photos of your friends hanging out without you. Talk through the assumptions you might make and what else could explain the situation.",
    format: "scenario",
    substantial: true,
  },
  explore_034: {
    prompt: "What does success look like when nobody else is watching?",
    format: "reflection",
  },
  explore_044: {
    prompt:
      "You make a mistake during a presentation. What would you say to yourself afterward?",
    format: "scenario",
    substantial: true,
  },
  explore_076: {
    prompt:
      "Someone your age posts about an impressive achievement. How might you respond to the feeling of comparing yourself?",
    format: "scenario",
    substantial: true,
  },
  explore_080: {
    prompt:
      "You receive criticism on something you created. How would you separate useful feedback from your feelings about it?",
    format: "scenario",
    substantial: true,
  },
  explore_083: {
    prompt:
      "Everyone in your friend group likes something you don't enjoy. How would you decide whether to participate?",
    format: "scenario",
    substantial: true,
  },
  explore_088: {
    prompt:
      "A friend makes an assumption about what someone thinks of them. How might you help them consider other explanations?",
    format: "scenario",
    substantial: true,
  },
  explore_092: {
    prompt:
      "You are choosing between something you genuinely enjoy and something that would impress other people. Talk through your decision.",
    format: "scenario",
    substantial: true,
  },
  explore_115: {
    prompt:
      "You could try a new activity without worrying about being good at it. What would you choose?",
    format: "light",
  },
  explore_122: {
    prompt:
      "What would you do differently if you weren't constantly trying to impress anyone?",
    format: "reflection",
  },
  explore_131: {
    prompt: "How does scrolling through social media affect the way you see yourself?",
    format: "reflection",
    substantial: true,
  },
  explore_026: {
    prompt: "What qualities matter to you more than popularity?",
    format: "reflection",
    substantial: true,
  },
  explore_002: {
    prompt: "What is something people your age feel pressured to care about?",
    format: "opinion",
    substantial: true,
  },
  explore_097: {
    prompt:
      "What would you say to a friend who was being overly critical of themselves?",
    format: "scenario",
    substantial: true,
  },
  explore_007: {
    prompt: "You spend an afternoon without your phone. Describe what you might notice.",
    format: "scenario",
    substantial: true,
  },
};

const PLANET_OBJECTIVE: Record<Planet, string> = {
  express: "emotional awareness and self-expression",
  stand: "self-worth and assertiveness",
  connect: "social confidence and belonging",
  explore: "self-awareness and mindset",
};

function inferFormat(prompt: HaloPrompt, override?: PromptFormat): PromptFormat {
  if (override) return override;
  const text = prompt.prompt.toLowerCase();
  if (
    /^(you |your |a |an |someone |it's |you're |you've |you just |you are |you arrive |you notice |you want |you and |you see |you didn't |you make |you receive |you spend |you could |everyone |a friend |a teacher |a coach |a classmate |a new )/.test(
      text,
    ) ||
    /\b(what do you say|what would you say|respond|start a conversation|introduce yourself|speak up|give a short)\b/.test(
      text,
    ) ||
    /^(ask |tell |practice |explain |give |start with )/.test(text)
  ) {
    return "scenario";
  }
  if (
    /^(should |is |what's one thing social|when is |which matters)/.test(text) ||
    prompt.category === "opinions"
  ) {
    return "opinion";
  }
  if (prompt.depth === "light" && prompt.challenge === "beginner") {
    return "light";
  }
  return "reflection";
}

function inferTags(prompt: HaloPrompt, text: string): string[] {
  const tags = new Set<string>();
  const lower = text.toLowerCase();
  const add = (cond: boolean, tag: string) => {
    if (cond) tags.add(tag);
  };
  add(/friend/.test(lower), "Friendship");
  add(/social media|online|post|phone|feed|like/.test(lower), "Social media");
  add(/boundar|say no|privacy/.test(lower), "Boundaries");
  add(/present|speech|audience|front of/.test(lower), "Public speaking");
  add(/family|parent|grandfather|adult/.test(lower), "Family");
  add(/school|teacher|class|homework|group project/.test(lower), "School");
  add(/perfect|impress/.test(lower), "Perfectionism");
  add(/compar/.test(lower), "Comparison");
  add(/belong|left out|includ/.test(lower), "Belonging");
  add(/feel|emotion|proud|nervous/.test(lower), "Self-expression");
  add(/worth|yourself|confidence/.test(lower), "Self-worth");
  if (tags.size === 0) {
    if (prompt.planet === "express") tags.add("Self-expression");
    if (prompt.planet === "stand") tags.add("Self-worth");
    if (prompt.planet === "connect") tags.add("Friendship");
    if (prompt.planet === "explore") tags.add("Self-worth");
  }
  return [...tags].slice(0, 4);
}

function inferSensitivity(prompt: HaloPrompt, format: PromptFormat): PromptSensitivity {
  if (format === "light" || prompt.depth === "light") return "low";
  if (prompt.depth === "deep") return "medium";
  return "low";
}

function communicationTask(format: PromptFormat, planet: Planet): string {
  if (format === "scenario") {
    if (planet === "stand") return "Respond in a realistic situation";
    if (planet === "connect") return "Start, repair, or continue a conversation";
    if (planet === "express") return "Say something specific to a listener";
    return "Talk through a realistic situation";
  }
  if (format === "opinion") return "State and explain a view";
  if (format === "light") return "Answer a low-pressure question out loud";
  return "Put a thought or feeling into words";
}

function enrich(prompt: HaloPrompt): { next: HaloPrompt; legacy?: string } {
  const rewrite = REWRITES[prompt.id];
  const text = rewrite?.prompt ?? prompt.prompt;
  const format = inferFormat({ ...prompt, prompt: text }, rewrite?.format);
  const next: HaloPrompt = {
    ...prompt,
    prompt: text,
    depth: rewrite?.depth ?? prompt.depth,
    challenge: rewrite?.challenge ?? prompt.challenge,
    displayLevel: rewrite?.displayLevel ?? prompt.displayLevel,
    format,
    psychologicalObjective: PLANET_OBJECTIVE[prompt.planet],
    communicationTask: communicationTask(format, prompt.planet),
    skills: [prompt.skill],
    topicTags: inferTags(prompt, text),
    sensitivity: inferSensitivity(
      { ...prompt, depth: rewrite?.depth ?? prompt.depth },
      format,
    ),
  };
  const changed = text !== prompt.prompt;
  const substantial = Boolean(rewrite?.substantial && changed);
  return { next, legacy: substantial ? prompt.prompt : undefined };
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
  const body = `import type { HaloPrompt } from "./types";

export const ${exportName}: HaloPrompt[] = [
${prompts.map(serializePrompt).join(",\n")},
];
`;
  writeFileSync(filename, body);
}

function main() {
  const banks: Array<[string, string, HaloPrompt[]]> = [
    ["src/lib/prompts/express.ts", "EXPRESS_PROMPTS", EXPRESS_PROMPTS],
    ["src/lib/prompts/stand.ts", "STAND_PROMPTS", STAND_PROMPTS],
    ["src/lib/prompts/connect.ts", "CONNECT_PROMPTS", CONNECT_PROMPTS],
    ["src/lib/prompts/explore.ts", "EXPLORE_PROMPTS", EXPLORE_PROMPTS],
  ];

  const legacy: Record<string, string> = {};
  const counts: Record<string, Record<string, number>> = {};

  for (const [file, exportName, bank] of banks) {
    const next: HaloPrompt[] = [];
    for (const prompt of bank) {
      const { next: enriched, legacy: old } = enrich(prompt);
      next.push(enriched);
      if (old) legacy[prompt.id] = old;
    }
    writeBank(file, exportName, next);
    const planet = next[0]?.planet ?? "unknown";
    counts[planet] = { scenario: 0, reflection: 0, opinion: 0, light: 0 };
    for (const p of next) {
      const format = p.format ?? "reflection";
      counts[planet]![format] = (counts[planet]![format] ?? 0) + 1;
    }
  }

  const legacyFile = `/**
 * Original prompt text for IDs whose meaning changed substantially.
 * Historical sessions keep prompt_text_snapshot. This map is a fallback
 * if a lookup needs the pre-revision wording.
 */
export const LEGACY_PROMPT_TEXTS: Record<string, string> = ${JSON.stringify(legacy, null, 2)};
`;
  writeFileSync("src/lib/prompts/legacyTexts.ts", legacyFile);

  console.log("Rewrote prompt banks.");
  console.log(JSON.stringify(counts, null, 2));
  console.log(`Legacy texts stored: ${Object.keys(legacy).length}`);
}

main();
