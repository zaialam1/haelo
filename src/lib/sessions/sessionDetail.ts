import { mapAnalysisRow, pickAnalysisRow } from "@/lib/sessions/analysisMap";
import type {
  SessionAnalysis,
  SessionAnalysisRow,
  SessionAttemptRow,
  SessionRow,
  SessionWithAttempts,
} from "@/lib/sessions/types";

export const SESSION_DETAIL_SELECT = `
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
  comfort_before,
  comfort_after,
  analysis_status,
  created_at,
  completed_at,
  experiment_tried_at,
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
    acoustic_metrics,
    acoustic_algorithm_version,
    created_at
  ),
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
    journey_metrics,
    journey_metrics_version,
    journey_metrics_prompt_version,
    journey_metrics_model,
    journey_metrics_scored_at,
    created_at,
    completed_at
  )
`;

/** Fallback when migration 20260806_journey_metrics.sql is not applied. */
export const SESSION_DETAIL_SELECT_WITHOUT_JOURNEY_METRICS = `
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
  experiment_tried_at,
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
  ),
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

export function isMissingJourneyMetricsColumnError(
  message: string | null | undefined,
): boolean {
  return Boolean(
    message &&
      /journey_metrics|content_title|delivery_title|analysis_schema_version|safety_flag|comfort_|acoustic_/i.test(
        message,
      ),
  );
}
export type SessionDetail = SessionRow & {
  session_attempts: SessionAttemptRow[];
  analysis: SessionAnalysis | null;
};

export function normalizeSession(row: SessionWithAttempts): SessionDetail {
  const attempts = [...(row.session_attempts ?? [])].sort(
    (a, b) => a.attempt_number - b.attempt_number,
  );
  const analysisRow = pickAnalysisRow(
    row.session_analyses as
      | SessionAnalysisRow
      | SessionAnalysisRow[]
      | null
      | undefined,
  );

  return {
    ...row,
    feeling_reflection: row.feeling_reflection ?? null,
    sounded_like_you: row.sounded_like_you ?? null,
    authenticity_choice: row.authenticity_choice ?? null,
    session_attempts: attempts,
    analysis: mapAnalysisRow(analysisRow),
  };
}

export function getAttempt(
  detail: SessionDetail,
  attemptNumber: number,
): SessionAttemptRow | null {
  return (
    detail.session_attempts.find((a) => a.attempt_number === attemptNumber) ??
    null
  );
}
