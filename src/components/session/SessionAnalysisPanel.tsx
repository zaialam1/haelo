"use client";

import type { ReactNode } from "react";
import { tidyGeneratedCopy } from "@/lib/ai/brandVoice";
import { repairSpacingAndPunctuation } from "@/lib/text/repairPunctuation";
import { ComparisonSections } from "@/components/session/ComparisonSections";
import { HaloProcessing } from "@/components/ui/HaloProcessing";
import { isSupportResponseTitle } from "@/lib/safety/distress";
import { experimentKindLabel } from "@/lib/sessions/feedbackPayload";
import type {
  AnalysisStatus,
  FeedbackAttempt,
  FeedbackSection,
  SessionAnalysis,
} from "@/lib/sessions/types";

export type SessionAnalysisPanelProps = {
  analysis: SessionAnalysis | null;
  analysisStatus: AnalysisStatus | null;
  accentColor?: string;
  showComparison?: boolean;
  onRetry?: () => void;
  retrying?: boolean;
  failureMessage?: string | null;
};

function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="mt-6">
      <p
        className="text-[0.6875rem] font-semibold tracking-[0.1em] uppercase"
        style={{ color: "var(--foreground-muted)" }}
      >
        {title}
      </p>
      <div className="mt-2">{children}</div>
    </div>
  );
}

function QuoteList({
  evidence,
  accentColor,
}: {
  evidence: NonNullable<SessionAnalysis["evidence"]>;
  accentColor: string;
}) {
  const quotes = evidence.filter(
    (item) => item.text.trim().split(/\s+/).length >= 2,
  );
  if (quotes.length === 0) return null;
  return (
    <ul className="mt-4 space-y-2" aria-label="Lines from your recording">
      {quotes.map((item, index) => (
        <li
          key={`${item.text}-${index}`}
          className="rounded-2xl px-4 py-3 text-[0.9375rem] leading-relaxed"
          style={{
            background: `color-mix(in srgb, ${accentColor} 10%, var(--surface))`,
            color: "var(--foreground)",
            border: "1px solid var(--hairline)",
          }}
        >
          &ldquo;{repairSpacingAndPunctuation(item.text)}&rdquo;
        </li>
      ))}
    </ul>
  );
}

function AdaptiveFeedback({
  sections,
  evidence,
  experiment,
  speakingInsights,
  accentColor,
}: {
  sections: FeedbackSection[];
  evidence?: SessionAnalysis["evidence"];
  experiment?: SessionAnalysis["experiment"] | null;
  speakingInsights?: SessionAnalysis["speakingInsights"];
  accentColor: string;
}) {
  return (
    <div>
      {sections.map((section, index) => (
        <Section key={`${section.title}-${index}`} title={section.title}>
          {index === 0 ? (
            <p
              className="font-[family-name:var(--font-fraunces)] text-lg leading-snug"
              style={{
                color: "var(--foreground)",
                fontVariationSettings:
                  '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 500',
              }}
            >
              {tidyGeneratedCopy(section.body)}
            </p>
          ) : (
            <p
              className="text-[0.9375rem] leading-relaxed"
              style={{ color: "var(--foreground)" }}
            >
              {tidyGeneratedCopy(section.body)}
            </p>
          )}
          {index === 0 && evidence && evidence.length > 0 ? (
            <QuoteList evidence={evidence} accentColor={accentColor} />
          ) : null}
        </Section>
      ))}

      {experiment?.instruction ? (
        <Section
          title={
            experimentKindLabel(experiment) ??
            experiment.title ??
            "A little experiment"
          }
        >
          {experimentKindLabel(experiment) && experiment.title ? (
            <p
              className="font-[family-name:var(--font-fraunces)] text-lg leading-snug"
              style={{
                color: "var(--foreground)",
                fontVariationSettings:
                  '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 500',
              }}
            >
              {tidyGeneratedCopy(experiment.title)}
            </p>
          ) : null}
          <p
            className={`${experimentKindLabel(experiment) && experiment.title ? "mt-2 " : ""}text-[0.9375rem] leading-relaxed`}
            style={{ color: "var(--foreground)" }}
          >
            {tidyGeneratedCopy(experiment.instruction)}
          </p>
        </Section>
      ) : null}

      {speakingInsights?.body ? (
        <details className="mt-6">
          <summary
            className="cursor-pointer text-[0.6875rem] font-semibold tracking-[0.1em] uppercase"
            style={{ color: "var(--foreground-muted)" }}
          >
            Speaking insights
          </summary>
          <p
            className="mt-2 text-[0.9375rem] leading-relaxed"
            style={{ color: "var(--foreground)" }}
          >
            {tidyGeneratedCopy(speakingInsights.body)}
          </p>
        </details>
      ) : null}
    </div>
  );
}

function attemptFromAnalysis(analysis: SessionAnalysis): FeedbackAttempt | null {
  if (analysis.sections && analysis.sections.length > 0) {
    return {
      sections: analysis.sections,
      speakingInsights: analysis.speakingInsights ?? null,
      experiment: analysis.experiment ?? null,
      evidence: analysis.evidence,
    };
  }
  return null;
}

/**
 * Renders real analysis only. Never invents coaching copy.
 */
export function SessionAnalysisPanel({
  analysis,
  analysisStatus,
  accentColor = "var(--violet)",
  showComparison = false,
  onRetry,
  retrying = false,
  failureMessage = null,
}: SessionAnalysisPanelProps) {
  const status =
    analysis?.status === "ready" || analysis?.status === "failed"
      ? analysis.status
      : (analysisStatus ?? analysis?.status ?? null);

  if (status === "pending" || status == null) {
    return <HaloProcessing message="Looking at your response…" />;
  }

  if (status === "failed" || !analysis || analysis.status !== "ready") {
    return (
      <div>
        <p
          className="text-[0.9375rem] leading-relaxed"
          style={{ color: "var(--foreground-muted)" }}
        >
          Feedback isn’t available for this session yet. Your recording is
          saved.
        </p>
        {failureMessage ? (
          <p
            className="mt-3 text-[0.8125rem] leading-relaxed"
            style={{ color: "var(--foreground-muted)" }}
          >
            {failureMessage}
          </p>
        ) : null}
        {onRetry ? (
          <button
            type="button"
            disabled={retrying}
            onClick={onRetry}
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
            style={{
              background: accentColor,
              color: "var(--on-violet)",
            }}
          >
            {retrying ? "Retrying feedback…" : "Retry feedback"}
          </button>
        ) : null}
      </div>
    );
  }

  // A flagged session can also hold retake feedback, with the support response
  // kept as its first response.
  const supportIsFirstResponse = Boolean(
    analysis.priorAttempt?.sections.some((section) =>
      isSupportResponseTitle(section.title),
    ),
  );
  if (
    isSupportResponseTitle(analysis.strength?.title) ||
    (analysis.safetyFlag && !supportIsFirstResponse)
  ) {
    return (
      <div>
        <p
          className="font-[family-name:var(--font-fraunces)] text-lg leading-snug"
          style={{
            color: "var(--foreground)",
            fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 500',
          }}
        >
          {tidyGeneratedCopy(analysis.strength?.title ?? "You deserve support")}
        </p>
        <p
          className="mt-2 text-[0.9375rem] leading-relaxed"
          style={{ color: "var(--foreground)" }}
        >
          {analysis.strength?.description
            ? tidyGeneratedCopy(analysis.strength.description)
            : null}
        </p>
        {analysis.content?.description || analysis.observation?.description ? (
          <p
            className="mt-4 text-[0.9375rem] leading-relaxed"
            style={{ color: "var(--foreground)" }}
          >
            {tidyGeneratedCopy(
              analysis.content?.description ??
                analysis.observation?.description ??
                "",
            )}
          </p>
        ) : null}
        {analysis.delivery?.description ? (
          <p
            className="mt-4 text-[0.9375rem] leading-relaxed"
            style={{ color: "var(--foreground)" }}
          >
            {tidyGeneratedCopy(analysis.delivery.description)}
          </p>
        ) : null}
        {analysis.experiment?.instruction ? (
          <p
            className="mt-4 text-[0.9375rem] leading-relaxed"
            style={{ color: "var(--foreground)" }}
          >
            {tidyGeneratedCopy(analysis.experiment.instruction)}
          </p>
        ) : null}
      </div>
    );
  }

  const current = attemptFromAnalysis(analysis);
  const prior = analysis.priorAttempt ?? null;

  if (current) {
    return (
      <div>
        {prior?.sections?.length ? (
          <>
            <p
              className="text-[0.6875rem] font-semibold tracking-[0.1em] uppercase"
              style={{ color: "var(--foreground-muted)" }}
            >
              First response
            </p>
            <AdaptiveFeedback
              sections={prior.sections}
              evidence={prior.evidence}
              experiment={prior.experiment}
              speakingInsights={prior.speakingInsights}
              accentColor={accentColor}
            />
            <p
              className="mt-8 text-[0.6875rem] font-semibold tracking-[0.1em] uppercase"
              style={{ color: "var(--foreground-muted)" }}
            >
              Second response
            </p>
          </>
        ) : null}
        <AdaptiveFeedback
          sections={current.sections}
          evidence={current.evidence}
          experiment={current.experiment}
          speakingInsights={current.speakingInsights}
          accentColor={accentColor}
        />
        {showComparison &&
        (analysis.comparison || analysis.comparisonObservation) ? (
          <ComparisonSections
            comparison={analysis.comparison}
            raw={analysis.comparisonObservation}
            accentColor={accentColor}
          />
        ) : null}
      </div>
    );
  }

  const contentSection = analysis.content ?? analysis.observation;
  const hasAnyContent =
    analysis.strength ||
    contentSection ||
    analysis.delivery ||
    (analysis.evidence && analysis.evidence.length > 0) ||
    analysis.experiment ||
    (showComparison && analysis.comparisonObservation);

  if (!hasAnyContent) {
    return (
      <p
        className="text-[0.9375rem] leading-relaxed"
        style={{ color: "var(--foreground-muted)" }}
      >
        Feedback isn’t available for this session yet.
      </p>
    );
  }

  return (
    <div>
      {analysis.strength ? (
        <Section title="What worked">
          <p
            className="font-[family-name:var(--font-fraunces)] text-lg leading-snug"
            style={{
              color: "var(--foreground)",
              fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 500',
            }}
          >
            {tidyGeneratedCopy(analysis.strength.title)}
          </p>
          <p
            className="mt-2 text-[0.9375rem] leading-relaxed"
            style={{ color: "var(--foreground)" }}
          >
            {tidyGeneratedCopy(analysis.strength.description)}
          </p>
        </Section>
      ) : null}

      {contentSection ? (
        <Section title="What you said">
          {tidyGeneratedCopy(contentSection.title).toLowerCase() !==
          "what you said" ? (
            <p
              className="font-[family-name:var(--font-fraunces)] text-lg leading-snug"
              style={{
                color: "var(--foreground)",
                fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 500',
              }}
            >
              {tidyGeneratedCopy(contentSection.title)}
            </p>
          ) : null}
          <p
            className="mt-2 text-[0.9375rem] leading-relaxed"
            style={{ color: "var(--foreground)" }}
          >
            {tidyGeneratedCopy(contentSection.description)}
          </p>
          {analysis.evidence && analysis.evidence.length > 0 ? (
            <QuoteList evidence={analysis.evidence} accentColor={accentColor} />
          ) : null}
        </Section>
      ) : null}

      {analysis.delivery ? (
        <Section title="How you said it">
          <p
            className="mt-2 text-[0.9375rem] leading-relaxed"
            style={{ color: "var(--foreground)" }}
          >
            {tidyGeneratedCopy(analysis.delivery.description)}
          </p>
        </Section>
      ) : null}

      {analysis.experiment ? (
        <Section title="Your next experiment">
          <p
            className="mt-2 text-[0.9375rem] leading-relaxed"
            style={{ color: "var(--foreground)" }}
          >
            {tidyGeneratedCopy(analysis.experiment.instruction)}
          </p>
        </Section>
      ) : null}

      {showComparison &&
      (analysis.comparison || analysis.comparisonObservation) ? (
        <ComparisonSections
          comparison={analysis.comparison}
          raw={analysis.comparisonObservation}
          accentColor={accentColor}
        />
      ) : null}
    </div>
  );
}
