/**
 * My Voice must not send people off to guess what someone else thinks or feels.
 * The prompt asks for this; this file checks the result.
 */

import { myVoiceSpeakingInsightsPlainText } from "./speakingInsights";
import type { MyVoiceAdaptiveSummaryContent } from "./types";

const GUESS =
  "guess(?:ing)?|imagin(?:e|ing)|wonder(?:ing)?|figur(?:e|ing) out|work(?:ing)? out|try(?:ing)? to (?:tell|read|see|understand|picture)|consider(?:ing)?|think(?:ing)? about|pictur(?:e|ing)|read(?:ing)?|ask yourself";

const OTHER =
  "(?:they|he|she|them|him|her|their|his|someone|somebody|everyone|everybody|others|(?:other|your|the|that|this|a) (?:\\w+ )?(?:people|person|friends?|teacher|coach|classmates?|cousin|group|parents?|mom|dad|brother|sister|kids?))(?:'(?:s|re|ve|d|ll))?";

const AUXILIARY =
  "(?: (?:might|may|could|would|must|is|are|was|were|be|been|have|has|had|really|actually|probably|secretly)){0,4}";

const MIND =
  "(?:think|thinks|thinking|thought|thoughts|feel|feels|feeling|feelings|felt|mean|means|meant|want|wants|wanted|intend|intends|intended|intentions?|motives?|reasons?|mind)";

const GUESSING = new RegExp(
  `\\b(?:${GUESS})\\b([^.?!]{0,60}?)\\b${OTHER}${AUXILIARY} ${MIND}\\b`,
  "i",
);

const THEIR_SHOES =
  /\b(?:in|into) (?:their|his|her|someone else's|your \w+'s) shoes\b|\bfrom (?:their|his|her|the other person's|your \w+'s) (?:perspective|point of view)\b/i;

/** "You don't have to guess..." or "without guessing..." is the good version. */
const RULED_OUT =
  /\b(?:without|instead of|rather than|not|don't|doesn't|won't|can't|no need to|avoid|stop|never)\b[^.?!;]{0,40}$/i;

/** Repeating what the person said about themselves is an observation. */
const REPORTED =
  /\byou(?:'ve)? (?:said|described|mentioned|talked|shared|told|named)\b/i;

function normalize(text: string): string {
  return text.replace(/[’‘]/g, "'").replace(/\s+/g, " ");
}

function splitSentences(text: string): string[] {
  return text.match(/[^.?!]+(?:[.?!]+["”’')]*\s*|$)/g) ?? [text];
}

export function encouragesGuessingOthersMinds(sentence: string): boolean {
  const text = normalize(sentence);
  const match = GUESSING.exec(text) ?? THEIR_SHOES.exec(text);
  if (!match) return false;
  const before = text.slice(0, match.index);
  if (RULED_OUT.test(before) || REPORTED.test(before)) return false;
  // "Think about asking what they meant" is asking, not guessing.
  return !/\bask(?:ing)?\b/i.test(match[1] ?? "");
}

/** Sentences to send back to the model for a rewrite. */
export function findGuessingOthersMinds(
  content: MyVoiceAdaptiveSummaryContent,
): string[] {
  return [
    ...content.sections.flatMap((section) => [
      section.title,
      ...splitSentences(section.body),
    ]),
    ...splitSentences(content.exploreNext?.body ?? ""),
    ...splitSentences(
      myVoiceSpeakingInsightsPlainText(content.speakingInsights),
    ),
  ]
    .filter(encouragesGuessingOthersMinds)
    .map((sentence) => sentence.trim());
}

/** Last resort when a rewrite still guesses: leave those sentences out. */
export function removeGuessingOthersMinds(
  content: MyVoiceAdaptiveSummaryContent,
): MyVoiceAdaptiveSummaryContent {
  const clean = (text: string) =>
    splitSentences(text)
      .filter((sentence) => !encouragesGuessingOthersMinds(sentence))
      .join("")
      .trim();
  const sections = content.sections
    .filter((section) => !encouragesGuessingOthersMinds(section.title))
    .map((section) => ({ ...section, body: clean(section.body) }))
    .filter((section) => section.body);
  if (sections.length === 0) {
    throw new Error("My Voice summary relied on guessing about other people.");
  }
  const exploreBody = clean(content.exploreNext?.body ?? "");
  let speakingInsights = content.speakingInsights ?? null;
  if (typeof speakingInsights === "string") {
    speakingInsights = clean(speakingInsights) || null;
  } else if (speakingInsights && typeof speakingInsights === "object") {
    speakingInsights = {
      pacing: speakingInsights.pacing ? clean(speakingInsights.pacing) || null : null,
      tone: speakingInsights.tone ? clean(speakingInsights.tone) || null : null,
      phrasing: speakingInsights.phrasing
        ? clean(speakingInsights.phrasing) || null
        : null,
      structure: speakingInsights.structure
        ? clean(speakingInsights.structure) || null
        : null,
    };
  }
  return {
    ...content,
    sections,
    speakingInsights,
    exploreNext:
      content.exploreNext && exploreBody
        ? { ...content.exploreNext, body: exploreBody }
        : null,
  };
}
