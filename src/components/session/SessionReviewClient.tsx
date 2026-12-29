"use client";

import { announceFirstStardust } from "@/lib/gamification/firstStardust";
import { useEffect, useRef, useState } from "react";
import { useTransitionPush } from "@/components/transitions/useTransitionPush";
import { FirstStarMoment } from "@/components/onboarding/FirstStarMoment";
import { ResponseReview } from "@/components/session/ResponseReview";
import { AnalysisFeedback } from "@/components/session/AnalysisFeedback";
import { ComfortCheckIn } from "@/components/session/ComfortCheckIn";
import { SessionAnalysisPanel } from "@/components/session/SessionAnalysisPanel";
import { useOptionalPageTransition } from "@/components/transitions/PageTransitionProvider";
import { TransitionLink } from "@/components/transitions/TransitionLink";
import { trackEvent } from "@/lib/analytics/track";
import { markOnboardingMilestoneAction } from "@/lib/preferences/actions";
import { getVoicePlanetById } from "@/lib/home/voicePlanets";
import { getPlanetPageContent } from "@/lib/planets/content";
import type { Planet } from "@/lib/prompts";
import {
  fetchSessionDetailClient,
  type SessionDetail,
} from "@/lib/sessions/fetchSessionClient";
import {
  completeSession,
  updateSessionReflection,
} from "@/lib/sessions/updateSession";
import { isSpeakingExperiment } from "@/lib/sessions/feedbackPayload";
import {
  FEELING_OPTIONS,
  SOUNDED_LIKE_YOU_OPTIONS,
  type FeelingReflection,
  type SoundedLikeYou,
} from "@/lib/sessions/types";
import {
  planetSessionFlow,
  guestSessionFlow,
  orbitSessionFlowFromSession,
  type SessionFlowConfig,
} from "@/lib/sessions/sessionFlow";

type SessionReviewClientProps = {
  planet: Planet;
  sessionId: string;
  initialSession: SessionDetail;
  /** Prefer orbitKey over flow — flow contains functions and cannot cross RSC. */
  orbitKey?: string;
  eyebrowLabel?: string;
  flow?: SessionFlowConfig;
  /** Completing this session adds the user's first Journey star. */
  firstStarMoment?: boolean;
  /** Anonymous guest try — guest routes, no Journey/Stardust onboarding. */
  guestMode?: boolean;
};

export function SessionReviewClient({
  planet,
  sessionId,
  initialSession,
  orbitKey,
  eyebrowLabel,
  flow: flowProp,
  firstStarMoment = false,
  guestMode = false,
}: SessionReviewClientProps) {
  const push = useTransitionPush();
  const transition = useOptionalPageTransition();
  const content = getPlanetPageContent(planet);
  const accent = getVoicePlanetById(planet)?.color ?? "var(--violet)";
  const showFirstStarMoment = firstStarMoment && !guestMode;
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

  const [session, setSession] = useState(initialSession);
  const [feeling, setFeeling] = useState<FeelingReflection | null>(
    initialSession.feeling_reflection,
  );
  const [soundedLike, setSoundedLike] = useState<SoundedLikeYou | null>(
    initialSession.sounded_like_you,
  );
  const [thought, setThought] = useState(initialSession.user_reflection ?? "");
  const [comfortAfter, setComfortAfter] = useState<number | null>(
    initialSession.comfort_after ?? null,
  );
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [showFirstStar, setShowFirstStar] = useState(false);
  const [firstStardust, setFirstStardust] = useState(0);
  const [busy, setBusy] = useState(false);
  const [retryingAnalysis, setRetryingAnalysis] = useState(false);
  const [analysisFailure, setAnalysisFailure] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const analysisViewedMarked = useRef(false);

  const attempt = session.session_attempts.find((a) => a.attempt_number === 1);
  const hasSecondAttempt = session.session_attempts.some(
    (a) => a.attempt_number === 2,
  );

  useEffect(() => {
    // Keep polling until the analysis *row* is ready/failed, not only the
    // denormalized session flag (which can advance before the row saves).
    const rowStatus = session.analysis?.status;
    const sessionStatus = session.analysis_status;
    const stillWaiting =
      sessionStatus === "pending" ||
      (sessionStatus === "ready" && rowStatus !== "ready") ||
      rowStatus === "pending";

    if (!stillWaiting) return;

    const id = window.setInterval(() => {
      void fetchSessionDetailClient(sessionId).then((next) => {
        if (next) setSession(next);
      });
    }, 4000);

    return () => window.clearInterval(id);
  }, [session.analysis_status, session.analysis?.status, sessionId]);

  async function handleRetryAnalysis() {
    if (retryingAnalysis) return;
    setRetryingAnalysis(true);
    setAnalysisFailure(null);
    setSession((prev) => ({
      ...prev,
      analysis_status: "pending",
      analysis: prev.analysis
        ? { ...prev.analysis, status: "pending" }
        : { sessionId, status: "pending" },
    }));

    try {
      const res = await fetch(`/api/sessions/${sessionId}/process`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const body = (await res.json().catch(() => null)) as {
        analysisStatus?: string;
        message?: string;
        error?: string;
      } | null;

      const next = await fetchSessionDetailClient(sessionId);
      if (next) setSession(next);

      if (!res.ok) {
        setAnalysisFailure(
          body?.error || "Couldn’t get your feedback. Try again in a minute.",
        );
      } else if (body?.analysisStatus === "failed") {
        setAnalysisFailure(
          body.message || "Couldn’t finish your feedback. Try again in a minute.",
        );
      }
    } catch {
      setAnalysisFailure("Couldn’t reach Halo. Check your connection and try again.");
      const next = await fetchSessionDetailClient(sessionId);
      if (next) setSession(next);
    } finally {
      setRetryingAnalysis(false);
    }
  }

  function scheduleReflectionPersist(next: {
    feeling?: FeelingReflection | null;
    soundedLike?: SoundedLikeYou | null;
    thought?: string;
    comfortAfter?: number | null;
  }) {
    if (persistTimer.current) clearTimeout(persistTimer.current);
    persistTimer.current = setTimeout(() => {
      void updateSessionReflection(sessionId, {
        feelingReflection:
          next.feeling !== undefined ? next.feeling : feeling,
        soundedLikeYou:
          next.soundedLike !== undefined ? next.soundedLike : soundedLike,
        userReflection: next.thought !== undefined ? next.thought : thought,
        comfortAfter:
          next.comfortAfter !== undefined ? next.comfortAfter : comfortAfter,
      }).catch(() => {
        // Reflection is optional; keep UI usable if save fails briefly.
      });
    }, 400);
  }

  async function persistReflectionNow() {
    await updateSessionReflection(sessionId, {
      feelingReflection: feeling,
      soundedLikeYou: soundedLike,
      userReflection: thought,
      comfortAfter,
    });
  }

  async function handleSeeAnalysis() {
    setError(null);
    setBusy(true);
    try {
      await persistReflectionNow();
      setShowAnalysis(true);
      if (!analysisViewedMarked.current) {
        analysisViewedMarked.current = true;
        trackEvent("analysis_viewed", { sessionId, planet, guestMode });
        if (showFirstStarMoment) {
          void markOnboardingMilestoneAction("first_analysis_viewed").catch(
            () => {},
          );
        }
      }
      const next = await fetchSessionDetailClient(sessionId);
      if (next) setSession(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t open your feedback. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function navigateTo(href: string) {
    if (transition) {
      transition.navigate({ href, variant: "fade" });
      return;
    }
    push(href);
  }

  async function finishSession(nextHref?: string) {
    setError(null);
    setBusy(true);
    try {
      await persistReflectionNow();
      const reward = await completeSession(sessionId);
      if (guestMode) {
        trackEvent("guest_session_completed", {
          sessionId,
          planet,
          source: flow.source,
        });
      } else {
        trackEvent("session_completed", {
          sessionId,
          planet,
          source: flow.source,
        });
      }
      if (showFirstStarMoment && !nextHref) {
        setFirstStardust(reward);
        setShowFirstStar(true);
        setBusy(false);
        return;
      }
      if (reward > 0) announceFirstStardust(reward);
      navigateTo(nextHref ?? flow.afterCompleteHref(sessionId));
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Couldn’t finish this session. Try again.",
      );
      setBusy(false);
    }
  }

  /**
   * Leaving after viewing analysis still counts as completing the session.
   * Retry is optional — one recording + analysis is enough for a Journey star.
   */
  async function handleExit() {
    if (busy) return;
    if (!showAnalysis) {
      navigateTo(flow.exitHref);
      return;
    }
    const leaveHref = guestMode
      ? flow.afterCompleteHref(sessionId)
      : flow.source === "orbit"
        ? flow.exitHref
        : "/home";
    await finishSession(leaveHref);
  }

  async function handleLookLater() {
    await finishSession();
  }

  async function handleFinish() {
    await finishSession();
  }

  function handleTryAgain() {
    push(flow.retryHref(sessionId));
  }

  function handleTryExperiment() {
    const href = flow.retryHref(sessionId);
    const sep = href.includes("?") ? "&" : "?";
    push(`${href}${sep}intent=experiment`);
  }

  const hasSpeakingExperiment = isSpeakingExperiment(session.analysis?.experiment);
  const feedbackReady =
    session.analysis_status === "ready" && session.analysis?.status === "ready";

  const exitLabel = guestMode
    ? flow.exitLabel
    : flow.source === "orbit"
      ? "Back to scenario"
      : showAnalysis
        ? "Back to Universe"
        : `Back to ${content.label}`;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p
            className="text-[0.6875rem] font-semibold tracking-[0.14em] uppercase"
            style={{ color: accent }}
          >
            {eyebrowLabel ?? content.label}
          </p>
          <h1
            className="mt-2 font-[family-name:var(--font-fraunces)] text-3xl leading-tight sm:text-4xl"
            style={{
              fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550',
            }}
          >
            {flow.reviewTitle ?? "Session review"}
          </h1>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleExit()}
          className="halo-btn shrink-0 pt-1 text-sm font-medium underline-offset-2 transition-opacity hover:opacity-70 hover:underline disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
          style={{ color: "var(--foreground-muted)" }}
        >
          {exitLabel}
        </button>
      </header>

      <section className="mt-10">
        <p
          className="text-[0.6875rem] font-semibold tracking-[0.1em] uppercase"
          style={{ color: "var(--foreground-muted)" }}
        >
          The question
        </p>
        <p
          className="mt-3 max-w-2xl font-[family-name:var(--font-fraunces)] text-xl leading-snug sm:text-2xl"
          style={{
            fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 500',
          }}
        >
          &ldquo;{session.prompt_text_snapshot}&rdquo;
        </p>
      </section>

      <section className="mt-10">
        <p
          className="text-[0.6875rem] font-semibold tracking-[0.1em] uppercase"
          style={{ color: "var(--foreground-muted)" }}
        >
          Your response
        </p>
        <div className="mt-4">
          {attempt ? (
            <ResponseReview
              storagePath={attempt.storage_path}
              durationSeconds={attempt.duration_seconds}
              transcript={attempt.transcript}
              transcriptStatus={attempt.transcript_status}
              accentColor={accent}
              label="First response"
              mimeType={attempt.mime_type}
            />
          ) : (
            <p style={{ color: "var(--foreground-muted)" }}>
              No recording found for this session.
            </p>
          )}
        </div>
      </section>

      <section className="mt-12">
        <p
          className="font-[family-name:var(--font-fraunces)] text-xl leading-snug"
          style={{
            fontVariationSettings: '"opsz" 72, "SOFT" 40, "WONK" 1, "wght" 500',
          }}
        >
          Did you say what you meant?
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {FEELING_OPTIONS.map((opt) => {
            const selected = feeling === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  const next = selected ? null : opt.id;
                  setFeeling(next);
                  scheduleReflectionPersist({ feeling: next });
                }}
                className="min-h-11 rounded-full px-4 py-2 text-sm font-medium transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
                style={{
                  background: selected
                    ? `color-mix(in srgb, ${accent} 28%, var(--surface))`
                    : "color-mix(in srgb, var(--violet) 10%, transparent)",
                  color: "var(--foreground)",
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <p
          className="mt-8 font-[family-name:var(--font-fraunces)] text-xl leading-snug"
          style={{
            fontVariationSettings: '"opsz" 72, "SOFT" 40, "WONK" 1, "wght" 500',
          }}
        >
          Did that sound like you?
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {SOUNDED_LIKE_YOU_OPTIONS.map((opt) => {
            const selected = soundedLike === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  const next = selected ? null : opt.id;
                  setSoundedLike(next);
                  scheduleReflectionPersist({ soundedLike: next });
                }}
                className="min-h-11 rounded-full px-4 py-2 text-sm font-medium transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
                style={{
                  background: selected
                    ? `color-mix(in srgb, ${accent} 28%, var(--surface))`
                    : "color-mix(in srgb, var(--violet) 10%, transparent)",
                  color: "var(--foreground)",
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <label className="mt-8 block">
          <span
            className="text-[0.6875rem] font-semibold tracking-[0.1em] uppercase"
            style={{ color: "var(--foreground-muted)" }}
          >
            Add a thought{" "}
            <span className="font-normal normal-case tracking-normal">
              (optional)
            </span>
          </span>
          <textarea
            value={thought}
            onChange={(e) => {
              setThought(e.target.value);
              scheduleReflectionPersist({ thought: e.target.value });
            }}
            rows={3}
            placeholder="Anything you noticed…"
            className="mt-3 w-full resize-y rounded-2xl border bg-transparent px-4 py-3 text-[0.9375rem] leading-relaxed outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
            style={{
              borderColor: "var(--hairline)",
              color: "var(--foreground)",
            }}
          />
        </label>
        {!guestMode ? (
          <ComfortCheckIn
            value={comfortAfter}
            accentColor={accent}
            onChange={(next) => {
              setComfortAfter(next);
              scheduleReflectionPersist({ comfortAfter: next });
            }}
          />
        ) : null}
      </section>

      {!showAnalysis ? (
        <div className="mt-12 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <button
            type="button"
            disabled={busy}
            data-sparkle
                  onClick={() => void handleSeeAnalysis()}
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--violet)] px-6 py-3.5 text-sm font-semibold text-[var(--on-violet)] transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
          >
            See feedback
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleLookLater()}
            className="inline-flex min-h-12 items-center justify-center rounded-full px-6 py-3.5 text-sm font-semibold transition-opacity hover:opacity-80 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
            style={{
              background: "color-mix(in srgb, var(--violet) 10%, transparent)",
              color: "var(--foreground)",
            }}
          >
            Read feedback later
          </button>
        </div>
      ) : (
        <section className="celestial-reveal mt-12">
          <p
            className="mt-8 text-[0.6875rem] font-semibold tracking-[0.1em] uppercase"
            style={{ color: accent }}
          >
            Feedback
          </p>
          <div className="mt-4">
            <SessionAnalysisPanel
              analysis={session.analysis}
              analysisStatus={
                retryingAnalysis ? "pending" : session.analysis_status
              }
              accentColor={accent}
              onRetry={
                !retryingAnalysis &&
                (session.analysis_status === "failed" ||
                  (session.analysis_status === "ready" &&
                    session.analysis?.status !== "ready"))
                  ? handleRetryAnalysis
                  : undefined
              }
              retrying={retryingAnalysis}
              failureMessage={analysisFailure}
            />
            {!retryingAnalysis &&
            session.analysis_status === "ready" &&
            session.analysis?.status === "ready" ? (
              <AnalysisFeedback
                sessionId={sessionId}
                model={session.analysis.journeyMetricsModel ?? null}
                promptVersion={session.analysis.journeyMetricsVersion ?? null}
              />
            ) : null}
          </div>

          <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            {feedbackReady && !hasSecondAttempt ? (
              <>
                {hasSpeakingExperiment ? (
                  <button
                    type="button"
                    disabled={busy}
                    data-sparkle
                  onClick={handleTryExperiment}
                    className="inline-flex min-h-12 items-center justify-center rounded-full px-6 py-3.5 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
                    style={{
                      background: "var(--gold)",
                      color: "var(--on-warm)",
                    }}
                  >
                    Try the experiment
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={busy}
                  data-sparkle
                  onClick={handleTryAgain}
                  className="inline-flex min-h-12 items-center justify-center rounded-full px-6 py-3.5 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
                  style={{
                    background: hasSpeakingExperiment
                      ? "color-mix(in srgb, var(--violet) 10%, transparent)"
                      : "var(--gold)",
                    color: hasSpeakingExperiment ? "var(--foreground)" : "var(--on-warm)",
                  }}
                >
                  {hasSpeakingExperiment ? "Record again" : "Try again"}
                </button>
              </>
            ) : hasSecondAttempt ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => push(flow.compareHref(sessionId))}
                className="inline-flex min-h-12 items-center justify-center rounded-full px-6 py-3.5 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
                style={{
                  background: "var(--gold)",
                  color: "var(--on-warm)",
                }}
              >
                Hear the difference
              </button>
            ) : null}
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleFinish()}
              className="inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--violet)] px-6 py-3.5 text-sm font-semibold text-[var(--on-violet)] transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
            >
              {flow.finishLabel}
            </button>
            {guestMode ? (
              <TransitionLink
                href="/signup"
                variant="fade"
                className="inline-flex min-h-12 items-center justify-center rounded-full border-2 border-[var(--violet)] px-6 py-3.5 text-sm font-semibold text-[var(--violet)] transition-colors hover:bg-[var(--violet-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
              >
                Create account
              </TransitionLink>
            ) : null}
          </div>
        </section>
      )}

      {error ? (
        <p
          className="mt-6 text-sm"
          style={{ color: "var(--rose-deep, #D478A0)" }}
          role="alert"
        >
          {error}
        </p>
      ) : null}

      {showFirstStar ? (
        <FirstStarMoment stardust={firstStardust} continueHref={flow.afterCompleteHref(sessionId)} />
      ) : null}
    </div>
  );
}
