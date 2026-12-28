"use client";

import type { ReactNode } from "react";
import { tidyGeneratedCopy } from "@/lib/ai/brandVoice";
import { repairSpacingAndPunctuation } from "@/lib/text/repairPunctuation";
import { ComparisonSections } from "@/components/session/ComparisonSections";
import { HaloProcessing } from "@/components/ui/HaloProcessing";
import type { AnalysisStatus, SessionAnalysis } from "@/lib/sessions/types";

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
  // Prefer the analysis row when it has real content; otherwise fall back to
  // the denormalized session status so a failed write cannot leave the UI
  // stuck on "looking…" forever.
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

  if (analysis.safetyFlag) {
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
            <ul className="mt-4 space-y-2" aria-label="Lines from your recording">
              {analysis.evidence
                .filter((item) => item.text.trim().split(/\s+/).length >= 2)
                .map((item, index) => (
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
          ) : null}
        </Section>
      ) : analysis.evidence && analysis.evidence.length > 0 ? (
        <Section title="What you said">
          <ul className="space-y-2" aria-label="Lines from your recording">
            {analysis.evidence
              .filter((item) => item.text.trim().split(/\s+/).length >= 2)
              .map((item, index) => (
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
        </Section>
      ) : null}

      {analysis.delivery ? (
        <Section title="How you said it">
          <p
            className="font-[family-name:var(--font-fraunces)] text-lg leading-snug"
            style={{
              color: "var(--foreground)",
              fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 500',
            }}
          >
            {tidyGeneratedCopy(analysis.delivery.title)}
          </p>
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
            className="font-[family-name:var(--font-fraunces)] text-lg leading-snug"
            style={{
              color: "var(--foreground)",
              fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 500',
            }}
          >
            {tidyGeneratedCopy(analysis.experiment.title)}
          </p>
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
