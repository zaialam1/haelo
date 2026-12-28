/**
 * Local Orbit search. Works without any paid model or embedding service.
 * Ranks catalog titles, descriptions, situations, questions, and synonyms.
 */

import { getOrbitRegion } from "@/lib/orbits/regions";
import type { OrbitListItem, OrbitRegionKey } from "@/lib/orbits/types";
import type { OrbitSearchMatch } from "@/lib/orbits/search";

const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "i",
  "im",
  "i'm",
  "me",
  "my",
  "to",
  "for",
  "of",
  "and",
  "or",
  "in",
  "on",
  "at",
  "is",
  "am",
  "are",
  "be",
  "it",
  "this",
  "that",
  "with",
  "about",
  "want",
  "feel",
  "feeling",
  "really",
  "just",
  "how",
  "what",
  "when",
  "people",
  "someone",
  "dont",
  "know",
]);

const SYNONYMS: Record<string, string[]> = {
  stand: ["assertive", "boundary", "speak", "defend"],
  myself: ["self", "boundary", "assertive"],
  assertive: ["stand", "boundary", "disagree", "no"],
  boundary: ["line", "limit", "stop", "no"],
  disagree: ["opinion", "argue", "pushback"],
  no: ["refuse", "decline", "boundary"],
  nervous: ["scared", "afraid", "anxious", "worried"],
  scared: ["nervous", "afraid", "fear", "judge"],
  speaking: ["talking", "speech", "presentation", "front"],
  talking: ["speaking", "conversation"],
  front: ["audience", "class", "presentation", "speaking"],
  left: ["excluded", "ignored", "lonely", "out"],
  out: ["excluded", "left", "ignored"],
  friends: ["friendship", "friend", "group"],
  friend: ["friends", "friendship", "new"],
  compare: ["comparison", "instagram", "online", "jealous"],
  instagram: ["social", "online", "feed", "likes", "compare"],
  online: ["digital", "instagram", "social", "messages"],
  judge: ["judgment", "idea", "opinion", "scared"],
  idea: ["opinion", "share", "create"],
  reply: ["message", "text", "respond", "immediately"],
  messages: ["reply", "text", "chat", "pressure"],
  immediately: ["reply", "pressure", "urgent"],
  pressure: ["reply", "perfect", "force"],
};

const QUERY_HINTS: Array<{ pattern: RegExp; orbitKeys: string[]; why: string }> =
  [
    {
      pattern: /stand up for myself|speak up|assert|boundary|draw the line/i,
      orbitKeys: [
        "speaking_up_draw_the_line",
        "speaking_up_saying_no",
        "speaking_up_i_disagree",
        "speaking_up_stop_pressuring_me",
      ],
      why: "This one is about saying where you stand.",
    },
    {
      pattern: /say no|saying no|don't know how to say no/i,
      orbitKeys: ["speaking_up_saying_no", "speaking_up_draw_the_line"],
      why: "This one is about turning something down clearly.",
    },
    {
      pattern: /talking in front|speak in front|presentation|nervous about talking/i,
      orbitKeys: [
        "putting_yourself_out_there_speaking_in_front_of_people",
        "putting_yourself_out_there_i_have_an_idea",
      ],
      why: "This one is about speaking when other people are listening.",
    },
    {
      pattern: /left out|feel left out/i,
      orbitKeys: [
        "friendships_people_left_out",
        "digital_being_left_out_online",
        "friendships_people_the_third_wheel",
      ],
      why: "This one is about feeling outside a friend group.",
    },
    {
      pattern: /compare myself|instagram|highlight reel|people on instagram/i,
      orbitKeys: [
        "digital_comparing_myself_to_others",
        "digital_everyone_else_looks_happier",
        "digital_beyond_the_likes",
      ],
      why: "This one is about comparison, including what you see online.",
    },
    {
      pattern: /make new friends|talking to someone new|new friend/i,
      orbitKeys: [
        "friendships_people_new_friend_now_what",
        "putting_yourself_out_there_talking_to_someone_new",
        "putting_yourself_out_there_new_room",
      ],
      why: "This one is about starting a new friendship.",
    },
    {
      pattern: /judge my idea|scared people will judge|share my idea/i,
      orbitKeys: [
        "putting_yourself_out_there_i_have_an_idea",
        "putting_yourself_out_there_showing_something_i_made",
        "putting_yourself_out_there_this_matters_to_me",
      ],
      why: "This one is about sharing an idea even if people might judge it.",
    },
    {
      pattern: /don't know what i want|do not know what i want|what i want/i,
      orbitKeys: [
        "figuring_things_out_i_dont_know_what_i_want",
        "figuring_things_out_what_do_i_actually_care_about",
        "figuring_things_out_big_decision",
      ],
      why: "This one is about sorting out what you actually want.",
    },
    {
      pattern: /reply to messages|pressure to reply|reply immediately/i,
      orbitKeys: [
        "digital_feeling_pressure_to_reply",
        "digital_when_a_group_chat_gets_mean",
        "speaking_up_i_need_more_time",
      ],
      why: "This one is about pressure to answer messages right away.",
    },
  ];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokens(text: string): string[] {
  return normalize(text)
    .split(" ")
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

function expandTokens(raw: string[]): string[] {
  const out = new Set(raw);
  for (const token of raw) {
    for (const extra of SYNONYMS[token] ?? []) out.add(extra);
  }
  return [...out];
}

function haystackFor(item: OrbitListItem): {
  title: string;
  body: string;
  questions: string;
  region: string;
} {
  const orbit = item.definition;
  const region = getOrbitRegion(orbit.regionKey)?.title ?? orbit.regionKey;
  return {
    title: normalize(orbit.title),
    body: normalize(
      [orbit.shortDescription, orbit.situation, orbit.openingBody].join(" "),
    ),
    questions: normalize(
      orbit.questions.map((q) => `${q.prompt} ${q.explanation}`).join(" "),
    ),
    region: normalize(region),
  };
}

function scoreItem(
  item: OrbitListItem,
  query: string,
  queryTokens: string[],
): { score: number; why: string } {
  const fields = haystackFor(item);
  let score = 0;
  const hits: string[] = [];

  for (const hint of QUERY_HINTS) {
    const hintIndex = hint.orbitKeys.indexOf(item.definition.orbitKey);
    if (hint.pattern.test(query) && hintIndex >= 0) {
      score += 36 - hintIndex * 8;
      hits.push(hint.why);
    }
  }

  const qNorm = normalize(query);
  if (fields.title.includes(qNorm) || qNorm.includes(fields.title)) {
    score += 16;
    hits.push("Its title is close to what you typed.");
  }

  for (const token of queryTokens) {
    if (fields.title.includes(token)) {
      score += 7;
      hits.push("Its title matches part of what you typed.");
    } else if (fields.body.includes(token)) {
      score += 4;
    } else if (fields.questions.includes(token)) {
      score += 3;
    } else if (fields.region.includes(token)) {
      score += 2;
    }
  }

  const why =
    hits[0] ??
    (score > 0
      ? "This scenario covers a situation close to what you typed."
      : "");
  return { score, why };
}

export function rankOrbitsLocally(
  query: string,
  items: OrbitListItem[],
  limit = 3,
): OrbitSearchMatch[] {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const queryTokens = expandTokens(tokens(trimmed));
  const hintedKeys = new Set(
    QUERY_HINTS.filter((hint) => hint.pattern.test(trimmed)).flatMap(
      (hint) => hint.orbitKeys,
    ),
  );
  const ranked = items
    .map((item) => {
      const { score, why } = scoreItem(item, trimmed, queryTokens);
      return { item, score, why };
    })
    .filter((row) => {
      if (hintedKeys.has(row.item.definition.orbitKey)) return row.score >= 4;
      if (hintedKeys.size > 0) return row.score >= 12;
      return row.score >= 4;
    })
    .sort((a, b) => {
      if (hintedKeys.size > 0) {
        const aHint = hintedKeys.has(a.item.definition.orbitKey) ? 1 : 0;
        const bHint = hintedKeys.has(b.item.definition.orbitKey) ? 1 : 0;
        if (aHint !== bHint) return bHint - aHint;
      }
      return (
        b.score - a.score ||
        a.item.definition.sortOrder - b.item.definition.sortOrder
      );
    })
    .slice(0, limit);

  return ranked.map(({ item, why }) => ({
    orbitKey: item.definition.orbitKey,
    title: item.definition.title,
    shortDescription: item.definition.shortDescription,
    regionKey: item.definition.regionKey as OrbitRegionKey,
    why,
  }));
}
