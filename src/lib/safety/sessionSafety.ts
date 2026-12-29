/**
 * Which sessions must stay out of My Voice and any trend built across sessions.
 *
 * Read-only. Recordings, transcripts, and the support response stay as saved.
 */

import {
  assessTranscriptDistress,
  isSupportResponseTitle,
} from "@/lib/safety/distress";
import { parseStoredFeedbackPayload } from "@/lib/sessions/feedbackPayload";

type SafetyAnalysis = {
  safety_flag?: string | null;
  evidence?: unknown;
};

export type SafetyCheckedSession = {
  session_attempts?: Array<{ transcript?: string | null }> | null;
  session_analyses?: SafetyAnalysis | SafetyAnalysis[] | null;
};

/** A retake replaces the analysis row, but keeps the first response here. */
function priorAttemptWasFlagged(analysis: SafetyAnalysis): boolean {
  const prior = parseStoredFeedbackPayload(analysis.evidence)?.priorAttempt;
  return Boolean(
    prior?.sections.some((section) => isSupportResponseTitle(section.title)),
  );
}

export function sessionHasSafetyConcern(session: SafetyCheckedSession): boolean {
  const raw = session.session_analyses;
  const analyses = !raw ? [] : Array.isArray(raw) ? raw : [raw];
  if (
    analyses.some(
      (analysis) => analysis.safety_flag || priorAttemptWasFlagged(analysis),
    )
  ) {
    return true;
  }
  return (session.session_attempts ?? []).some(
    (attempt) => assessTranscriptDistress(attempt.transcript).flagged,
  );
}
