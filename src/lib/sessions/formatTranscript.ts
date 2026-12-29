/**
 * Display formatting for spoken transcripts.
 * Preserves the speaker's exact words, including fillers and repetitions.
 * Adds capitalization, punctuation, and paragraph breaks only.
 */

import { repairSpacingAndPunctuation } from "@/lib/text/repairPunctuation";

const QUESTION_STARTERS = new Set([
  "who",
  "whom",
  "whose",
  "what",
  "whats",
  "when",
  "where",
  "why",
  "how",
  "which",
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

const WH_QUESTION_WORDS = new Set([
  "who",
  "whom",
  "whose",
  "what",
  "whats",
  "when",
  "where",
  "why",
  "how",
  "which",
]);

const INVERTED_HELPERS = new Set([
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
  "have",
  "has",
  "had",
]);

const CLAUSE_BREAK_CUES = new Set([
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

function bareWord(word: string | undefined): string {
  return word?.replace(/[^A-Za-z']/g, "").toLowerCase() ?? "";
}

function starterWord(word: string | undefined): string {
  return bareWord(word).replace(/'/g, "");
}

const QUESTION_SUBJECTS = new Set([
  "i",
  "you",
  "we",
  "they",
  "he",
  "she",
  "it",
  "there",
]);

function looksLikeWhStatement(words: string[]): boolean {
  const second = bareWord(words[1]);
  const third = bareWord(words[2]);
  // "What happened was..." / "How I felt was..." / "Why I left..." are statements.
  if (second === "happened" || second === "matters") return true;
  if (QUESTION_SUBJECTS.has(second) && !INVERTED_HELPERS.has(third)) return true;
  return false;
}

function looksLikeQuestion(words: string[]): boolean {
  if (words.length < 2 || words.length > 18) return false;
  const first = starterWord(words[0]);
  const second = bareWord(words[1]);
  const third = bareWord(words[2]);

  if (INVERTED_HELPERS.has(first)) {
    return QUESTION_SUBJECTS.has(second);
  }

  if (!QUESTION_STARTERS.has(first)) return false;

  if (WH_QUESTION_WORDS.has(first)) {
    if (looksLikeWhStatement(words)) return false;
    if (INVERTED_HELPERS.has(second)) {
      return QUESTION_SUBJECTS.has(third) || words.length <= 8;
    }
    return true;
  }

  if (QUESTION_SUBJECTS.has(second)) {
    return INVERTED_HELPERS.has(third);
  }
  if (INVERTED_HELPERS.has(second)) {
    return QUESTION_SUBJECTS.has(third) || words.length <= 6;
  }
  return words.length <= 4;
}

function repairFalseQuestionMarks(text: string): string {
  return text.replace(/([^.!?]+)\?/g, (full, clause: string) => {
    const words = splitWords(clause);
    if (looksLikeQuestion(words)) return full;
    return `${clause.trim()}.`;
  });
}

function restoreClearQuestionMarks(text: string): string {
  return text.replace(/([^.!?]+)\./g, (full, clause: string) => {
    const words = splitWords(clause);
    if (looksLikeQuestion(words)) return `${clause.trim()}?`;
    return full;
  });
}

function mergeTinySentences(text: string): string {
  const parts = text
    .split(/(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length <= 1) return text.trim();

  const merged: string[] = [];
  for (const part of parts) {
    const words = splitWords(part.replace(/[.!?]+$/, ""));
    const prev = merged[merged.length - 1];
    if (prev && words.length > 0 && words.length <= 3 && !looksLikeQuestion(words)) {
      const prevBody = prev.replace(/[.!?]+$/, "");
      const joiner = /[.!?]$/.test(prev) && looksLikeQuestion(splitWords(prevBody))
        ? " "
        : ", ";
      const nextBody = part.replace(/^[A-Z]/, (letter) => letter.toLowerCase());
      merged[merged.length - 1] = `${prevBody}${joiner}${nextBody}`;
      continue;
    }
    merged.push(part);
  }
  return merged.join(" ");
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
    current.push(word);

    const next = words[i + 1];
    const nextBare = bareWord(next);
    const cueBreak =
      next && CLAUSE_BREAK_CUES.has(nextBare) && current.length >= 28;
    const questionAhead =
      current.length >= 6 &&
      next &&
      words.length - (i + 1) >= 3 &&
      looksLikeQuestion(words.slice(i + 1, i + 8));
    const questionComplete =
      current.length >= 4 &&
      current.length <= 8 &&
      looksLikeQuestion(current) &&
      next &&
      !INVERTED_HELPERS.has(nextBare) &&
      !QUESTION_SUBJECTS.has(nextBare);

    if (!next || cueBreak || questionAhead || questionComplete) {
      flush();
    }
  }
  flush();

  const formatted = sentences.map((sentenceWords, index) => {
    const copy = [...sentenceWords];
    copy[0] = capitalizeWord(copy[0]!);
    const body = copy.join(" ");
    const end = looksLikeQuestion(copy) ? "?" : ".";
    const withComma =
      copy.length >= 12
        ? body.replace(
            /\s+\b(and|but|so|because)\b/i,
            (match, conjunction: string, offset: number) =>
              offset > 18 ? `, ${conjunction}` : match,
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
  if (sentences.length <= 4) return sentences.join(" ");

  const paragraphs: string[] = [];
  for (let i = 0; i < sentences.length; i += 4) {
    paragraphs.push(sentences.slice(i, i + 4).join(" "));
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
    const repaired = mergeTinySentences(
      restoreClearQuestionMarks(repairFalseQuestionMarks(raw)),
    );
    const capitalized = capitalizeSentences(repaired);
    return paragraphize(capitalized);
  }

  return formatUnpunctuated(raw);
}

const FILLER_WORDS = new Set([
  "um",
  "uh",
  "erm",
  "er",
  "ah",
  "hmm",
  "mm",
  "mmm",
  "uhh",
  "umm",
]);

const FUNCTION_WORDS = new Set([
  "i",
  "a",
  "an",
  "the",
  "to",
  "and",
  "but",
  "so",
  "or",
  "it",
  "that",
  "this",
  "we",
  "you",
  "they",
  "my",
  "of",
  "in",
  "on",
  "for",
  "is",
  "was",
  "im",
  "i'm",
]);

function spokenBare(token: string): string {
  return token.replace(/[^A-Za-z']/g, "").toLowerCase();
}

function attachTrailingPunctuation(kept: string, dropped: string): string {
  const trail = dropped.match(/[^A-Za-z0-9']+$/)?.[0] ?? "";
  if (!trail) return kept;
  if (/[.!?]$/.test(kept)) return kept;
  return `${kept.replace(/[,:;]+$/, "")}${trail}`;
}

function collapseImmediateRepeats(tokens: string[]): string[] {
  const out: string[] = [];
  for (const token of tokens) {
    const prev = out[out.length - 1];
    const bare = spokenBare(token);
    const prevBare = prev ? spokenBare(prev) : "";
    if (
      prev &&
      bare &&
      bare === prevBare &&
      (FILLER_WORDS.has(bare) || FUNCTION_WORDS.has(bare))
    ) {
      out[out.length - 1] = attachTrailingPunctuation(prev, token);
      continue;
    }
    if (prev && FILLER_WORDS.has(bare) && FILLER_WORDS.has(prevBare)) {
      out[out.length - 1] = attachTrailingPunctuation(prev, token);
      continue;
    }
    out.push(token);
  }
  return out;
}

function collapseRepeatedPhrases(tokens: string[], size: number): string[] {
  if (tokens.length < size * 2) return tokens;
  const out: string[] = [];
  let i = 0;
  while (i < tokens.length) {
    if (i + size * 2 <= tokens.length) {
      const first = tokens.slice(i, i + size).map(spokenBare);
      const second = tokens.slice(i + size, i + size * 2).map(spokenBare);
      const same =
        first.every(Boolean) &&
        first.every((word, index) => word === second[index]);
      if (same) {
        i += size;
        continue;
      }
    }
    out.push(tokens[i]!);
    i += 1;
  }
  return out;
}

function dropLeadingFillers(tokens: string[]): string[] {
  let start = 0;
  while (start < tokens.length && FILLER_WORDS.has(spokenBare(tokens[start]!))) {
    start += 1;
  }
  if (start === 0 || start >= tokens.length) return tokens;
  const rest = tokens.slice(start);
  rest[0] = capitalizeWord(rest[0]!);
  return rest;
}

function dropFillerRestarts(tokens: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const current = tokens[i]!;
    const filler = tokens[i + 1];
    const restart = tokens[i + 2];
    if (
      filler &&
      restart &&
      spokenBare(current) &&
      spokenBare(current) === spokenBare(restart) &&
      FILLER_WORDS.has(spokenBare(filler))
    ) {
      continue;
    }
    if (
      filler &&
      FILLER_WORDS.has(spokenBare(current)) &&
      spokenBare(filler) &&
      out.length > 0 &&
      spokenBare(out[out.length - 1]!) === spokenBare(filler)
    ) {
      continue;
    }
    out.push(current);
  }
  return out;
}

function cleanSentence(sentence: string): string {
  const endMatch = sentence.match(/[.!?]+$/);
  const end = endMatch?.[0] ?? "";
  const body = end ? sentence.slice(0, -end.length).trim() : sentence.trim();
  let tokens = splitWords(body);
  if (tokens.length === 0) return sentence.trim();

  tokens = collapseRepeatedPhrases(tokens, 3);
  tokens = collapseRepeatedPhrases(tokens, 2);
  tokens = collapseImmediateRepeats(tokens);
  tokens = dropFillerRestarts(tokens);
  tokens = collapseImmediateRepeats(tokens);
  tokens = dropLeadingFillers(tokens);
  if (tokens.length === 0) return sentence.trim();

  tokens[0] = capitalizeWord(tokens[0]!);
  return `${tokens.join(" ")}${end}`;
}

/**
 * Lightly cleaned display version of a transcript.
 * Corrects punctuation and capitalization, and drops unnecessary filler
 * repetitions and false starts. Does not add words or change meaning.
 * The original verbatim transcript stays stored separately.
 */
export function cleanTranscriptForDisplay(
  transcript: string | null | undefined,
): string {
  const formatted = formatTranscriptForDisplay(transcript);
  if (!formatted) return "";

  const paragraphs = formatted.split(/\n\n+/);
  const cleaned = paragraphs
    .map((paragraph) => {
      const sentences = paragraph
        .split(/(?<=[.!?])\s+/)
        .map((part) => part.trim())
        .filter(Boolean)
        .map(cleanSentence)
        .filter(Boolean);
      return sentences.join(" ");
    })
    .filter(Boolean);

  return cleaned.join("\n\n") || formatted;
}
