/**
 * Gather eligible My Voice history and build a compact synthesis input.
 */

import type { VoicePlanetId } from "@/lib/home/voicePlanets";
import { getCompletedPracticeSessionsForUser } from "@/lib/journey/data";
import {
  getHistoricalPromptText,
  snapshotMatchesCurrentPrompt,
} from "@/lib/prompts";
import { sessionHasSafetyConcern } from "@/lib/safety/sessionSafety";
import { getActiveOrbits } from "@/lib/orbits/catalog";
import { createClient } from "@/lib/supabase/server";
import type { OrbitSummativeAnalysisContent } from "@/lib/orbits/types";
import { parseStoredFeedbackPayload } from "@/lib/sessions/feedbackPayload";
import type {
  SessionAttemptRow,
  SessionWithAttempts,
} from "@/lib/sessions/types";
import { buildMyVoiceAcousticEvidence } from "./acoustics";
import {
  MY_VOICE_MAX_ANALYSIS_SNIPPETS,
  MY_VOICE_MAX_ORBIT_SUMMARIES,
  MY_VOICE_MIN_EVIDENCE_RESPONSES,
  MY_VOICE_TRANSCRIPT_CHAR_LIMIT,
} from "./thresholds";
import type {
  MyVoiceAvailableScenario,
  MyVoiceOrbitSummativeSnippet,
  MyVoicePlanetCoverage,
  MyVoiceQuestionKind,
  MyVoiceResponseEvidence,
  MyVoiceSynthesisInput,
} from "./types";

const EMPTY_COVERAGE: MyVoicePlanetCoverage = {
  connect: 0,
  stand: 0,
  explore: 0,
  express: 0,
};

function isVoicePlanet(value: string | null | undefined): value is VoicePlanetId {
  return (
    value === "connect" ||
    value === "stand" ||
    value === "explore" ||
    value === "express"
  );
}

function sessionTime(session: SessionWithAttempts): string {
  return session.completed_at ?? session.created_at;
}

/**
 * Eligible reflections for My Voice:
 * - completed planet / daily / orbit sessions
 * - Orbit: one canonical response per (progress, question). Earliest kept
 * - Abandoned retries are not separate sessions; attempt 2 stays on same session
 * - Summative Orbit Analysis is NOT counted as a user response
 */
export function selectEligibleMyVoiceSessions(
  sessions: SessionWithAttempts[],
): SessionWithAttempts[] {
  const completed = sessions.filter((s) => s.status === "completed");
  const nonOrbit: SessionWithAttempts[] = [];
  const byCanonKey = new Map<string, SessionWithAttempts>();

  for (const session of completed) {
    if (session.source !== "orbit") {
      nonOrbit.push(session);
      continue;
    }
    const qKey = session.orbit_question_key ?? session.id;
    const key = `${session.user_orbit_progress_id ?? "none"}:${qKey}`;
    const existing = byCanonKey.get(key);
    if (
      !existing ||
      new Date(sessionTime(session)).getTime() <
        new Date(sessionTime(existing)).getTime()
    ) {
      byCanonKey.set(key, session);
    }
  }

  return [...nonOrbit, ...byCanonKey.values()].sort(
    (a, b) =>
      new Date(sessionTime(a)).getTime() - new Date(sessionTime(b)).getTime(),
  );
}

export function planetCoverageFromSessions(
  sessions: SessionWithAttempts[],
): MyVoicePlanetCoverage {
  const coverage = { ...EMPTY_COVERAGE };
  for (const session of sessions) {
    if (isVoicePlanet(session.planet)) {
      coverage[session.planet] += 1;
    }
  }
  return coverage;
}

function summarizeSelfReportedComfort(
  sessions: SessionWithAttempts[],
): MyVoiceSynthesisInput["selfReportedComfort"] {
  const values = sessions
    .map((s) => s.comfort_after)
    .filter((v): v is number => typeof v === "number" && v >= 1 && v <= 5);
  if (values.length === 0) return null;
  return {
    responseCount: values.length,
    note: "These are optional self-reports about comfort expressing themselves. They are not AI observations and not acoustic measurements.",
  };
}

function analysisRows(session: SessionWithAttempts) {
  const raw = session.session_analyses;
  if (!raw) return [];
  return Array.isArray(raw) ? raw : [raw];
}

function readyAnalysis(session: SessionWithAttempts) {
  const rows = analysisRows(session);
  return rows.find((a) => a.status === "ready") ?? null;
}

function periodForIndex(
  index: number,
  total: number,
): "earlier" | "middle" | "recent" {
  if (total <= 3) return "recent";
  const third = total / 3;
  if (index < third) return "earlier";
  if (index < third * 2) return "middle";
  return "recent";
}

function clipTranscript(text: string | null | undefined): string | null {
  const trimmed = text?.trim() ?? "";
  if (!trimmed) return null;
  if (trimmed.length <= MY_VOICE_TRANSCRIPT_CHAR_LIMIT) return trimmed;
  return `${trimmed.slice(0, MY_VOICE_TRANSCRIPT_CHAR_LIMIT).trim()}…`;
}

function sortedAttempts(session: SessionWithAttempts): SessionAttemptRow[] {
  return [...(session.session_attempts ?? [])].sort(
    (a, b) => a.attempt_number - b.attempt_number,
  );
}

function attemptTranscript(attempt: SessionAttemptRow | undefined): string | null {
  return clipTranscript(attempt?.transcript);
}

/** Wording that asks what someone would do, not what they did. */
const IMAGINED_WORDING =
  /\b(hypothetical|imagine|pretend|suppose|would you|could you|might you|you'd|if you (could|were|had))\b/i;

/** "A friend asks...", "You receive...": a situation the question made up. */
const IMAGINED_OPENING =
  /^(you|you're|you've|your|a|an|someone|somebody|two|several|people|everyone|friends|during|after|before|while)\b[^?]*[.!]\s/i;

export function questionKindForSession(
  session: Pick<SessionWithAttempts, "source" | "prompt_text_snapshot">,
): MyVoiceQuestionKind {
  if (session.source === "orbit") return "scenario_practice";
  const question = (session.prompt_text_snapshot ?? "")
    .trim()
    .replace(/[’‘]/g, "'");
  if (IMAGINED_WORDING.test(question) || IMAGINED_OPENING.test(question)) {
    return "imagined_setup";
  }
  return "open_or_personal";
}

export function questionTextForSession(
  session: Pick<
    SessionWithAttempts,
    "prompt_id" | "prompt_text_snapshot" | "source"
  >,
): string {
  const snapshot = session.prompt_text_snapshot?.trim();
  if (snapshot) return snapshot;
  return (
    getHistoricalPromptText(session.prompt_id, session.prompt_text_snapshot) ??
    "Question text unavailable."
  );
}

/** When a safety-flagged session last changed, or null when there are none. */
export function latestSafetyExclusionAt(
  sessions: SessionWithAttempts[],
): string | null {
  const times = sessions
    .filter(sessionHasSafetyConcern)
    .flatMap((session) => [
      sessionTime(session),
      ...(session.session_attempts ?? []).map((attempt) => attempt.created_at),
      ...analysisRows(session).map((row) => row.completed_at),
    ])
    .filter((value): value is string => Boolean(value))
    .map((value) => new Date(value).getTime());
  return times.length > 0 ? new Date(Math.max(...times)).toISOString() : null;
}

function pickRepresentativeSessions(
  sessions: SessionWithAttempts[],
  max: number,
): SessionWithAttempts[] {
  if (sessions.length <= max) return sessions;

  const withTranscript = sessions.filter((session) =>
    sortedAttempts(session).some((attempt) => Boolean(attempt.transcript?.trim())),
  );
  const pool =
    withTranscript.length >= Math.min(5, max) ? withTranscript : sessions;

  const earlierCount = Math.max(2, Math.floor(max * 0.3));
  const recentCount = Math.max(4, Math.floor(max * 0.5));
  const middleCount = Math.max(0, max - earlierCount - recentCount);

  const earlier = pool.slice(0, earlierCount);
  const recent = pool.slice(-recentCount);
  const middleStart = Math.floor(pool.length / 3);
  const middle = pool.slice(middleStart, middleStart + middleCount);

  const seen = new Set<string>();
  const out: SessionWithAttempts[] = [];
  for (const session of [...earlier, ...middle, ...recent]) {
    if (seen.has(session.id)) continue;
    seen.add(session.id);
    out.push(session);
  }
  return out.sort(
    (a, b) =>
      new Date(sessionTime(a)).getTime() - new Date(sessionTime(b)).getTime(),
  );
}

export function toResponseEvidence(
  session: SessionWithAttempts,
  index: number,
  total: number,
): MyVoiceResponseEvidence {
  const attempts = sortedAttempts(session);
  const first = attempts[0];
  const latest = attempts[attempts.length - 1];
  const analysis = readyAnalysis(session);
  const questionText = questionTextForSession(session);
  const historicalQuestion =
    session.source !== "orbit" &&
    Boolean(session.prompt_id) &&
    Boolean(session.prompt_text_snapshot?.trim()) &&
    !snapshotMatchesCurrentPrompt(
      session.prompt_id,
      session.prompt_text_snapshot,
    );

  return {
    recordedAt: sessionTime(session),
    planet: isVoicePlanet(session.planet) ? session.planet : "uncategorized",
    source:
      session.source === "orbit" || session.source === "daily"
        ? session.source
        : "planet",
    period: periodForIndex(index, total),
    questionText,
    questionKind: questionKindForSession(session),
    historicalQuestion,
    transcript: attemptTranscript(latest),
    firstAttemptTranscript:
      attempts.length > 1 ? attemptTranscript(first) : null,
    retakeComparison: analysis?.comparison_observation?.trim() || null,
    selfReportedComfort:
      typeof session.comfort_after === "number" ? session.comfort_after : null,
    feelingReflection: session.feeling_reflection,
    speakingInsightNotes: speakingInsightNotesFromAnalysis(analysis),
  };
}

function speakingInsightNotesFromAnalysis(
  analysis: ReturnType<typeof readyAnalysis>,
): MyVoiceResponseEvidence["speakingInsightNotes"] {
  if (!analysis) return null;
  const payload = parseStoredFeedbackPayload(analysis.evidence);
  const insights = payload?.speakingInsights;
  if (!insights) return null;
  return {
    pacing: insights.pacing?.body ?? null,
    tone: insights.tone?.body ?? null,
    phrasing: insights.phrasing?.body ?? null,
    structure: insights.structure?.body ?? null,
    body: insights.body ?? null,
  };
}

function parseOrbitContent(
  json: unknown,
): OrbitSummativeAnalysisContent | null {
  if (!json || typeof json !== "object") return null;
  const row = json as Record<string, unknown>;
  if (
    typeof row.whatBecameClearer !== "string" ||
    typeof row.howYourVoiceMoved !== "string"
  ) {
    return null;
  }
  return {
    whatBecameClearer: row.whatBecameClearer.trim(),
    whatKeptComingUp:
      typeof row.whatKeptComingUp === "string" ? row.whatKeptComingUp : "",
    howYourVoiceMoved: row.howYourVoiceMoved.trim(),
    carryThisWithYou:
      typeof row.carryThisWithYou === "string" ? row.carryThisWithYou : "",
    practicePrompt:
      typeof row.practicePrompt === "string" ? row.practicePrompt : null,
  };
}

export async function countCompletedOrbitsForUser(
  userId: string,
): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("user_orbit_progress")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "completed");

  if (error) {
    console.error("[myVoice] completed orbit count failed:", error.message);
    return 0;
  }
  return count ?? 0;
}

export async function loadOrbitSummativeSnippets(
  userId: string,
): Promise<MyVoiceOrbitSummativeSnippet[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orbit_summative_analyses")
    .select(
      `
      orbit_key,
      completed_at,
      created_at,
      analysis_json,
      status,
      user_orbit_progress!orbit_summative_analyses_user_orbit_progress_id_fkey (
        orbit_title_snapshot,
        completed_at
      )
    `,
    )
    .eq("user_id", userId)
    .eq("status", "ready")
    .order("completed_at", { ascending: false, nullsFirst: false })
    .limit(MY_VOICE_MAX_ORBIT_SUMMARIES);

  if (error) {
    console.error("[myVoice] orbit summatives fetch failed:", error.message);
    return [];
  }

  const snippets: MyVoiceOrbitSummativeSnippet[] = [];
  for (const row of data ?? []) {
    const content = parseOrbitContent(row.analysis_json);
    if (!content) continue;
    const progress = Array.isArray(row.user_orbit_progress)
      ? row.user_orbit_progress[0]
      : row.user_orbit_progress;
    const completedAt =
      (progress as { completed_at?: string | null } | null)?.completed_at ??
      (row.completed_at as string | null) ??
      (row.created_at as string);
    const title =
      (progress as { orbit_title_snapshot?: string | null } | null)
        ?.orbit_title_snapshot ??
      (row.orbit_key as string);

    snippets.push({
      orbitKey: row.orbit_key as string,
      orbitTitle: title,
      completedAt,
      whatBecameClearer: content.whatBecameClearer,
      howYourVoiceMoved: content.howYourVoiceMoved,
      whatKeptComingUp: content.whatKeptComingUp || null,
    });
  }

  return snippets;
}

type SessionAcousticSample = {
  sessionId: string;
  recordedAt: string;
  metrics: unknown;
};

async function loadAcousticSamplesForSessions(
  sessions: SessionWithAttempts[],
): Promise<SessionAcousticSample[]> {
  const ids = sessions.map((session) => session.id);
  if (ids.length === 0) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("session_attempts")
    .select("session_id, attempt_number, acoustic_metrics")
    .in("session_id", ids);

  if (error) {
    if (/acoustic_metrics|does not exist|schema cache/i.test(error.message)) {
      return [];
    }
    console.error("[myVoice] acoustic fetch failed:", error.message);
    return [];
  }

  const latestBySession = new Map<string, { attempt: number; metrics: unknown }>();
  for (const row of data ?? []) {
    const sessionId = row.session_id as string;
    const attempt = Number(row.attempt_number) || 1;
    const existing = latestBySession.get(sessionId);
    if (!existing || attempt >= existing.attempt) {
      latestBySession.set(sessionId, {
        attempt,
        metrics: row.acoustic_metrics,
      });
    }
  }

  return sessions.map((session) => ({
    sessionId: session.id,
    recordedAt: sessionTime(session),
    metrics: latestBySession.get(session.id)?.metrics ?? null,
  }));
}

function availableScenarios(
  sessions: SessionWithAttempts[],
): MyVoiceAvailableScenario[] {
  const practiced = new Set(sessions.map((session) => session.orbit_key));
  const flagged = new Set(
    sessions.filter(sessionHasSafetyConcern).map((session) => session.orbit_key),
  );
  // Do not point someone back to a scenario that led to a safety response.
  const offered = getActiveOrbits().filter(
    (orbit) => !flagged.has(orbit.orbitKey),
  );
  return offered.map((orbit) => ({
    key: orbit.orbitKey,
    title: orbit.title,
    planet: orbit.homePlanet,
    about: orbit.shortDescription,
    alreadyPracticed: practiced.has(orbit.orbitKey),
  }));
}

export function buildMyVoiceSynthesisInput(opts: {
  eligibleSessions: SessionWithAttempts[];
  orbitSummaries: MyVoiceOrbitSummativeSnippet[];
  acousticSamples?: SessionAcousticSample[];
}): MyVoiceSynthesisInput | null {
  const flaggedSessions = opts.eligibleSessions.filter(sessionHasSafetyConcern);
  const flaggedIds = new Set(flaggedSessions.map((session) => session.id));
  const flaggedOrbitKeys = new Set(
    flaggedSessions.map((session) => session.orbit_key).filter(Boolean),
  );
  // A session with no usable words cannot support a pattern.
  const evidenceSessions = opts.eligibleSessions.filter(
    (session) =>
      !flaggedIds.has(session.id) &&
      Boolean(attemptTranscript(sortedAttempts(session).at(-1))),
  );
  if (evidenceSessions.length < MY_VOICE_MIN_EVIDENCE_RESPONSES) return null;

  const firstSessionAt = sessionTime(evidenceSessions[0]!);
  const latestSessionAt = sessionTime(evidenceSessions.at(-1)!);
  const representative = pickRepresentativeSessions(
    evidenceSessions,
    MY_VOICE_MAX_ANALYSIS_SNIPPETS,
  );
  const indexById = new Map(
    evidenceSessions.map((session, index) => [session.id, index] as const),
  );

  return {
    totalSessions: opts.eligibleSessions.length - flaggedSessions.length,
    evidenceSessionCount: evidenceSessions.length,
    planetCoverage: planetCoverageFromSessions(evidenceSessions),
    timeRange: {
      firstSessionAt,
      latestSessionAt,
    },
    responses: representative.map((session) =>
      toResponseEvidence(
        session,
        indexById.get(session.id) ?? 0,
        evidenceSessions.length,
      ),
    ),
    // A scenario summary can restate a flagged answer, so drop it too.
    orbitSummaries: opts.orbitSummaries.filter(
      (summary) => !flaggedOrbitKeys.has(summary.orbitKey),
    ),
    selfReportedComfort: summarizeSelfReportedComfort(evidenceSessions),
    speakingEvidence: buildMyVoiceAcousticEvidence(
      (opts.acousticSamples ?? []).filter(
        (sample) => !flaggedIds.has(sample.sessionId),
      ),
    ),
    availableScenarios: availableScenarios(opts.eligibleSessions),
    previousSummary: null,
  };
}

export type MyVoiceHistoryBundle = {
  eligibleSessions: SessionWithAttempts[];
  planetCoverage: MyVoicePlanetCoverage;
  completedOrbitCount: number;
  latestSessionAt: string | null;
  firstSessionAt: string | null;
  safetyExclusionAt: string | null;
  synthesisInput: MyVoiceSynthesisInput | null;
};

export async function gatherMyVoiceHistory(
  userId: string,
): Promise<MyVoiceHistoryBundle> {
  const [allSessions, completedOrbitCount, orbitSummaries] = await Promise.all([
    getCompletedPracticeSessionsForUser(userId),
    countCompletedOrbitsForUser(userId),
    loadOrbitSummativeSnippets(userId),
  ]);

  const eligibleSessions = selectEligibleMyVoiceSessions(allSessions);
  const planetCoverage = planetCoverageFromSessions(eligibleSessions);
  const firstSessionAt =
    eligibleSessions.length > 0 ? sessionTime(eligibleSessions[0]!) : null;
  const latestSessionAt =
    eligibleSessions.length > 0
      ? sessionTime(eligibleSessions[eligibleSessions.length - 1]!)
      : null;

  if (eligibleSessions.length === 0) {
    return {
      eligibleSessions,
      planetCoverage,
      completedOrbitCount,
      latestSessionAt,
      firstSessionAt,
      safetyExclusionAt: null,
      synthesisInput: null,
    };
  }

  const acousticSamples = await loadAcousticSamplesForSessions(
    eligibleSessions.filter((session) => !sessionHasSafetyConcern(session)),
  );

  return {
    eligibleSessions,
    planetCoverage,
    completedOrbitCount,
    latestSessionAt,
    firstSessionAt,
    safetyExclusionAt: latestSafetyExclusionAt(eligibleSessions),
    synthesisInput: buildMyVoiceSynthesisInput({
      eligibleSessions,
      orbitSummaries,
      acousticSamples,
    }),
  };
}
