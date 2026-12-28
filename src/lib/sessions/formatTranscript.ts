/**
 * Display formatting for spoken transcripts.
 * Preserves the speaker's exact words, including fillers and repetitions.
 * Adds capitalization, punctuation, and paragraph breaks only.
 */

import { repairSpacingAndPunctuation } from "@/lib/text/repairPunctuation";

const QUESTION_STARTERS = new Set([
  "who",
  "what",
  "when",
  "where",
  "why",
  "how",
  "do",
  "does",
  "did",
  "is",
  "are",
  "was",
  "were",
  "can",
  "could",
  "would",
  "should",
  "will",
  "am",
]);

const SENTENCE_BREAK_CUES = new Set([
  "and",
  "but",
  "so",
  "then",
  "because",
  "anyway",
]);

function hasSentencePunctuation(text: string): boolean {
  return /[.!?]/.test(text);
}

/** True when a transcript contains enough real words to analyze as speech. */
export function transcriptLooksLikeSpeech(
  text: string | null | undefined,
): boolean {
  const value = text?.trim() ?? "";
  if (!value) return false;
  const letterWords = value.split(/\s+/).filter((word) => /[A-Za-z]/.test(word));
  const letters = value.match(/[A-Za-z]/g)?.length ?? 0;
  return letterWords.length >= 4 && letters >= 12;
}

function capitalizeWord(word: string): string {
  if (!word) return word;
  const match = word.match(/^([^A-Za-z]*)([A-Za-z])(.*)$/);
  if (!match) return word;
  return `${match[1]}${match[2]!.toUpperCase()}${match[3]}`;
}

function splitWords(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

function looksLikeQuestion(words: string[]): boolean {
  const first = words[0]?.replace(/[^A-Za-z']/g, "").toLowerCase() ?? "";
  return QUESTION_STARTERS.has(first);
}

function formatUnpunctuated(raw: string): string {
  const words = splitWords(raw);
  if (words.length === 0) return "";

  const sentences: string[][] = [];
  let current: string[] = [];

  const flush = () => {
    if (current.length === 0) return;
    sentences.push(current);
    current = [];
  };

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i]!;
    const bare = word.replace(/[^A-Za-z']/g, "").toLowerCase();
    current.push(word);

    const next = words[i + 1];
    const nextBare = next?.replace(/[^A-Za-z']/g, "").toLowerCase() ?? "";
    const longEnough = current.length >= 12;
    const cueBreak =
      longEnough && next && SENTENCE_BREAK_CUES.has(nextBare) && current.length >= 8;
    const questionRestart =
      current.length >= 6 &&
      next &&
      QUESTION_STARTERS.has(nextBare) &&
      Boolean(words[i + 2]);

    if (!next || cueBreak || questionRestart || current.length >= 28) {
      flush();
    } else if (bare === "um" || bare === "uh") {
      // Keep fillers; they are not sentence boundaries.
    }
  }
  flush();

  const formatted = sentences.map((sentenceWords, index) => {
    const copy = [...sentenceWords];
    copy[0] = capitalizeWord(copy[0]!);
    const body = copy.join(" ");
    const end = looksLikeQuestion(copy) ? "?" : ".";
    const withComma =
      copy.length >= 10
        ? body.replace(
            /\s+\b(and|but|so|because)\b/i,
            (match, conjunction: string, offset: number) =>
              offset > 12 ? `, ${conjunction}` : match,
          )
        : body;
    return `${withComma}${end}${index < sentences.length - 1 ? " " : ""}`;
  });

  return paragraphize(formatted.join("").trim());
}

function capitalizeSentences(text: string): string {
  return text.replace(/(^|[.!?]\s+)([a-z])/g, (_m, prefix: string, letter: string) => {
    return `${prefix}${letter.toUpperCase()}`;
  });
}

function paragraphize(text: string): string {
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (sentences.length <= 3) return sentences.join(" ");

  const paragraphs: string[] = [];
  for (let i = 0; i < sentences.length; i += 3) {
    paragraphs.push(sentences.slice(i, i + 3).join(" "));
  }
  return paragraphs.join("\n\n");
}

/** Format a transcript for display without changing the spoken words. */
export function formatTranscriptForDisplay(
  transcript: string | null | undefined,
): string {
  const raw = repairSpacingAndPunctuation(transcript?.trim() ?? "");
  if (!raw) return "";

  if (hasSentencePunctuation(raw)) {
    const capitalized = capitalizeSentences(raw);
    return paragraphize(capitalized);
  }

  return formatUnpunctuated(raw);
}
