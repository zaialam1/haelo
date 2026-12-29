"use client";

import { announceFirstStardust } from "@/lib/gamification/firstStardust";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTransitionPush } from "@/components/transitions/useTransitionPush";
import { ComparisonSections } from "@/components/session/ComparisonSections";
import { ResponseReview } from "@/components/session/ResponseReview";
import { HaloProcessing } from "@/components/ui/HaloProcessing";
import { comparisonHasContent } from "@/lib/sessions/comparison";
import { transcriptLooksLikeSpeech } from "@/lib/sessions/formatTranscript";
import { getVoicePlanetById } from "@/lib/home/voicePlanets";
import { getPlanetPageContent } from "@/lib/planets/content";
import type { Planet } from "@/lib/prompts";
import {
  fetchSessionDetailClient,
  type SessionDetail,
} from "@/lib/sessions/fetchSessionClient";
import {
  completeSession,
  updateAuthenticityChoice,
} from "@/lib/sessions/updateSession";
import {
  AUTHENTICITY_OPTIONS,
  type AuthenticityChoice,
} from "@/lib/sessions/types";
import {
  planetSessionFlow,
  guestSessionFlow,
  orbitSessionFlowFromSession,
  type SessionFlowConfig,
} from "@/lib/sessions/sessionFlow";

type SessionCompareClientProps = {
  planet: Planet;
  sessionId: string;
  initialSession: SessionDetail;
  orbitKey?: string;
  flow?: SessionFlowConfig;
  guestMode?: boolean;
};

export function SessionCompareClient({
  planet,
  sessionId,
  initialSession,
  orbitKey,
  flow: flowProp,
  guestMode = false,
}: SessionCompareClientProps) {
  const router = useRouter();
  const push = useTransitionPush();
  const content = getPlanetPageContent(planet);
  const accent = getVoicePlanetById(planet)?.color ?? "var(--violet)";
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
  const [choice, setChoice] = useState<AuthenticityChoice | null>(
    initialSession.authenticity_choice,
  );
  const [busy, setBusy] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [waitedOut, setWaitedOut] = useState(false);
  const autoCompareStarted = useRef(false);
  const processStarted = useRef(false);
  const waitStartedAt = useRef<number | null>(null);

  const first = session.session_attempts.find((a) => a.attempt_number === 1);
  const second = session.session_attempts.find((a) => a.attempt_number === 2);
  const comparison = session.analysis?.comparison ?? null;
  const hasComparison =
    session.analysis?.status === "ready" &&
    comparisonHasContent(comparison);
  const secondHasSpeech = transcriptLooksLikeSpeech(second?.transcript);
  const firstHasSpeech = transcriptLooksLikeSpeech(first?.transcript);
  const comparisonPending =
    !waitedOut &&
    (session.analysis_status === "pending" ||
      session.analysis?.status === "pending" ||
      second?.transcript_status === "pending" ||
      second?.transcript_status === "not_started" ||
      retrying);
  const comparisonFailed =
    !comparisonPending &&
    (session.analysis_status === "failed" ||
      session.analysis?.status === "failed");
  const insufficientEvidence =
    !comparisonPending &&
    !hasComparison &&
    Boolean(second) &&
    (!secondHasSpeech || !firstHasSpeech);
  const isExperiment = Boolean(session.experiment_tried_at);
  const experimentInstruction =
    session.analysis?.experiment?.instruction ?? null;

  useEffect(() => {
    if (!second) {
      router.replace(flow.reviewHref(sessionId));
    }
  }, [second, flow, router, sessionId]);

  useEffect(() => {
    const rowStatus = session.analysis?.status;
    const sessionStatus = session.analysis_status;
    const stillWaiting =
      sessionStatus === "pending" ||
      (sessionStatus === "ready" && rowStatus !== "ready") ||
      rowStatus === "pending" ||
      second?.transcript_status === "pending" ||
      second?.transcript_status === "not_started";
    if (!stillWaiting || waitedOut) return;

    if (waitStartedAt.current == null) waitStartedAt.current = Date.now();
    const id = window.setInterval(() => {
      if (
        waitStartedAt.current != null &&
        Date.now() - waitStartedAt.current > 90_000
      ) {
        setWaitedOut(true);
        return;
      }
      void fetchSessionDetailClient(sessionId).then((next) => {
        if (next) setSession(next);
      });
    }, 1500);
    return () => window.clearInterval(id);
  }, [
    session.analysis_status,
    session.analysis?.status,
    second?.transcript_status,
    sessionId,
    waitedOut,
  ]);

  useEffect(() => {
    if (hasComparison || waitedOut) return;
    if (processStarted.current) return;
    const needsProcess =
      session.analysis_status === "pending" ||
      session.analysis?.status === "pending" ||
      second?.transcript_status === "pending" ||
      second?.transcript_status === "not_started";
    if (!needsProcess) return;
    processStarted.current = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 90_000);
    void fetch(`/api/sessions/${sessionId}/process`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
      signal: controller.signal,
    })
      .then(async () => {
        const next = await fetchSessionDetailClient(sessionId);
        if (next) setSession(next);
      })
      .catch(() => {
        processStarted.current = false;
        setWaitedOut(true);
      })
      .finally(() => {
        window.clearTimeout(timeout);
      });
  }, [
    hasComparison,
    waitedOut,
    session.analysis_status,
    session.analysis?.status,
    second?.transcript_status,
    sessionId,
  ]);

  useEffect(() => {
    if (autoCompareStarted.current) return;
    if (!second || hasComparison || comparisonPending || retrying || waitedOut) return;
    if (!firstHasSpeech || !secondHasSpeech) return;
    if (session.analysis?.status !== "ready") return;
    autoCompareStarted.current = true;
    void handleRetryComparison();
    // Start one comparison pass when both recordings have speech but no saved comparison.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [second?.id, hasComparison, comparisonPending, firstHasSpeech, secondHasSpeech, session.analysis?.status, waitedOut]);

  async function handleRetryComparison() {
    if (retrying) return;
    setRetrying(true);
    setWaitedOut(false);
    waitStartedAt.current = Date.now();
    setError(null);
    setSession((prev) => ({
      ...prev,
      analysis_status: "pending",
      analysis: prev.analysis
        ? { ...prev.analysis, status: "pending" }
        : { sessionId, status: "pending" },
    }));
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 90_000);
    try {
      const res = await fetch(`/api/sessions/${sessionId}/process`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
        signal: controller.signal,
      });
      const next = await fetchSessionDetailClient(sessionId);
      if (next) setSession(next);
      if (!res.ok) {
        setError("Couldn’t compare these recordings. Try again in a minute.");
      }
    } catch {
      setWaitedOut(true);
      setError("Couldn’t reach Halo. Check your connection and try again.");
      const next = await fetchSessionDetailClient(sessionId);
      if (next) setSession(next);
    } finally {
      window.clearTimeout(timeout);
      setRetrying(false);
    }
  }

  async function handleFinish() {
    setBusy(true);
    setError(null);
    try {
      if (choice) {
        await updateAuthenticityChoice(sessionId, choice);
      }
      const reward = await completeSession(sessionId);
      if (reward > 0) announceFirstStardust(reward);
      if (guestMode) {
        void import("@/lib/analytics/track")
          .then((m) =>
            m.trackEvent("guest_session_completed", {
              sessionId,
              planet,
              source: flow.source,
              via: "compare",
            }),
          )
          .catch(() => {});
      }
      push(flow.afterCompleteHref(sessionId));
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Couldn’t finish this session. Try again.",
      );
      setBusy(false);
    }
  }

  if (!first || !second) {
    return null;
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
          className="mt-2 font-[family-name:var(--font-fraunces)] text-3xl leading-tight sm:text-4xl"
          style={{
            fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550',
          }}
        >
          {isExperiment ? "What changed" : "Hear the difference"}
        </h1>
        <p
          className="mt-4 max-w-2xl text-[0.9375rem] leading-relaxed"
          style={{ color: "var(--foreground-muted)" }}
        >
          &ldquo;{session.prompt_text_snapshot}&rdquo;
        </p>
        {isExperiment && experimentInstruction ? (
          <p
            className="mt-3 max-w-2xl text-sm leading-relaxed"
            style={{ color: "color-mix(in srgb, var(--gold) 75%, var(--foreground-muted))" }}
          >
            Experiment: {experimentInstruction}
          </p>
        ) : null}
      </header>

      <div className="mt-10 grid gap-10 lg:grid-cols-2">
        <section>
          <p
            className="text-[0.6875rem] font-semibold tracking-[0.1em] uppercase"
            style={{ color: "var(--foreground-muted)" }}
          >
            First response
          </p>
          <div className="mt-4">
            <ResponseReview
              storagePath={first.storage_path}
              durationSeconds={first.duration_seconds}
              transcript={first.transcript}
              transcriptStatus={first.transcript_status}
              accentColor={accent}
              label="First response"
              mimeType={first.mime_type}
            />
          </div>
        </section>

        <section>
          <p
            className="text-[0.6875rem] font-semibold tracking-[0.1em] uppercase"
            style={{ color: "var(--foreground-muted)" }}
          >
            Second response
          </p>
          {isExperiment ? (
            <p
              className="mt-1 text-[0.75rem]"
              style={{ color: "var(--foreground-muted)" }}
            >
              With the experiment
            </p>
          ) : null}
          <div className="mt-4">
            <ResponseReview
              storagePath={second.storage_path}
              durationSeconds={second.duration_seconds}
              transcript={second.transcript}
              transcriptStatus={second.transcript_status}
              accentColor={accent}
              label="Second response"
              mimeType={second.mime_type}
            />
          </div>
        </section>
      </div>

      <section className="mt-12">
        {hasComparison ? (
          <ComparisonSections
            comparison={comparison}
            raw={session.analysis?.comparisonObservation}
            accentColor={accent}
          />
        ) : comparisonPending ? (
          <HaloProcessing message="Comparing your recordings…" />
        ) : insufficientEvidence ? (
          <div>
            <p
              className="text-[0.9375rem] leading-relaxed"
              style={{ color: "var(--foreground-muted)" }}
            >
              There isn’t enough clear speech in one of these recordings to
              compare them. Both recordings are saved.
            </p>
            <button
              type="button"
              disabled={retrying}
              onClick={() => void handleRetryComparison()}
              className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
              style={{
                background: accent,
                color: "var(--on-violet)",
              }}
            >
              Retry comparison
            </button>
          </div>
        ) : (
          <div>
            <p
              className="text-[0.9375rem] leading-relaxed"
              style={{ color: "var(--foreground-muted)" }}
            >
              {comparisonFailed || waitedOut
                ? "The comparison didn’t finish. Both recordings are saved."
                : "The comparison didn’t finish. Both recordings are saved."}
            </p>
            <button
              type="button"
              disabled={retrying}
              onClick={() => void handleRetryComparison()}
              className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
              style={{
                background: accent,
                color: "var(--on-violet)",
              }}
            >
              Retry comparison
            </button>
          </div>
        )}
      </section>

      <section className="mt-12">
        <p
          className="font-[family-name:var(--font-fraunces)] text-xl leading-snug"
          style={{
            fontVariationSettings: '"opsz" 72, "SOFT" 40, "WONK" 1, "wght" 500',
          }}
        >
          Which sounded more like you?
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {AUTHENTICITY_OPTIONS.map((opt) => {
            const selected = choice === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  const next = selected ? null : opt.id;
                  setChoice(next);
                  void updateAuthenticityChoice(sessionId, next).catch(() => {
                    // optional persistence
                  });
                }}
                className="min-h-11 rounded-full px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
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
      </section>

      {error ? (
        <p
          className="mt-6 text-sm"
          style={{ color: "var(--rose-deep, #D478A0)" }}
          role="alert"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-10">
        <button
          type="button"
          disabled={busy}
          data-sparkle
          onClick={() => void handleFinish()}
          className="inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--violet)] px-6 py-3.5 text-sm font-semibold text-[var(--on-violet)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
        >
          {flow.finishLabel}
        </button>
      </div>
    </div>
  );
}
