"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useTransitionPush } from "@/components/transitions/useTransitionPush";
import { RecordingDisclosure } from "@/components/recording/RecordingDisclosure";
import { RecordingWaveform } from "@/components/recording/RecordingWaveform";
import { acceptRecordingDisclosureAction } from "@/lib/eligibility/actions";
import { createClient } from "@/lib/supabase/client";
import { ResponseReview } from "@/components/session/ResponseReview";
import { HaloProcessing } from "@/components/ui/HaloProcessing";
import { IntroMoment } from "@/components/onboarding/IntroMoment";
import { ThemeIconToggle } from "@/components/theme/ThemeIconToggle";
import { TransitionLink } from "@/components/transitions/TransitionLink";
import { useOptionalPageTransition } from "@/components/transitions/PageTransitionProvider";
import { DEFAULT_MAX_RECORDING_SECONDS } from "@/config/recording";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { getPlanetPageContent } from "@/lib/planets/content";
import { getVoicePlanetById, planetInk } from "@/lib/home/voicePlanets";
import type { Planet } from "@/lib/prompts";
import { analyzeRecordingBlob } from "@/lib/audio/acousticAnalysis";
import {
  kickoffSessionProcessing,
  saveSessionAttempt,
} from "@/lib/sessions/saveSession";
import {
  planetSessionFlow,
  type SessionFlowConfig,
} from "@/lib/sessions/sessionFlow";

export type SessionPromptPayload = {
  id: string;
  text: string;
};

type SessionUiPhase =
  | "ready"
  | "requesting"
  | "countdown"
  | "recording"
  | "review"
  | "uploading"
  | "error";

type RecordingSessionProps = {
  planet: Planet;
  prompt: SessionPromptPayload;
  /** Why this reflection matters (scenario questions). */
  explanation?: string | null;
  /** Optional eyebrow instead of the session planet label. */
  eyebrowLabel?: string;
  /** Visual planet for accent/atmosphere. Saving still uses `planet`. */
  displayPlanet?: Planet;
  /** Shared planet/orbit navigation + route metadata. Defaults to planet flow. */
  flow?: SessionFlowConfig;
  /** Optional progress / constellation chrome above the prompt. */
  headerSlot?: ReactNode;
  /** First-ever recording: show one low-pressure guidance line. */
  firstSession?: boolean;
  /** One-time intro banner for new users on their first recording screen. */
  showIntro?: boolean;
  /** Anonymous guest try — skip account onboarding hooks; fire guest analytics. */
  guestMode?: boolean;
  /** Optional skip for planet/daily practice. Skip is never penalized. */
  onSkip?: () => void;
};

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

const CONTEXTUAL_REMINDERS = [
  "You don't need to have the perfect words.",
  "You can take a second before answering.",
  "You can disagree without being unkind.",
  "You can be quiet and still be confident.",
  "You don't have to answer every question.",
  "Try saying the simplest version of what you mean.",
] as const;

/** Occasional, not every session. Skip is never penalized. */
function contextualReminder(promptId: string): string | null {
  let hash = 0;
  for (let i = 0; i < promptId.length; i++) {
    hash = (hash * 31 + promptId.charCodeAt(i)) >>> 0;
  }
  if (hash % 4 !== 0) return null;
  return CONTEXTUAL_REMINDERS[hash % CONTEXTUAL_REMINDERS.length] ?? null;
}

export function RecordingSession({
  planet,
  prompt,
  explanation,
  eyebrowLabel,
  displayPlanet,
  flow: flowProp,
  headerSlot,
  firstSession = false,
  showIntro = false,
  guestMode = false,
  onSkip,
}: RecordingSessionProps) {
  const content = getPlanetPageContent(displayPlanet ?? planet);
  const voicePlanet = getVoicePlanetById(displayPlanet ?? planet);
  const fill = voicePlanet?.color ?? "var(--violet)";
  const accent = planetInk(displayPlanet ?? planet);
  const transition = useOptionalPageTransition();
  const push = useTransitionPush();
  const statusId = useId();
  const flow = flowProp ?? planetSessionFlow(planet);

  const recorder = useAudioRecorder({
    maxSeconds: DEFAULT_MAX_RECORDING_SECONDS,
    countdownSeconds: 3,
  });

  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [disclosureReady, setDisclosureReady] = useState(false);
  const [disclosureBusy, setDisclosureBusy] = useState(false);
  const savingLockRef = useRef(false);
  const firstSessionMarked = useRef(false);

  const sessionStartedMarked = useRef(false);
  const recordingStartedMarked = useRef(false);

  useEffect(() => {
    let cancelled = false;
    async function loadDisclosure() {
      try {
        const supabase = createClient();
        const { data } = await supabase.rpc("get_own_eligibility");
        const payload = data as {
          recording_disclosure_accepted?: boolean;
        } | null;
        if (!cancelled) {
          setDisclosureReady(Boolean(payload?.recording_disclosure_accepted));
        }
      } catch {
        if (!cancelled) setDisclosureReady(false);
      }
    }
    void loadDisclosure();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (sessionStartedMarked.current) return;
    sessionStartedMarked.current = true;
    void import("@/lib/analytics/track")
      .then((m) => {
        if (guestMode) {
          m.trackEvent("guest_session_started", {
            planet,
            source: flow.source,
          });
          return;
        }
        m.trackEvent("session_started", {
          planet,
          source: flow.source,
          firstSession,
        });
      })
      .catch(() => {});
  }, [planet, flow.source, firstSession, guestMode]);

  useEffect(() => {
    if (guestMode) return;
    if (!firstSession || firstSessionMarked.current) return;
    firstSessionMarked.current = true;
    void import("@/lib/preferences/actions")
      .then((m) => m.markOnboardingMilestoneAction("first_session_started"))
      .catch(() => {});
  }, [firstSession, guestMode]);

  useEffect(() => {
    if (recorder.status !== "recording" || recordingStartedMarked.current) {
      return;
    }
    recordingStartedMarked.current = true;
    void import("@/lib/analytics/track")
      .then((m) =>
        m.trackEvent("recording_started", {
          planet,
          source: flow.source,
        }),
      )
      .catch(() => {});
  }, [recorder.status, planet, flow.source]);

  const hasUnsavedRecording = Boolean(recorder.blob) && !saving;

  useEffect(() => {
    if (!hasUnsavedRecording) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasUnsavedRecording]);

  let phase: SessionUiPhase = "ready";
  if (saving) phase = "uploading";
  else if (recorder.status === "recorded") phase = "review";
  else if (recorder.status === "recording") phase = "recording";
  else if (recorder.status === "countdown") phase = "countdown";
  else if (recorder.status === "requesting_permission") phase = "requesting";
  else if (recorder.status === "error") phase = "error";
  else phase = "ready";

  const displayError =
    saveError ||
    (recorder.error && phase === "error" ? recorder.error.message : null);

  async function handleSave() {
    if (savingLockRef.current || saving) return;
    if (!recorder.blob) {
      setSaveError("No audio was captured. Try recording again.");
      return;
    }

    savingLockRef.current = true;
    setSaving(true);
    setSaveError(null);

    try {
      const acousticMetrics = await analyzeRecordingBlob(recorder.blob).catch(
        () => null,
      );
      const result = await saveSessionAttempt({
        planet,
        promptId: prompt.id,
        promptTextSnapshot: prompt.text,
        blob: recorder.blob,
        durationSeconds: recorder.elapsedSeconds,
        mimeType: recorder.mimeType || recorder.blob.type || "audio/webm",
        source: flow.source,
        attemptNumber: 1,
        transcript: recorder.transcript,
        acousticMetrics,
        orbitKey: flow.orbit?.orbitKey,
        orbitQuestionKey: flow.orbit?.orbitQuestionKey,
        userOrbitProgressId: flow.orbit?.userOrbitProgressId,
        orbitVersion: flow.orbit?.orbitVersion,
      });
      void import("@/lib/analytics/track")
        .then((m) =>
          m.trackEvent("recording_completed", {
            planet,
            source: flow.source,
            durationSeconds: Math.round(recorder.elapsedSeconds),
          }),
        )
        .catch(() => {});
      kickoffSessionProcessing(result.sessionId);
      push(flow.reviewHref(result.sessionId));
    } catch (e) {
      setSaveError(
        e instanceof Error
          ? e.message
          : "Couldn’t save your session. Try again.",
      );
      setSaving(false);
      savingLockRef.current = false;
    }
  }

  function handleRetake() {
    if (saving) return;
    setSaveError(null);
    recorder.retake();
  }

  function handleTryAgainPermission() {
    setSaveError(null);
    recorder.clearError();
    void recorder.startRecording();
  }

  function handleExit() {
    const href = flow.exitHref;
    if (transition) {
      transition.navigate({ href, variant: "fade" });
    } else {
      window.location.href = href;
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p
            className="text-[0.6875rem] font-semibold tracking-[0.14em] uppercase"
            style={{ color: accent }}
          >
            {eyebrowLabel ?? content.label}
          </p>
        </div>
        <div className="flex items-center gap-0.5">
          <ThemeIconToggle />
          <button
            type="button"
            onClick={handleExit}
            aria-label={flow.exitLabel}
            className="halo-btn rounded-full px-2 py-2 text-sm font-medium underline-offset-2 transition-opacity hover:opacity-70 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
            style={{ color: "var(--foreground-muted)" }}
          >
            {flow.exitLabel}
          </button>
        </div>
      </div>

      {showIntro ? (
        <div className="mt-5">
          <IntroMoment
            milestone="recording_introduced"
            title="How a session works"
            body="Read the question, hit record, and answer in your own words. When you stop, you get feedback on what you shared. Only you can see it."
          />
        </div>
      ) : null}

      {headerSlot ? <div className="mt-6">{headerSlot}</div> : null}

      <div className="flex flex-1 flex-col justify-center py-8 sm:py-12">
        <h1
          className="max-w-2xl font-[family-name:var(--font-fraunces)] text-2xl leading-snug sm:text-3xl lg:text-[2.15rem]"
          style={{
            fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550',
          }}
        >
          &ldquo;{prompt.text}&rdquo;
        </h1>

        {explanation ? (
          <div className="mt-5 max-w-lg">
            <p
              className="text-[0.6875rem] font-semibold tracking-[0.1em] uppercase"
              style={{ color: "var(--foreground-muted)" }}
            >
              Why this question
            </p>
            <p
              className="mt-2 text-[0.9375rem] leading-relaxed"
              style={{ color: "var(--foreground-muted)" }}
            >
              {explanation}
            </p>
          </div>
        ) : null}

        {!disclosureReady ? (
          <RecordingDisclosure
            busy={disclosureBusy}
            onAccept={() => {
              setDisclosureBusy(true);
              void acceptRecordingDisclosureAction().then((result) => {
                setDisclosureBusy(false);
                if (result.ok) setDisclosureReady(true);
                else setSaveError(result.message);
              });
            }}
          />
        ) : null}

        {disclosureReady && (phase === "ready" || phase === "error") && (
          <p
            className="mt-5 max-w-lg text-[0.9375rem] leading-relaxed"
            style={{ color: "var(--foreground-muted)" }}
          >
            Say whatever comes naturally. You have up to{" "}
            {formatTime(DEFAULT_MAX_RECORDING_SECONDS)}. Stop when you&rsquo;re
            done, or try another take.
          </p>
        )}

        {(phase === "ready" || phase === "error") && contextualReminder(prompt.id) ? (
          <p
            className="mt-3 max-w-lg text-[0.875rem] leading-relaxed"
            style={{ color: "var(--foreground-muted)" }}
          >
            {contextualReminder(prompt.id)}
          </p>
        ) : null}

        <div
          id={statusId}
          className="mt-8"
          aria-live="polite"
          aria-atomic="true"
        >
          {phase === "requesting" && (
            <p className="text-sm" style={{ color: "var(--foreground-muted)" }}>
              Requesting microphone access…
            </p>
          )}

          {phase === "countdown" && recorder.countdownValue != null && (
            <p
              className="font-[family-name:var(--font-fraunces)] text-5xl tabular-nums"
              style={{
                color: accent,
                fontVariationSettings: '"opsz" 72, "SOFT" 40, "WONK" 0, "wght" 500',
              }}
            >
              {recorder.countdownValue}
            </p>
          )}

          {phase === "recording" && (
            <div className="flex flex-col gap-2">
              <p
                className="inline-flex w-fit items-center gap-2 text-sm font-semibold"
                style={{ color: accent }}
              >
                <span
                  className="size-2.5 animate-pulse rounded-full"
                  style={{ background: fill }}
                  aria-hidden="true"
                />
                Recording
              </p>
              <p
                className="font-mono text-base tabular-nums"
                style={{ color: "var(--foreground)" }}
              >
                {formatTime(recorder.elapsedSeconds)}
                <span
                  className="ml-2 text-sm"
                  style={{ color: "var(--foreground-muted)" }}
                >
                  · {formatTime(recorder.remainingSeconds)} left
                </span>
              </p>
              <RecordingWaveform
                levels={recorder.levels}
                accentColor={accent}
              />
            </div>
          )}

          {phase === "uploading" && (
            <HaloProcessing message="Saving your recording…" />
          )}
        </div>

        {phase === "review" && recorder.objectUrl && (
          <div className="mt-8 max-w-lg">
            <p
              className="text-[0.6875rem] font-semibold tracking-[0.1em] uppercase"
              style={{ color: "var(--foreground-muted)" }}
            >
              Your response
            </p>
            <div className="mt-3">
              <ResponseReview
                src={recorder.objectUrl}
                durationSeconds={recorder.elapsedSeconds}
                transcript={recorder.transcript || null}
                transcriptStatus={
                  recorder.transcript.trim() ? "ready" : "pending"
                }
                accentColor={accent}
                label="Your response"
                mimeType={recorder.mimeType}
              />
            </div>
            <p
              className="mt-3 text-sm leading-relaxed"
              style={{ color: "var(--foreground-muted)" }}
            >
              Listen back, then submit or retake.
            </p>
          </div>
        )}

        {displayError && (
          <p
            className="mt-6 max-w-lg text-sm leading-relaxed"
            style={{ color: "var(--danger)" }}
            role="alert"
          >
            {displayError}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:flex-row sm:flex-wrap sm:items-center">
        {disclosureReady &&
        (phase === "ready" ||
          (phase === "error" &&
            recorder.error?.kind !== "unsupported")) && (
          <button
            type="button"
            onClick={() => {
              setSaveError(null);
              if (phase === "error") {
                handleTryAgainPermission();
              } else {
                void recorder.startRecording();
              }
            }}
            aria-describedby={statusId}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--violet)] px-6 py-3.5 text-sm font-semibold text-[var(--on-violet)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
          >
            {phase === "error" ? "Try again" : "Start recording"}
          </button>
        )}

        {(phase === "countdown" || phase === "recording") && (
          <button
            type="button"
            onClick={() => recorder.stopRecording()}
            aria-describedby={statusId}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
            style={{
              background: "var(--gold)",
              color: "var(--on-warm)",
            }}
          >
            Stop recording
          </button>
        )}

        {phase === "review" && (
          <>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--violet)] px-6 py-3.5 text-sm font-semibold text-[var(--on-violet)] transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
            >
              {saveError ? "Try saving again" : "Submit"}
            </button>
            <button
              type="button"
              onClick={handleRetake}
              disabled={saving}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 py-3.5 text-sm font-semibold transition-opacity hover:opacity-80 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
              style={{
                background:
                  "color-mix(in srgb, var(--violet) 10%, transparent)",
                color: "var(--foreground)",
              }}
            >
              Retake
            </button>
          </>
        )}

        {onSkip && (phase === "ready" || phase === "error") ? (
          <button
            type="button"
            onClick={onSkip}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 py-3.5 text-sm font-semibold transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
            style={{
              background: "color-mix(in srgb, var(--violet) 10%, transparent)",
              color: "var(--foreground)",
            }}
          >
            Try another question
          </button>
        ) : null}

        {phase === "uploading" && (
          <button
            type="button"
            disabled
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--violet)] px-6 py-3.5 text-sm font-semibold text-[var(--on-violet)] opacity-50"
          >
            Saving…
          </button>
        )}

        {phase === "error" && recorder.error?.kind === "unsupported" && (
          <TransitionLink
            href={flow.exitHref}
            variant="fade"
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--violet)] px-6 py-3 text-sm font-semibold text-[var(--on-violet)] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
          >
            {guestMode
              ? flow.exitLabel
              : flow.source === "orbit"
                ? "Back to scenario"
                : `Back to ${content.label}`}
          </TransitionLink>
        )}
      </div>
    </div>
  );
}
