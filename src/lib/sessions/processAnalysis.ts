import { SESSION_AUDIO_BUCKET } from "@/config/recording";
import {
  JOURNEY_METRICS_PROMPT_VERSION,
  JOURNEY_METRICS_VERSION,
  type JourneyMetricResult,
} from "@/lib/journey/metrics";
import { toClientSafeErrorMessage } from "@/lib/openai";
import { getOrbitByKey } from "@/lib/orbits/catalog";
import { validateAcousticMetrics } from "@/lib/audio/validateAcousticMetrics";
import { analyzeStoredRecording } from "@/lib/audio/analyzeStoredRecording";
import { pacingEvidenceIsSufficient } from "@/lib/sessions/speakingInsightsAcoustics";
import {
  assessTranscriptDistress,
  DISTRESS_SUPPORT_COPY,
} from "@/lib/safety/distress";
import {
  buildSessionAnalysisInput,
  unavailableAcousticMetrics,
} from "@/lib/sessions/analysisInput";
import {
  generateSessionAnalysis,
  getAnalysisProviderStatus,
} from "@/lib/sessions/analysisProvider";
import { generateSpeakingInsights } from "@/lib/sessions/speakingInsightsGenerate";
import type { SpeakingInsights } from "@/lib/sessions/types";
import { transcriptLooksLikeSpeech } from "@/lib/sessions/formatTranscript";
import { mapAnalysisRow, pickAnalysisRow } from "@/lib/sessions/analysisMap";
import {
  serializeStoredFeedbackPayload,
  type StoredFeedbackPayload,
} from "@/lib/sessions/feedbackPayload";
import type { FeedbackAttempt } from "@/lib/sessions/types";
import type { SessionAnalysisRow } from "@/lib/sessions/types";
import {
  getTranscriptionProviderStatus,
  transcribeAudio,
} from "@/lib/sessions/transcription";
import { recordingPathBelongsToUser } from "@/lib/privacy/recordingAccess";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type {
  AnalysisEvidence,
  SessionAttemptRow,
  SessionRow,
} from "@/lib/sessions/types";

type ProcessResult = {
  transcriptStatus: string;
  analysisStatus: string;
  message: string;
};

const SUPPORT_NOTE =
  "This is not speaking feedback. If you might be in danger, contact a trusted adult or local emergency services now.";
const SUPPORT_RESOURCES = DISTRESS_SUPPORT_COPY.resources
  .map((item) => `${item.label}. ${item.detail}.`)
  .join(" ");
const SUPPORT_EXPERIMENT = {
  title: "Talk to someone who can help",
  instruction:
    "Reach out to a trusted adult, counselor, or local emergency services. Halo cannot monitor or respond to emergencies.",
  kind: "real_life" as const,
};

/** Saved in place of speaking feedback when a recording is flagged. */
const SUPPORT_RESPONSE = {
  strength: {
    title: DISTRESS_SUPPORT_COPY.title,
    description: DISTRESS_SUPPORT_COPY.body,
  },
  observation: { title: "Getting help", description: SUPPORT_NOTE },
  content: { title: "Getting help", description: SUPPORT_NOTE },
  delivery: { title: "Support resources", description: SUPPORT_RESOURCES },
  evidence: [],
  experiment: SUPPORT_EXPERIMENT,
  analysisSchemaVersion: "2",
  journeyMetrics: [],
};

/** The same response, kept as the first attempt once a retake has feedback. */
const SUPPORT_ATTEMPT: FeedbackAttempt = {
  sections: [
    { title: DISTRESS_SUPPORT_COPY.title, body: DISTRESS_SUPPORT_COPY.body },
    { title: "Getting help", body: SUPPORT_NOTE },
    { title: "Support resources", body: SUPPORT_RESOURCES },
  ],
  speakingInsights: null,
  experiment: SUPPORT_EXPERIMENT,
  evidence: [],
};

async function markAttemptTranscript(
  attemptId: string,
  status: "pending" | "ready" | "failed" | "unavailable",
  transcript: string | null,
) {
  const admin = createAdminClient();
  await admin
    .from("session_attempts")
    .update({
      transcript_status: status,
      transcript,
    })
    .eq("id", attemptId);
}

async function upsertAnalysisPending(sessionId: string) {
  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("session_analyses")
    .select("id")
    .eq("session_id", sessionId)
    .maybeSingle();

  if (existing) {
    await admin
      .from("session_analyses")
      .update({ status: "pending", completed_at: null })
      .eq("session_id", sessionId);
  } else {
    await admin.from("session_analyses").insert({
      session_id: sessionId,
      status: "pending",
    });
  }

  await admin
    .from("sessions")
    .update({ analysis_status: "pending" })
    .eq("id", sessionId);
}

async function markAnalysisFailed(sessionId: string) {
  const admin = createAdminClient();
  const now = new Date().toISOString();

  await admin
    .from("sessions")
    .update({ analysis_status: "failed" })
    .eq("id", sessionId);

  const { data: existing } = await admin
    .from("session_analyses")
    .select("id")
    .eq("session_id", sessionId)
    .maybeSingle();

  if (existing) {
    await admin
      .from("session_analyses")
      .update({ status: "failed", completed_at: now })
      .eq("session_id", sessionId);
  } else {
    await admin.from("session_analyses").insert({
      session_id: sessionId,
      status: "failed",
      completed_at: now,
    });
  }
}

async function saveReadyAnalysis(
  sessionId: string,
  payload: {
    strength: { title: string; description: string };
    observation: { title: string; description: string };
    content?: { title: string; description: string };
    delivery?: { title: string; description: string };
    evidence: AnalysisEvidence[] | StoredFeedbackPayload;
    experiment?: {
      title: string;
      instruction: string;
      kind?: "speaking" | "real_life";
    } | null;
    sections?: { title: string; body: string }[];
    speakingInsights?: SpeakingInsights | null;
    priorAttempt?: FeedbackAttempt | null;
    comparisonObservation?: string;
    comparison?: {
      whatChanged: string;
      whatWorked: string;
      keepPracticing: string;
    };
    analysisSchemaVersion?: string;
    safetyFlag?: string | null;
    journeyMetrics: JourneyMetricResult[];
    model?: string | null;
  },
) {
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const coachingRow = {
    status: "ready" as const,
    strength_title: payload.strength.title,
    strength_description: payload.strength.description,
    observation_title: payload.observation.title,
    observation_description: payload.observation.description,
    content_title: payload.content?.title ?? payload.observation.title,
    content_description:
      payload.content?.description ?? payload.observation.description,
    delivery_title: payload.delivery?.title ?? null,
    delivery_description: payload.delivery?.description ?? null,
    analysis_schema_version: payload.analysisSchemaVersion ?? "2",
    // Left out when there is no flag, so a clean save can never clear one.
    ...(payload.safetyFlag ? { safety_flag: payload.safetyFlag } : {}),
    evidence: Array.isArray(payload.evidence)
      ? serializeStoredFeedbackPayload({
          quotes: payload.evidence,
          sections:
            payload.sections ??
            [
              {
                title: payload.strength.title,
                body: payload.strength.description,
              },
              {
                title: payload.observation.title,
                body: payload.observation.description,
              },
            ],
          speakingInsights: payload.speakingInsights ?? null,
          experiment: payload.experiment ?? null,
          priorAttempt: payload.priorAttempt ?? null,
        })
      : payload.evidence,
    experiment_title: payload.experiment?.title ?? null,
    experiment_instruction: payload.experiment?.instruction ?? null,
    comparison_observation: payload.comparisonObservation ?? null,
    completed_at: now,
  };
  const journeyFields = {
    journey_metrics: payload.journeyMetrics,
    journey_metrics_version: JOURNEY_METRICS_VERSION,
    journey_metrics_prompt_version: JOURNEY_METRICS_PROMPT_VERSION,
    journey_metrics_model: payload.model?.trim() || null,
    journey_metrics_scored_at: now,
  };

  const { data: existing, error: existingError } = await admin
    .from("session_analyses")
    .select("id")
    .eq("session_id", sessionId)
    .maybeSingle();

  if (existingError) {
    throw new Error(
      `Could not load analysis row: ${existingError.message}`,
    );
  }

  async function upsert(row: Record<string, unknown>) {
    if (existing) {
      return admin
        .from("session_analyses")
        .update(row)
        .eq("session_id", sessionId);
    }
    return admin.from("session_analyses").insert({
      session_id: sessionId,
      ...row,
    });
  }

  // Prefer writing Journey metrics. If the migration is not applied yet,
  // fall back to coaching-only so analysis UI does not get stuck.
  let { error } = await upsert({ ...coachingRow, ...journeyFields });
  if (error && /journey_metrics|content_title|delivery_title|analysis_schema_version|safety_flag/i.test(error.message)) {
    console.warn(
      `[sessions/process] ${sessionId}: newer analysis columns missing — saving legacy coaching fields. Apply pending migrations.`,
    );
    const legacyRow = {
      status: coachingRow.status,
      strength_title: coachingRow.strength_title,
      strength_description: coachingRow.strength_description,
      observation_title: coachingRow.observation_title,
      observation_description: coachingRow.observation_description,
      evidence: coachingRow.evidence,
      experiment_title: coachingRow.experiment_title,
      experiment_instruction: coachingRow.experiment_instruction,
      comparison_observation: coachingRow.comparison_observation,
      completed_at: coachingRow.completed_at,
    };
    ({ error } = await upsert({ ...legacyRow, ...journeyFields }));
    if (error && /journey_metrics/i.test(error.message)) {
      ({ error } = await upsert(legacyRow));
    }
  }

  if (error) {
    throw new Error(`Could not save analysis: ${error.message}`);
  }

  const { error: sessionError } = await admin
    .from("sessions")
    .update({ analysis_status: "ready" })
    .eq("id", sessionId);

  if (sessionError) {
    throw new Error(
      `Analysis saved but session status update failed: ${sessionError.message}`,
    );
  }
}

async function resolveAttemptAcoustics(
  attempt: SessionAttemptRow,
  userId: string,
): Promise<ReturnType<typeof validateAcousticMetrics>> {
  const stored = attempt.acoustic_metrics
    ? validateAcousticMetrics(attempt.acoustic_metrics)
    : unavailableAcousticMetrics(
        "No acoustic metrics were stored for this recording.",
      );
  if (pacingEvidenceIsSufficient(stored)) return stored;

  try {
    if (!recordingPathBelongsToUser(attempt.storage_path, userId)) {
      return stored;
    }
    // Recover measurements with the signed-in user's storage access.
    // Administrator playback is not part of this path.
    const supabase = await createClient();
    const { data, error } = await supabase.storage
      .from(SESSION_AUDIO_BUCKET)
      .download(attempt.storage_path);
    if (error || !data) return stored;
    const recovered = validateAcousticMetrics(
      await analyzeStoredRecording({
        bytes: await data.arrayBuffer(),
        mimeType: attempt.mime_type,
      }),
    );
    if (!pacingEvidenceIsSufficient(recovered)) return stored.available ? stored : recovered;

    const admin = createAdminClient();
    await admin
      .from("session_attempts")
      .update({
        acoustic_metrics: recovered,
        acoustic_algorithm_version: recovered.algorithmVersion ?? "1",
      })
      .eq("id", attempt.id);
    return recovered;
  } catch (error) {
    console.error(
      "[sessions/process] acoustic recovery failed:",
      error instanceof Error ? error.message : error,
    );
    return stored;
  }
}

async function signedUrlForPath(
  storagePath: string,
  userId: string,
): Promise<string | null> {
  if (!recordingPathBelongsToUser(storagePath, userId)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from(SESSION_AUDIO_BUCKET)
    .createSignedUrl(storagePath, 3600);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

async function ensureAttemptTranscript(
  attempt: SessionAttemptRow,
  userId: string,
): Promise<string | null> {
  const existing = attempt.transcript?.trim() || null;
  const existingIsSpeech = transcriptLooksLikeSpeech(existing);
  const whisperReady =
    attempt.transcript_status === "ready" &&
    existingIsSpeech &&
    /[.!?]/.test(existing ?? "");

  if (whisperReady) {
    return existing;
  }

  // Live browser transcripts are useful fallbacks, but they are not final
  // until a punctuation-aware transcription pass succeeds.

  const transcriptionStatus = getTranscriptionProviderStatus();
  if (!transcriptionStatus.available) {
    if (existing) {
      await markAttemptTranscript(attempt.id, "ready", existing);
      return existing;
    }
    await markAttemptTranscript(attempt.id, "unavailable", null);
    return null;
  }

  try {
    const signedUrl = await signedUrlForPath(attempt.storage_path, userId);
    const result = await transcribeAudio({
      storagePath: attempt.storage_path,
      mimeType: attempt.mime_type,
      signedUrl: signedUrl ?? undefined,
      userId,
    });
    if (
      existingIsSpeech &&
      !transcriptLooksLikeSpeech(result.text)
    ) {
      await markAttemptTranscript(attempt.id, "ready", existing);
      return existing;
    }
    await markAttemptTranscript(attempt.id, "ready", result.text);
    return result.text;
  } catch (e) {
    console.error(
      "[sessions/process] transcription failed:",
      e instanceof Error ? e.message : e,
    );
    if (existing) {
      await markAttemptTranscript(attempt.id, "ready", existing);
      return existing;
    }
    await markAttemptTranscript(attempt.id, "failed", null);
    return null;
  }
}

/**
 * Process transcript + analysis for a session.
 * Honest about missing providers: marks unavailable/failed, never fabricates content.
 */
export async function processSessionAnalysis(
  sessionId: string,
  userId: string,
): Promise<ProcessResult> {
  const supabase = await createClient();
  const { data: eligibilityData } = await supabase.rpc("get_own_eligibility");
  const eligibility = eligibilityData as { practice_eligible?: boolean } | null;
  if (!eligibility?.practice_eligible) {
    return {
      transcriptStatus: "unavailable",
      analysisStatus: "failed",
      message: "Finish the age check before practicing.",
    };
  }

  const sessionSelectWithAcoustics = `
      id,
      user_id,
      planet,
      prompt_id,
      prompt_text_snapshot,
      source,
      orbit_key,
      orbit_question_key,
      analysis_status,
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
      )
    `;
  const sessionSelectLegacy = `
      id,
      user_id,
      planet,
      prompt_id,
      prompt_text_snapshot,
      source,
      orbit_key,
      orbit_question_key,
      analysis_status,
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

  let { data: session, error: sessionError } = await supabase
    .from("sessions")
    .select(sessionSelectWithAcoustics)
    .eq("id", sessionId)
    .eq("user_id", userId)
    .maybeSingle();

  if (sessionError && /acoustic_/i.test(sessionError.message)) {
    ({ data: session, error: sessionError } = await supabase
      .from("sessions")
      .select(sessionSelectLegacy)
      .eq("id", sessionId)
      .eq("user_id", userId)
      .maybeSingle());
  }

  if (sessionError || !session) {
    throw new Error("Session not found.");
  }

  const sessionRow = session as SessionRow & {
    session_attempts: SessionAttemptRow[];
  };

  const attempts = [...(sessionRow.session_attempts ?? [])].sort(
    (a, b) => a.attempt_number - b.attempt_number,
  );
  const primary = attempts[0];
  if (!primary) {
    throw new Error("Session has no recordings to analyze.");
  }

  const { data: priorAnalysisRow } = await supabase
    .from("session_analyses")
    .select("*")
    .eq("session_id", sessionId)
    .maybeSingle();
  const priorAnalysis = mapAnalysisRow(
    pickAnalysisRow(priorAnalysisRow as SessionAnalysisRow | null),
  );

  await upsertAnalysisPending(sessionId);

  const firstTranscript = await ensureAttemptTranscript(primary, userId);
  const second = attempts.find((a) => a.attempt_number === 2) ?? null;
  const secondTranscript = second
    ? await ensureAttemptTranscript(second, userId)
    : null;

  const analysisStatus = getAnalysisProviderStatus();
  if (!analysisStatus.available) {
    await markAnalysisFailed(sessionId);
    return {
      transcriptStatus: firstTranscript ? "ready" : "unavailable",
      analysisStatus: "failed",
      message: analysisStatus.reason,
    };
  }

  try {
    const secondIsSpeech = transcriptLooksLikeSpeech(secondTranscript);
    const firstIsSpeech = transcriptLooksLikeSpeech(firstTranscript);
    const useSecond = Boolean(second) && (secondIsSpeech || !firstIsSpeech);
    const activeAttempt = useSecond && second ? second : primary;
    const activeTranscript = useSecond ? secondTranscript : firstTranscript;

    let orbitContext: {
      orbitTitle: string;
      orbitSituation: string;
      orbitQuestionKey?: string;
    } | null = null;

    if (sessionRow.source === "orbit" && sessionRow.orbit_key) {
      const orbit = getOrbitByKey(sessionRow.orbit_key);
      if (orbit) {
        orbitContext = {
          orbitTitle: orbit.title,
          orbitSituation: orbit.situation,
          orbitQuestionKey: sessionRow.orbit_question_key ?? undefined,
        };
      }
    }

    // A flag belongs to the session. A later clean retake does not clear it.
    const firstDistress = useSecond
      ? assessTranscriptDistress(firstTranscript)
      : null;
    const originalFlag =
      (priorAnalysisRow as SessionAnalysisRow | null)?.safety_flag ??
      (firstDistress?.flagged ? firstDistress.category : null);

    const distress = assessTranscriptDistress(activeTranscript);
    // Re-running the same flagged recording keeps its support response.
    if (distress.flagged || (originalFlag && !useSecond)) {
      await saveReadyAnalysis(sessionId, {
        ...SUPPORT_RESPONSE,
        safetyFlag:
          originalFlag ?? (distress.flagged ? distress.category : "moderation"),
      });
      return {
        transcriptStatus: firstTranscript ? "ready" : "unavailable",
        analysisStatus: "ready",
        message: "Support response saved.",
      };
    }

    if (!transcriptLooksLikeSpeech(activeTranscript)) {
      await markAnalysisFailed(sessionId);
      return {
        transcriptStatus: firstTranscript ? "ready" : "unavailable",
        analysisStatus: "failed",
        message:
          "Feedback isn’t available for this recording yet. Your recording is saved.",
      };
    }

    // Never compare a retake with a flagged answer as if both were practice.
    const comparesToFirst = useSecond && !originalFlag;

    const acousticMetrics = await resolveAttemptAcoustics(activeAttempt, userId);
    const priorAcousticMetrics = comparesToFirst
      ? await resolveAttemptAcoustics(primary, userId)
      : null;

    const analysisInput = buildSessionAnalysisInput({
      sessionId,
      planet: sessionRow.planet,
      promptText: sessionRow.prompt_text_snapshot,
      transcript: activeTranscript,
      sourceType: sessionRow.source ?? "planet",
      attemptNumber: useSecond ? 2 : 1,
      priorTranscript: comparesToFirst ? firstTranscript : undefined,
      priorFeedback: comparesToFirst
        ? {
            strength: priorAnalysis?.strength ?? null,
            content: priorAnalysis?.content ?? priorAnalysis?.observation ?? null,
            delivery: priorAnalysis?.delivery ?? null,
            experiment: priorAnalysis?.experiment ?? null,
            sections: priorAnalysis?.sections ?? null,
          }
        : null,
      durationSeconds: activeAttempt.duration_seconds,
      promptId: sessionRow.prompt_id,
      orbit: orbitContext,
      acousticMetrics,
      priorAcousticMetrics,
    });

    const speakingInsightsPromise = generateSpeakingInsights(
      analysisInput,
      userId,
    ).catch((error) => {
      console.error("[analysis] speaking insights failed:", error);
      return null;
    });

    let result;
    try {
      result = await generateSessionAnalysis(analysisInput, userId);
    } catch (error) {
      if (error instanceof Error && error.message === "SAFETY_MODERATION_FLAGGED") {
        await saveReadyAnalysis(sessionId, {
          ...SUPPORT_RESPONSE,
          safetyFlag: originalFlag ?? "moderation",
        });
        return {
          transcriptStatus: firstTranscript ? "ready" : "unavailable",
          analysisStatus: "ready",
          message: "Support response saved.",
        };
      }
      throw error;
    }

    const speakingInsights = await speakingInsightsPromise;
    if (speakingInsights) {
      result = {
        ...result,
        speakingInsights,
        delivery: {
          title: "Speaking insights",
          description: speakingInsights.body,
        },
      };
    }

    const priorAttempt = originalFlag
      ? SUPPORT_ATTEMPT
      : useSecond && priorAnalysis?.status === "ready"
        ? {
            sections:
              priorAnalysis.sections ??
              [
                priorAnalysis.strength
                  ? {
                      title: priorAnalysis.strength.title,
                      body: priorAnalysis.strength.description,
                    }
                  : null,
                priorAnalysis.content
                  ? {
                      title: priorAnalysis.content.title,
                      body: priorAnalysis.content.description,
                    }
                  : null,
              ].filter(
                (section): section is { title: string; body: string } =>
                  Boolean(section),
              ),
            speakingInsights: priorAnalysis.speakingInsights ?? null,
            experiment: priorAnalysis.experiment ?? null,
            evidence: priorAnalysis.evidence ?? [],
          }
        : null;

    await saveReadyAnalysis(sessionId, {
      ...result,
      priorAttempt,
      safetyFlag: originalFlag ?? result.safetyFlag,
    });
    return {
      transcriptStatus: firstTranscript ? "ready" : "unavailable",
      analysisStatus: "ready",
      message: "Analysis complete.",
    };
  } catch (e) {
    if (
      priorAnalysis?.status === "ready" &&
      second &&
      priorAnalysis.strength &&
      priorAnalysis.observation &&
      priorAnalysis.observation
    ) {
      await saveReadyAnalysis(sessionId, {
        strength: priorAnalysis.strength,
        observation: priorAnalysis.observation,
        content: priorAnalysis.content,
        delivery: priorAnalysis.delivery,
        evidence: priorAnalysis.evidence ?? [],
        experiment: priorAnalysis.experiment ?? null,
        sections: priorAnalysis.sections,
        speakingInsights: priorAnalysis.speakingInsights ?? null,
        priorAttempt: priorAnalysis.priorAttempt ?? null,
        comparisonObservation: priorAnalysis.comparisonObservation,
        analysisSchemaVersion: priorAnalysis.analysisSchemaVersion ?? "2",
        safetyFlag: priorAnalysis.safetyFlag,
        journeyMetrics: priorAnalysis.journeyMetrics ?? [],
        model: priorAnalysis.journeyMetricsModel,
      });
      return {
        transcriptStatus: firstTranscript ? "ready" : "unavailable",
        analysisStatus: "ready",
        message: toClientSafeErrorMessage(
          e,
          "The comparison could not be completed. Your recordings are saved.",
        ),
      };
    }
    await markAnalysisFailed(sessionId);
    return {
      transcriptStatus: firstTranscript ? "ready" : "unavailable",
      analysisStatus: "failed",
      message: toClientSafeErrorMessage(
        e,
        "Analysis could not be completed.",
      ),
    };
  }
}
