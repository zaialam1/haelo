import type { VoicePlanetId } from "@/lib/home/voicePlanets";
import {
  filterSessionsByPlanet,
  mapPracticeSessionsToJourneySessions,
  mapReflectionsToJourneySessions,
  mergeJourneySessions,
} from "@/lib/journey/mapSession";
import type { JourneySession } from "@/lib/journey/types";
import {
  getPlanetPageContent,
  type PlanetPageContent,
  type PlanetRecentSession,
} from "@/lib/planets/content";
import {
  evolutionLevelFromSessionCount,
  type PlanetEvolutionLevel,
} from "@/lib/planets/evolution";
import { mapAnalysisRow, pickAnalysisRow } from "@/lib/sessions/analysisMap";
import {
  comparisonDisplayText,
  parseComparisonFeedback,
} from "@/lib/sessions/comparison";
import { resolvePlanetSessionPrompt } from "@/lib/sessions/resolvePrompt";
import { countsTowardPlanetExperience } from "@/lib/sessions/sourcePolicy";
import type {
  SessionAnalysisRow,
  SessionWithAttempts,
} from "@/lib/sessions/types";
import { createClient } from "@/lib/supabase/server";
import type { ReflectionRow } from "@/lib/topics/types";

const RECENT_LIMIT = 6;
const GROWTH_LIMIT = 3;

const REFLECTION_SELECT =
  "id, user_id, topic_id, subtopic_id, prompt_text, recorded_at, audio_url, transcript, duration_seconds, confidence, meaningfulness, growth_signal, stood_out, voice_notes, theme_label, created_at, question_id, session_type, session_id, question_ids, prompt_texts, question_timestamps";

const SESSION_ATTEMPTS_SELECT = `
  session_attempts (
    id,
    session_id,
    attempt_number,
    storage_path,
    mime_type,
    file_size_bytes,
    duration_seconds,
    transcript,
    transcript_status,
    created_at
  )
`;

const SESSION_SELECT_CORE = `
  id,
  user_id,
  planet,
  prompt_id,
  prompt_text_snapshot,
  status,
  source,
  orbit_key,
  orbit_question_key,
  user_orbit_progress_id,
  orbit_version,
  user_reflection,
  feeling_reflection,
  sounded_like_you,
  authenticity_choice,
  analysis_status,
  created_at,
  completed_at,
  ${SESSION_ATTEMPTS_SELECT}
`;

const SESSION_SELECT = `
  ${SESSION_SELECT_CORE},
  session_analyses (
    id,
    session_id,
    status,
    strength_title,
    strength_description,
    observation_title,
    observation_description,
    content_title,
    content_description,
    delivery_title,
    delivery_description,
    analysis_schema_version,
    safety_flag,
    evidence,
    experiment_title,
    experiment_instruction,
    comparison_observation,
    created_at,
    completed_at
  )
`;

const SESSION_SELECT_WITHOUT_NEW_ANALYSIS = `
  ${SESSION_SELECT_CORE},
  session_analyses (
    id,
    session_id,
    status,
    strength_title,
    strength_description,
    observation_title,
    observation_description,
    evidence,
    experiment_title,
    experiment_instruction,
    comparison_observation,
    created_at,
    completed_at
  )
`;

export type VoicePlanetPageModel = {
  content: PlanetPageContent;
  /** Visual evolution stage for this planet (1–5). */
  evolutionLevel: PlanetEvolutionLevel;
  completedCount: number;
};

function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function truncate(text: string, max = 72): string {
  const t = text.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1).trim()}…`;
}

function sessionHref(session: JourneySession, planetId: VoicePlanetId): string {
  if (session.reviewHref) return session.reviewHref;
  // Legacy reflections land on Journey with this session focused.
  return `/journey?planet=${planetId}`;
}

function toRecentSession(
  session: JourneySession,
  planetId: VoicePlanetId,
): PlanetRecentSession {
  return {
    id: session.sessionId,
    dateLabel: shortDate(session.recordedAt),
    title: truncate(session.prompt),
    href: sessionHref(session, planetId),
  };
}

/**
 * Map in-progress practice sessions that already have audio so the planet
 * page can offer a path back into review.
 */
function mapInProgressPracticeSessions(
  rows: SessionWithAttempts[],
): JourneySession[] {
  const sessions: JourneySession[] = [];

  for (const row of rows) {
    if (row.status !== "in_progress") continue;
    const attempts = [...(row.session_attempts ?? [])].sort(
      (a, b) => a.attempt_number - b.attempt_number,
    );
    if (attempts.length === 0) continue;

    const analysisRow = pickAnalysisRow(
      row.session_analyses as
        | SessionAnalysisRow
        | SessionAnalysisRow[]
        | null
        | undefined,
    );
    const analysis = mapAnalysisRow(analysisRow);
    const recordedAt = attempts[0]?.created_at ?? row.created_at;

    sessions.push({
      sessionId: row.id,
      recordedAt,
      planet: row.planet,
      planetLabel: row.planet,
      prompt: row.prompt_text_snapshot,
      promptId: row.prompt_id,
      sessionType: row.source === "daily" ? "daily" : "main",
      clips: attempts.map((attempt) => ({
        id: attempt.id,
        promptText: row.prompt_text_snapshot,
        questionId: row.prompt_id,
        recordedAt: attempt.created_at,
        audioUrl: attempt.storage_path,
        transcript: attempt.transcript ?? null,
        transcriptStatus: attempt.transcript_status ?? null,
        durationSeconds: attempt.duration_seconds,
        attemptNumber: attempt.attempt_number,
      })),
      userReflection: row.user_reflection,
      feelingReflection: row.feeling_reflection ?? null,
      soundedLikeYou: row.sounded_like_you ?? null,
      authenticityChoice: row.authenticity_choice ?? null,
      analysisStatus: row.analysis_status,
      haloObservation: null,
      analysisStrength: analysis?.strength ?? null,
      analysisObservation: analysis?.observation ?? null,
      analysisContent: analysis?.content ?? analysis?.observation ?? null,
      analysisDelivery: analysis?.delivery ?? null,
      analysisSchemaVersion: analysis?.analysisSchemaVersion ?? null,
      analysisEvidence: analysis?.evidence ?? null,
      analysisExperiment: analysis?.experiment ?? null,
      analysisSections: analysis?.sections ?? null,
      analysisSpeakingInsights: analysis?.speakingInsights ?? null,
      analysisPriorAttempt: analysis?.priorAttempt ?? null,
      voiceNotes: [],
      themeLabel: null,
      changeObservation: analysis?.comparisonObservation ?? null,
      reviewHref: `/session/${row.planet}/${row.id}/review`,
      isMilestone: false,
    });
  }

  return sessions;
}

function growthFromSessions(sessions: JourneySession[]): string[] {
  const lines: string[] = [];
  const seen = new Set<string>();

  // Newest first — only real analysis / Halo notes, never invented copy.
  for (const session of [...sessions].sort(
    (a, b) =>
      new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime(),
  )) {
    const comparisonLine = comparisonDisplayText(
      parseComparisonFeedback(session.changeObservation),
    );
    const candidates = [
      session.analysisObservation?.description,
      session.analysisStrength?.description,
      comparisonLine,
      session.haloObservation,
    ];

    for (const raw of candidates) {
      const line = raw?.trim();
      if (!line) continue;
      const key = line.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      lines.push(line);
      if (lines.length >= GROWTH_LIMIT) return lines;
    }
  }

  return lines;
}

async function getPlanetPracticeSessions(
  userId: string,
  planetId: VoicePlanetId,
): Promise<SessionWithAttempts[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sessions")
    .select(SESSION_SELECT)
    .eq("user_id", userId)
    .eq("planet", planetId)
    .order("created_at", { ascending: false })
    .limit(40);

  if (!error) {
    return (data ?? []) as SessionWithAttempts[];
  }

  if (/content_title|delivery_title|analysis_schema_version|safety_flag/i.test(error.message)) {
    const fallback = await supabase
      .from("sessions")
      .select(SESSION_SELECT_WITHOUT_NEW_ANALYSIS)
      .eq("user_id", userId)
      .eq("planet", planetId)
      .order("created_at", { ascending: false })
      .limit(40);
    if (fallback.error) {
      console.error("[planet] sessions fetch failed:", fallback.error.message);
      return [];
    }
    return (fallback.data ?? []) as SessionWithAttempts[];
  }

  console.error("[planet] sessions fetch failed:", error.message);
  return [];
}

async function getPlanetReflections(
  userId: string,
  planetId: VoicePlanetId,
): Promise<ReflectionRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("reflections")
    .select(REFLECTION_SELECT)
    .eq("user_id", userId)
    .eq("topic_id", planetId)
    .order("recorded_at", { ascending: false })
    .limit(40);

  if (error) {
    console.error("[planet] reflections fetch failed:", error.message);
    return [];
  }

  return (data ?? []) as ReflectionRow[];
}

/**
 * Build live planet-page content from the user's real practice history.
 * Empty growth / recent lists stay empty until real data exists.
 */
export async function getVoicePlanetPageData(
  userId: string | null,
  planetId: VoicePlanetId,
): Promise<VoicePlanetPageModel> {
  const base = getPlanetPageContent(planetId);

  if (!userId) {
    return {
      content: base,
      evolutionLevel: 1,
      completedCount: 0,
    };
  }

  const [practiceRows, reflectionRows] = await Promise.all([
    getPlanetPracticeSessions(userId, planetId),
    getPlanetReflections(userId, planetId),
  ]);

  const completedPractice = practiceRows.filter((r) => r.status === "completed");
  // Visual growth / experience includes Orbit practice on this planet.
  // Prompt unlock still excludes Orbit (see resolvePlanetSessionPrompt).
  const experienceSessions = completedPractice.filter((r) =>
    countsTowardPlanetExperience(r.source),
  );
  const journeySessions = mergeJourneySessions(
    mapPracticeSessionsToJourneySessions(completedPractice),
    mapInProgressPracticeSessions(practiceRows),
    filterSessionsByPlanet(
      mapReflectionsToJourneySessions(reflectionRows),
      planetId,
    ),
  );

  const recentSessions = [...journeySessions]
    .sort(
      (a, b) =>
        new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime(),
    )
    .slice(0, RECENT_LIMIT)
    .map((session) => toRecentSession(session, planetId));

  const completedCount = experienceSessions.length;
  const growth = growthFromSessions(journeySessions);

  // Same prompt the session page will use when starting from this CTA.
  let tryThis = base.tryThis;
  let tryThisId: string | null = null;
  let sessionHref = base.sessionHref;
  try {
    const resolved = await resolvePlanetSessionPrompt(userId, planetId);
    tryThis = resolved.prompt.prompt;
    tryThisId = resolved.prompt.id;
    sessionHref = `${base.sessionHref}?prompt=${encodeURIComponent(resolved.prompt.id)}`;
  } catch (e) {
    console.error("[planet] next prompt resolve failed:", e);
  }

  return {
    content: {
      ...base,
      tryThis,
      tryThisId,
      sessionHref,
      growth,
      recentSessions,
    },
    evolutionLevel: evolutionLevelFromSessionCount(completedCount),
    completedCount,
  };
}

const BASE_UNIVERSE_LEVELS: Record<VoicePlanetId, PlanetEvolutionLevel> = {
  express: 1,
  stand: 1,
  connect: 1,
  explore: 1,
};

/**
 * Evolution levels for the universe map — same experience rules as planet pages
 * (completed planet / daily / orbit sessions), without the heavier page payload.
 */
export async function getUniversePlanetEvolutionLevels(
  userId: string | null,
): Promise<Record<VoicePlanetId, PlanetEvolutionLevel>> {
  if (!userId) {
    return { ...BASE_UNIVERSE_LEVELS };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sessions")
    .select("planet, source")
    .eq("user_id", userId)
    .eq("status", "completed");

  if (error) {
    console.error("[home] planet evolution fetch failed:", error.message);
    return { ...BASE_UNIVERSE_LEVELS };
  }

  const counts: Record<VoicePlanetId, number> = {
    express: 0,
    stand: 0,
    connect: 0,
    explore: 0,
  };

  for (const row of data ?? []) {
    const planet = row.planet as VoicePlanetId;
    if (!(planet in counts)) continue;
    if (!countsTowardPlanetExperience(row.source)) continue;
    counts[planet] += 1;
  }

  return {
    express: evolutionLevelFromSessionCount(counts.express),
    stand: evolutionLevelFromSessionCount(counts.stand),
    connect: evolutionLevelFromSessionCount(counts.connect),
    explore: evolutionLevelFromSessionCount(counts.explore),
  };
}
