/**
 * Word-preserving punctuation and spacing repair.
 * Restores missing spaces, apostrophes, and sentence capitalization.
 * Does not rewrite grammar or substitute vocabulary.
 */

const CONTRACTIONS: Record<string, string> = {
  im: "I'm",
  ive: "I've",
  dont: "don't",
  doesnt: "doesn't",
  didnt: "didn't",
  cant: "can't",
  couldnt: "couldn't",
  shouldnt: "shouldn't",
  wouldnt: "wouldn't",
  wont: "won't",
  isnt: "isn't",
  arent: "aren't",
  wasnt: "wasn't",
  werent: "weren't",
  hasnt: "hasn't",
  havent: "haven't",
  hadnt: "hadn't",
  thats: "that's",
  whats: "what's",
  theres: "there's",
  heres: "here's",
  youre: "you're",
  theyre: "they're",
  youve: "you've",
  theyve: "they've",
  weve: "we've",
};

function preserveCase(original: string, restored: string): string {
  if (!original) return restored;
  if (original === original.toUpperCase() && original.length > 1) {
    return restored.toUpperCase();
  }
  if (original[0] === original[0]?.toUpperCase()) {
    return restored[0]!.toUpperCase() + restored.slice(1);
  }
  return restored;
}

function repairToken(token: string): string {
  const match = token.match(/^([^A-Za-z]*)([A-Za-z]+(?:'[A-Za-z]+)?)([^A-Za-z]*)$/);
  if (!match) return token;
  const [, prefix, core, suffix] = match;
  const lower = core!.toLowerCase();

  if (lower === "i") {
    return `${prefix}I${suffix}`;
  }
  if (lower === "i'm" || lower === "i've" || lower === "i'd" || lower === "i'll") {
    return `${prefix}I${core!.slice(1)}${suffix}`;
  }

  const mapped = CONTRACTIONS[lower];
  if (!mapped) return token;
  return `${prefix}${preserveCase(core!, mapped)}${suffix}`;
}

/** Insert spaces that speech-to-text or the model dropped. */
export function repairMissingSpaces(text: string): string {
  return text
    .replace(/([a-z])(I(?:['’](?:m|ve|d|ll))?)\b/g, "$1 $2")
    .replace(/([a-z])([A-Z][a-z])/g, "$1 $2")
    .replace(/([.!?])([A-Za-z])/g, "$1 $2")
    .replace(/,([A-Za-z])/g, ", $1")
    .replace(/([A-Za-z0-9.!?])(["”'])([A-Z])/g, "$1$2 $3")
    .replace(/[ \t]{2,}/g, " ");
}

/** Restore apostrophes and the pronoun I without changing other words. */
export function repairContractionsAndI(text: string): string {
  return text
    .split(/(\s+)/)
    .map((part) => (/\s/.test(part) ? part : repairToken(part)))
    .join("");
}

export function repairSpacingAndPunctuation(text: string): string {
  const spaced = repairMissingSpaces(text.replace(/\u00a0/g, " "));
  return repairContractionsAndI(spaced);
}
