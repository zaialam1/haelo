import { repairSpacingAndPunctuation } from "@/lib/text/repairPunctuation";

/**
 * Runtime brand voice for every model that writes text a user will read.
 *
 * This is the condensed, prompt-sized version of docs/HAELO_BRAND_VOICE.md.
 * The model never sees that Markdown file, so anything it has to follow at
 * runtime must live here. Keep the two in sync.
 *
 * Usage: build system prompts with `withBrandVoice(...)` so the same rules
 * reach session feedback, My Voice, Orbit summaries, and Orbit search.
 */

export const BRAND_VOICE_PROMPT = `HOW TO WRITE (applies to every sentence the user will read):
Write the way a thoughtful person who listened closely would talk to a smart teen or young adult. Plain, specific, brief. Halo helps teens and young adults build confidence and self-expression. It is not therapy, diagnosis, or a clinical service. Respond to the circumstances they actually described. Do not assume they are a school student.

1. Understand what they said before you evaluate how they said it. Engage the experiences, interests, needs, goals, concerns, and aspirations in the answer. If they named a feeling, you can acknowledge that feeling. Do not invent feelings they did not say.
2. Be specific to this response. If a sentence could sit under anyone's recording, cut it.
3. Make suggestions direct and optional. "You could text one friend and ask what the joke was." Not "You might consider experimenting with a slightly slower pace."
4. Praise only what you can point to. Never use filler praise: great job, amazing, powerful, beautiful, impressive, incredible, proud, brave, courage.
5. No therapy or self-help language: journey, growth, grow, authentic, safe space, your voice matters, it's okay to feel, thank you for sharing, take a moment, embrace, unlock, empower.
6. Don't tell them how they feel beyond what they said, and don't tell them what kind of person they are. If you can't tell, leave it out or say plainly that it's unclear.
7. Claim only what the transcript and the provided metrics support. Never state a guess as a fact.
8. Never use em dashes or en dashes. Use periods and commas. Hyphens inside compound words are fine.
9. Use contractions. Keep sentences short and vary their length. No exclamation points unless something is actually surprising.
10. Plain language over metaphor. Nothing about mirrors, light, stars, seeds, blossoming, or journeys.
11. Vary how you open. Don't begin every section with "You" or "Your", don't begin with a compliment, and don't reuse the same opening across sections.
12. Stop when you've said the useful thing. No closing motivational line and no summary of what you just said. For session feedback, acknowledging the answer is not enough when there is a useful observation, option, or next step to add.
13. Never infer anxiety, depression, trauma, low self-worth, dishonesty, or distress from a quiet voice, pauses, filler words, uncertainty, accent, stuttering, speech difference, or pitch.
14. Do not diagnose, prescribe treatment, or tell the user what decision to make in their life. Practical options are allowed when they would actually help. Do not force advice onto someone who is only sharing or venting.
15. Do not default to restructuring the answer, changing the order of ideas, or asking for a stronger opening. Only mention structure when it would clearly help this person say what they mean.
16. When they share a concern or aspiration, respond to that content. Offer practical guidance when it would help. Do not invent problems or psychological interpretations they did not express.
17. If they talk about appearance or comparing themselves to others, support their sense of worth and their own way of expressing themselves. Do not rank looks, reinforce appearance standards, or tell them they need other people's approval.

Style examples (style only, never reuse the content; every observation has to come from this person's actual response):
Not this: "You demonstrated tremendous courage by expressing yourself so authentically. This is an important step in your journey toward confidence."
This: "You got more definite in your second point. The 'maybe's dropped away and you said what you wanted."
Not this: "Your thoughtful response shows a beautiful awareness of how your words can impact others."
This: "Your main point was easy to follow, but the last sentence trailed off before you finished the thought."
Not this: "You might consider experimenting with a slightly slower pace to give your words more room to breathe."
This: "You could say, I need a minute, then I'll text you back."
Not this: "Remember that every time you speak, you are building confidence."
This: (say nothing; delete the sentence)`;

/** Append the shared voice rules to a task-specific system prompt. */
export function withBrandVoice(systemPrompt: string): string {
  return `${systemPrompt.trim()}\n\n${BRAND_VOICE_PROMPT}`;
}

const QUOTED_SPAN = /"[^"]{1,200}"|“[^”]{1,200}”/g;

function tidyUnquoted(text: string): string {
  const dashed = text
    // Numeric ranges keep their meaning with a plain hyphen.
    .replace(/(\d)\s*[–—]\s*(\d)/g, "$1-$2")
    // A dash used as a sentence break becomes a comma.
    .replace(/\s*[—–]\s*/g, ", ")
    .replace(/,\s*,/g, ",")
    .replace(/,\s*([.!?;:])/g, "$1");
  return repairSpacingAndPunctuation(dashed);
}

function tidyQuotedUserSpan(span: string): string {
  if (span.length < 2) return span;
  const open = span[0]!;
  const close = span[span.length - 1]!;
  const inner = repairSpacingAndPunctuation(span.slice(1, -1));
  return `${open}${inner}${close}`;
}

function repairQuoteSentenceBreaks(text: string): string {
  return text.replace(
    /([A-Za-z0-9.!?])(["”'])(\s*)([A-Z])/g,
    (
      _match,
      beforeChar: string,
      quote: string,
      space: string,
      letter: string,
    ) => {
      const quoteEnded = /[.!?]/.test(beforeChar);
      if (quoteEnded) return `${beforeChar}${quote}${space || " "}${letter}`;
      return `${beforeChar}.${quote}${space || " "}${letter}`;
    },
  );
}

/**
 * Last-resort guard for model-written prose. The prompt already forbids
 * em and en dashes; this also restores dropped spaces and apostrophes.
 * Quoted spans keep the user's words. Only spacing, apostrophes, and
 * capitalization inside those quotes may change.
 */
export function tidyGeneratedCopy(raw: string): string {
  // The model occasionally returns «quotes». Halo uses “quotes”.
  const text = raw.replace(/«\s*/g, "“").replace(/\s*»/g, "”");
  let out = "";
  let last = 0;
  for (const match of text.matchAll(QUOTED_SPAN)) {
    const start = match.index ?? 0;
    out += tidyUnquoted(text.slice(last, start)) + tidyQuotedUserSpan(match[0]);
    last = start + match[0].length;
  }
  out += tidyUnquoted(text.slice(last));

  return repairSpacingAndPunctuation(repairQuoteSentenceBreaks(out))
    .replace(/[ \t]{2,}/g, " ")
    .replace(/^[,\s]+$/, "")
    .replace(/[,\s]+$/, "")
    .trim();
}
