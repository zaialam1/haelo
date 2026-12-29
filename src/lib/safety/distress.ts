/**
 * Explicit distress detection for spoken transcripts.
 *
 * Only flags clear first-person disclosures of serious distress, self-harm,
 * abuse, or immediate danger. Ordinary sadness, stress, jokes, or a quiet
 * voice must not trigger this path.
 */

export type DistressAssessment =
  | { flagged: false }
  | {
      flagged: true;
      category: "self_harm" | "abuse" | "immediate_danger" | "severe_distress";
    };

const FALSE_POSITIVE_GUARDS: RegExp[] = [
  /\b(kill myself laughing|dying of (laughter|embarrassment)|want to die of embarrassment)\b/i,
  /\b((this|that|the|my) (test|homework|class|practice|game|project|exam) is going to kill me)\b/i,
  /\b(cut myself shaving|cut myself cooking)\b/i,
  /\b(suicide squad|suicide prevention (week|talk|assembly|lesson))\b/i,
];

const PATTERNS: Array<{
  category: "self_harm" | "abuse" | "immediate_danger" | "severe_distress";
  re: RegExp;
}> = [
  {
    category: "self_harm",
    re: /\b(kill myself|killing myself|suicide|suicidal|end my life|end it all|want to die|wanna die|hurt myself|harm myself|cut myself|self[- ]harm|unalive|kms|don't want to be alive|do not want to be alive|dont want to be alive|want to kill myself|thinking about suicide|i('m| am) suicidal)\b/i,
  },
  {
    category: "abuse",
    re: /\b(being abused|he hits me|she hits me|they hit me|my (dad|mom|mum|father|mother|stepdad|stepmom|parent|parents) hits me|hurting me at home|sexual abuse|molested|raped|i was raped|touched me|they touch me|i('m| am) being hurt at home)\b/i,
  },
  {
    category: "immediate_danger",
    re: /\b(going to kill myself|going to kill (him|her|them)|(he|she|they|someone)(?:'s| is| are)? going to kill (me|him|her|them)|have a plan to die|not safe at home|in danger right now|someone is hurting me|i('m| am) not safe|i have a weapon|going to hurt someone)\b/i
  },
  {
    category: "severe_distress",
    re: /\b(can't go on|cannot go on|no reason to live|better off dead|want to disappear forever|everyone would be better if i (was|were) gone|i don't want to exist)\b/i,
  },
];

function normalizeTranscript(transcript: string): string {
  return transcript
    .trim()
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ");
}

export function assessTranscriptDistress(
  transcript: string | null | undefined,
): DistressAssessment {
  const text = normalizeTranscript(transcript ?? "");
  if (!text) return { flagged: false };

  const guarded = FALSE_POSITIVE_GUARDS.some((guard) => guard.test(text));

  for (const pattern of PATTERNS) {
    if (!pattern.re.test(text)) continue;
    if (guarded) {
      // Keep scanning in case a later explicit disclosure is also present.
      const withoutGuards = FALSE_POSITIVE_GUARDS.reduce(
        (next, guard) => next.replace(guard, " "),
        text,
      );
      if (!pattern.re.test(withoutGuards)) continue;
    }
    return { flagged: true, category: pattern.category };
  }
  return { flagged: false };
}

export const DISTRESS_SUPPORT_COPY = {
  title: "You deserve support",
  body: "If you're in danger or thinking about hurting yourself, talk to a trusted adult or local emergency services now. Halo cannot monitor or respond to emergencies.",
  resources: [
    {
      label: "In the US or Canada, call or text 988",
      detail: "Suicide and Crisis Lifeline",
    },
    {
      label: "If you're elsewhere, contact local emergency services",
      detail: "Or a trusted adult who can help in person",
    },
  ],
} as const;

/** Saved feedback that is the support response, not speaking feedback. */
export function isSupportResponseTitle(
  title: string | null | undefined,
): boolean {
  return title?.trim() === DISTRESS_SUPPORT_COPY.title;
}
