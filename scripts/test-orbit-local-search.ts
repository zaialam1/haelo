/**
 * Offline checks for local Orbit search ranking.
 *   npx tsx scripts/test-orbit-local-search.ts
 */

import assert from "node:assert/strict";
import { getActiveOrbits } from "../src/lib/orbits/catalog";
import { fallbackOrbitSearch } from "../src/lib/orbits/search";
import { formatTranscriptForDisplay } from "../src/lib/sessions/formatTranscript";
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

console.log("\nOrbit local search tests passed.");
