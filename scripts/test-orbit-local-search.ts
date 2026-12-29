/**
 * Offline checks for local Orbit search ranking.
 *   npx tsx scripts/test-orbit-local-search.ts
 */

import assert from "node:assert/strict";
import { getActiveOrbits } from "../src/lib/orbits/catalog";
import { fallbackOrbitSearch } from "../src/lib/orbits/search";
import {
  cleanTranscriptForDisplay,
  formatTranscriptForDisplay,
} from "../src/lib/sessions/formatTranscript";
import type { OrbitListItem } from "../src/lib/orbits/types";

const items: OrbitListItem[] = getActiveOrbits().map((definition) => {
  const planets = definition.questions.map((q) => q.planet);
  return {
    definition,
    progress: null,
    planetsInvolved: planets,
    planetSequence: planets,
  };
});

const queries: Array<{ q: string; expectAny: string[] }> = [
  {
    q: "I want to stand up for myself.",
    expectAny: ["Draw the Line", "Saying No", "I Disagree"],
  },
  {
    q: "I'm nervous about talking in front of people.",
    expectAny: ["Speaking in Front of People"],
  },
  {
    q: "I feel left out by my friends.",
    expectAny: ["Left Out", "Being Left Out Online"],
  },
  {
    q: "I compare myself to people on Instagram.",
    expectAny: ["Comparing Myself to Others"],
  },
  {
    q: "I don't know how to say no.",
    expectAny: ["Saying No"],
  },
  {
    q: "I want to make new friends.",
    expectAny: ["New Friend, Now What?", "Talking to Someone New"],
  },
  {
    q: "I'm scared people will judge my idea.",
    expectAny: ["I Have an Idea", "Showing Something I Made"],
  },
  {
    q: "I don't know what I want.",
    expectAny: ["I Don't Know What I Want"],
  },
  {
    q: "I feel pressure to reply to messages immediately.",
    expectAny: ["Feeling Pressure to Reply"],
  },
];

for (const { q, expectAny } of queries) {
  const hits = fallbackOrbitSearch(q, items);
  assert.ok(hits.length > 0, `empty results for: ${q}`);
  assert.ok(hits.length <= 3, `too many results for: ${q}`);
  const titles = hits.map((h) => h.title);
  assert.ok(
    expectAny.some((title) => titles.includes(title)),
    `expected one of [${expectAny.join(", ")}] for "${q}", got [${titles.join(", ")}]`,
  );
  console.log(`ok — ${q} → ${titles.join(", ")}`);
}

{
  const formatted = formatTranscriptForDisplay(
    "um i think i want to say no but i don't know how",
  );
  assert.match(formatted, /Um/);
  assert.match(formatted, /[.!?]/);
  assert.ok(formatted.toLowerCase().includes("um"));
  assert.ok(formatted.toLowerCase().includes("i don't know how") || formatted.toLowerCase().includes("i dont know how") || formatted.includes("don't"));
  console.log("ok — transcript formatting keeps words and adds punctuation");
}

{
  const formatted = formatTranscriptForDisplay("likeIm starving and i dont know");
  assert.match(formatted, /like I'm/i);
  assert.match(formatted, /don't/);
  assert.equal(formatted.includes("likeIm"), false);
  assert.ok(formatted.toLowerCase().includes("starving"));
  console.log("ok — transcript formatting repairs glued words without changing vocabulary");
}

{
  const formatted = formatTranscriptForDisplay(
    "hey I've noticed that you've been a little down recently and quiet and that isn't usually like you if you need a little bit of alone time you can just let me know",
  );
  assert.match(formatted, /^Hey/);
  assert.match(formatted, /\./);
  assert.equal(formatted.includes("?"), false);
  assert.ok(formatted.toLowerCase().includes("alone time"));
  console.log("ok — unpunctuated statements do not get question marks");
}

{
  const formatted = formatTranscriptForDisplay(
    "What happened was we were late. How are you doing?",
  );
  assert.match(formatted, /What happened was we were late\./);
  assert.match(formatted, /How are you doing\?/);
  console.log("ok — statement what-clauses stay statements and real questions keep question marks");
}

{
  const formatted = formatTranscriptForDisplay(
    "I felt left out? I didn't want to make it a big deal.",
  );
  assert.equal(formatted.includes("left out?"), false);
  assert.ok(formatted.toLowerCase().includes("left out"));
  console.log("ok — false question marks in statements are repaired for display");
}

{
  const formatted = formatTranscriptForDisplay(
    "What's something you've been looking forward to lately. Me, it's cooking dinner.",
  );
  assert.match(formatted, /looking forward to lately\?/);
  assert.ok(formatted.toLowerCase().includes("cooking dinner"));
  console.log("ok — clear spoken questions keep a question mark");
}

{
  const original = formatTranscriptForDisplay(
    "um um i i think i want i want to say no but i don't know how",
  );
  const cleaned = cleanTranscriptForDisplay(
    "um um i i think i want i want to say no but i don't know how",
  );
  assert.match(original, /Um/);
  assert.ok(original.toLowerCase().includes("i i think") || original.toLowerCase().includes("i i"));
  assert.equal(cleaned.toLowerCase().includes("um um"), false);
  assert.equal(/\bi i\b/i.test(cleaned), false);
  assert.equal(cleaned.toLowerCase().includes("i want i want"), false);
  assert.ok(cleaned.toLowerCase().includes("say no"));
  assert.ok(cleaned.toLowerCase().includes("don't know how") || cleaned.toLowerCase().includes("dont know how"));
  const originalWords: string[] = original.toLowerCase().match(/[a-z']+/g) ?? [];
  const cleanedWords: string[] = cleaned.toLowerCase().match(/[a-z']+/g) ?? [];
  let cursor = 0;
  for (const word of cleanedWords) {
    const found = originalWords.indexOf(word, cursor);
    assert.ok(found >= 0, `cleaned transcript invented or reordered "${word}"`);
    cursor = found + 1;
  }
  console.log("ok — cleaned transcript drops filler repeats and false starts without inventing words");
}

{
  const original = formatTranscriptForDisplay(
    "Um, I, I, um, I don't, I don't really know. I'm not, I'm not someone people compliment.",
  );
  const cleaned = cleanTranscriptForDisplay(
    "Um, I, I, um, I don't, I don't really know. I'm not, I'm not someone people compliment.",
  );
  assert.match(original, /I, I/);
  assert.equal(/\bum\b/i.test(cleaned), false);
  assert.equal(/\bi, i\b/i.test(cleaned), false);
  assert.equal(/\bi don't, i don't\b/i.test(cleaned), false);
  assert.equal(/\bi'm not, i'm not\b/i.test(cleaned), false);
  assert.ok(cleaned.toLowerCase().includes("i don't really know"));
  assert.ok(cleaned.toLowerCase().includes("someone people compliment"));
  console.log("ok — cleaned transcript keeps the idea while dropping false starts");
}

{
  const cleaned = cleanTranscriptForDisplay("I like pizza and I like cooking dinner.");
  assert.ok(cleaned.toLowerCase().includes("i like pizza"));
  assert.ok(cleaned.toLowerCase().includes("cooking dinner"));
  console.log("ok — cleaned transcript keeps meaningful repeated words");
}

console.log("\nOrbit local search tests passed.");
