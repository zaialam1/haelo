"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTransitionPush } from "@/components/transitions/useTransitionPush";
import { ResponseReview } from "@/components/session/ResponseReview";
import { SessionAnalysisPanel } from "@/components/session/SessionAnalysisPanel";
import { HaloProcessing } from "@/components/ui/HaloProcessing";
import { DEFAULT_MAX_RECORDING_SECONDS } from "@/config/recording";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { getVoicePlanetById } from "@/lib/home/voicePlanets";
import { getPlanetPageContent } from "@/lib/planets/content";
import type { Planet } from "@/lib/prompts";
import type { SessionDetail } from "@/lib/sessions/sessionDetail";
import { analyzeRecordingBlob } from "@/lib/audio/acousticAnalysis";
import {
  kickoffSessionProcessing,
  saveSessionAttempt,
} from "@/lib/sessions/saveSession";
import {
  planetSessionFlow,
  guestSessionFlow,
  orbitSessionFlowFromSession,
  type SessionFlowConfig,
} from "@/lib/sessions/sessionFlow";
import {
  markExperimentIntentAction,
  markExperimentTriedAction,
} from "@/lib/gamification/actions";
import { isSpeakingExperiment } from "@/lib/sessions/feedbackPayload";

type SessionRetryClientProps = {
  planet: Planet;
  sessionId: string;
  initialSession: SessionDetail;
  orbitKey?: string;
  flow?: SessionFlowConfig;
  /** True when user arrived via Try the Experiment CTA */
  experimentIntent?: boolean;
  guestMode?: boolean;
};

type Phase =
  | "ready"
  | "requesting"
  | "countdown"
  | "recording"
  | "review"
  | "uploading"
  | "error";

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function SessionRetryClient({
  planet,
  sessionId,
  initialSession,
  orbitKey,
  flow: flowProp,
  experimentIntent = false,
  guestMode = false,
}: SessionRetryClientProps) {
  const router = useRouter();
  const push = useTransitionPush();
  const content = getPlanetPageContent(planet);
  const accent = getVoicePlanetById(planet)?.color ?? "var(--violet)";
  const statusId = useId();
  const flow =
    flowProp ??
    (guestMode
      ? guestSessionFlow(planet)
      : orbitKey
        ? orbitSessionFlowFromSession({
            orbitKey,
            planet,
            orbitQuestionKey: initialSession.orbit_question_key,
            userOrbitProgressId: initialSession.user_orbit_progress_id,
            orbitVersion: initialSession.orbit_version,
          })
        : planetSessionFlow(planet));

  const experiment = initialSession.analysis?.experiment;
  const speakingExperiment = isSpeakingExperiment(experiment);
  const isExperiment = experimentIntent && speakingExperiment;
  const existingSecond = initialSession.session_attempts.find(
    (a) => a.attempt_number === 2,
  );

  useEffect(() => {
    if (guestMode) return;
    if (isExperiment) {
      void markExperimentIntentAction(sessionId);
    }
  }, [isExperiment, sessionId, guestMode]);

  const recorder = useAudioRecorder({
    maxSeconds: DEFAULT_MAX_RECORDING_SECONDS,
    countdownSeconds: 3,
  });

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const savingLockRef = useRef(false);

  // If attempt 2 already exists (refresh), go to compare.
  useEffect(() => {
    if (existingSecond) {
      router.replace(flow.compareHref(sessionId));
    }
  }, [existingSecond, flow, router, sessionId]);

  let phase: Phase = "ready";
  if (saving) phase = "uploading";
  else if (recorder.status === "recorded") phase = "review";
  else if (recorder.status === "recording") phase = "recording";
  else if (recorder.status === "countdown") phase = "countdown";
  else if (recorder.status === "requesting_permission") phase = "requesting";
  else if (recorder.status === "error") phase = "error";

  async function handleSave() {
    if (savingLockRef.current || saving || !recorder.blob) return;
    savingLockRef.current = true;
    setSaving(true);
    setSaveError(null);

    try {
      const acousticMetrics = await analyzeRecordingBlob(recorder.blob).catch(
        () => null,
      );
      await saveSessionAttempt({
        planet,
        promptId: initialSession.prompt_id,
        promptTextSnapshot: initialSession.prompt_text_snapshot,
        blob: recorder.blob,
        durationSeconds: recorder.elapsedSeconds,
        mimeType: recorder.mimeType || recorder.blob.type || "audio/webm",
        source: initialSession.source,
        sessionId,
        attemptNumber: 2,
        transcript: recorder.transcript,
        acousticMetrics,
      });
      if (isExperiment && !guestMode) {
        await markExperimentTriedAction(sessionId);
      }
      kickoffSessionProcessing(sessionId);
      push(flow.compareHref(sessionId));
    } catch (e) {
      setSaveError(
        e instanceof Error ? e.message : "Couldn’t save this recording. Try again.",
      );
      setSaving(false);
      savingLockRef.current = false;
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header>
        <p
          className="text-[0.6875rem] font-semibold tracking-[0.14em] uppercase"
          style={{ color: accent }}
        >
          {content.label}
        </p>
        <h1
          className="mt-2 font-[family-name:var(--font-fraunces)] text-3xl leading-tight"
          style={{
            fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550',
          }}
        >
          {isExperiment ? "Try the experiment" : "Try again"}
        </h1>
      </header>

      {initialSession.analysis?.status === "ready" ? (
        <section className="mt-10">
          <p
            className="text-[0.6875rem] font-semibold tracking-[0.1em] uppercase"
            style={{ color: "var(--foreground-muted)" }}
          >
            First response feedback
          </p>
          <div className="mt-4">
            <SessionAnalysisPanel
              analysis={initialSession.analysis}
              analysisStatus={initialSession.analysis_status}
              accentColor={accent}
            />
          </div>
        </section>
      ) : null}

      <section className="mt-10">
        <p
          className="text-[0.6875rem] font-semibold tracking-[0.1em] uppercase"
          style={{ color: "var(--foreground-muted)" }}
        >
          {isExperiment
            ? "The experiment"
            : speakingExperiment
              ? "Something to try"
              : experiment
                ? "Something you could try"
                : "This time"}
        </p>
        {experiment ? (
          <>
            <p
              className="mt-3 font-[family-name:var(--font-fraunces)] text-xl leading-snug"
              style={{
                fontVariationSettings:
                  '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 500',
              }}
            >
              {isExperiment ? experiment.instruction : experiment.title}
            </p>
            {!isExperiment ? (
              <p
                className="mt-2 max-w-xl text-[0.9375rem] leading-relaxed"
                style={{ color: "var(--foreground-muted)" }}
              >
                {experiment.instruction}
              </p>
            ) : null}
          </>
        ) : (
          <p
            className="mt-3 max-w-xl text-[0.9375rem] leading-relaxed"
            style={{ color: "var(--foreground-muted)" }}
          >
            Answer the same question again. Pick one thing to do differently.
          </p>
        )}
      </section>

      <section className="mt-10">
        <p
          className="text-[0.6875rem] font-semibold tracking-[0.1em] uppercase"
          style={{ color: "var(--foreground-muted)" }}
        >
          Same question
        </p>
        <p
          className="mt-3 max-w-2xl font-[family-name:var(--font-fraunces)] text-xl leading-snug"
          style={{
            fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 500',
          }}
        >
          &ldquo;{initialSession.prompt_text_snapshot}&rdquo;
        </p>
      </section>

      <div id={statusId} className="mt-8" aria-live="polite">
        {phase === "requesting" && (
          <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
            Requesting microphone access…
          </p>
        )}
        {phase === "countdown" && recorder.countdownValue != null && (
          <p
            className="font-[family-name:var(--font-fraunces)] text-5xl tabular-nums"
            style={{ color: accent }}
          >
            {recorder.countdownValue}
          </p>
        )}
        {phase === "recording" && (
          <div>
            <p className="text-sm font-semibold" style={{ color: accent }}>
              Recording
            </p>
            <p className="mt-1 font-mono text-base tabular-nums">
              {formatTime(recorder.elapsedSeconds)}
            </p>
          </div>
        )}
        {phase === "uploading" && (
          <HaloProcessing message="Saving your recording…" />
        )}
      </div>

      {phase === "review" && recorder.objectUrl ? (
        <div className="mt-8 max-w-lg">
          <ResponseReview
            src={recorder.objectUrl}
            durationSeconds={recorder.elapsedSeconds}
            transcript={recorder.transcript || null}
            transcriptStatus={
              recorder.transcript.trim() ? "ready" : "pending"
            }
            accentColor={accent}
            label="Second response"
            mimeType={recorder.mimeType}
          />
        </div>
      ) : null}

      {(saveError ||
        (recorder.error && phase === "error" ? recorder.error.message : null)) && (
        <p
          className="mt-6 text-sm"
          style={{ color: "var(--rose-deep, #D478A0)" }}
          role="alert"
        >
          {saveError || recorder.error?.message}
        </p>
      )}

      <div className="mt-10 flex flex-wrap gap-3 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {(phase === "ready" || phase === "error") && (
          <button
            type="button"
            onClick={() => void recorder.startRecording()}
            aria-describedby={statusId}
            className="inline-flex min-h-12 items-center rounded-full bg-[var(--violet)] px-6 py-3.5 text-sm font-semibold text-[var(--on-violet)]"
          >
            Start recording
          </button>
        )}
        {(phase === "countdown" || phase === "recording") && (
          <button
            type="button"
            onClick={() => recorder.stopRecording()}
            className="inline-flex min-h-12 items-center rounded-full px-6 py-3.5 text-sm font-semibold"
            style={{ background: "var(--gold)", color: "var(--on-warm)" }}
          >
            Stop recording
          </button>
        )}
        {phase === "review" && (
          <>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="inline-flex min-h-12 items-center rounded-full bg-[var(--violet)] px-6 py-3.5 text-sm font-semibold text-[var(--on-violet)] disabled:opacity-50"
            >
              Save and compare
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setSaveError(null);
                recorder.retake();
              }}
              className="inline-flex min-h-12 items-center rounded-full px-5 py-3.5 text-sm font-semibold"
              style={{
                background: "color-mix(in srgb, var(--violet) 10%, transparent)",
              }}
            >
              Retake
            </button>
          </>
        )}
      </div>
    </div>
  );
}
