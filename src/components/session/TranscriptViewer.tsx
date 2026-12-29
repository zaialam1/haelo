"use client";

import { useState } from "react";
import {
  cleanTranscriptForDisplay,
  formatTranscriptForDisplay,
} from "@/lib/sessions/formatTranscript";
import type { TranscriptStatus } from "@/lib/sessions/types";

export type TranscriptViewerProps = {
  transcript: string | null | undefined;
  status: TranscriptStatus | null | undefined;
  className?: string;
  /** Compact height for inline expand; full for dedicated panels. */
  maxHeightClassName?: string;
};

function statusMessage(status: TranscriptStatus | null | undefined): string {
  switch (status) {
    case "pending":
    case "not_started":
      return "Preparing your transcript…";
    case "unavailable":
      return "This recording doesn’t have a transcript.";
    case "failed":
      return "Couldn’t make a transcript for this recording.";
    case "ready":
      return "";
    default:
      return "No transcript yet.";
  }
}

export function TranscriptViewer({
  transcript,
  status,
  className,
  maxHeightClassName = "max-h-48",
}: TranscriptViewerProps) {
  const rawText = transcript?.trim() ?? "";
  const originalText = formatTranscriptForDisplay(rawText);
  const cleanedText = cleanTranscriptForDisplay(rawText);
  const canToggle = Boolean(originalText && cleanedText && originalText !== cleanedText);
  const [showOriginal, setShowOriginal] = useState(false);
  const readyText = showOriginal || !canToggle ? originalText : cleanedText;
  const isReady =
    (status === "ready" || status === "pending") && rawText.length > 0;

  if (isReady) {
    return (
      <div className={className}>
        {canToggle ? (
          <div className="mb-3 flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={!showOriginal}
              onClick={() => setShowOriginal(false)}
              className="inline-flex min-h-11 items-center rounded-full px-4 py-2 text-sm font-semibold transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
              style={{
                background: !showOriginal
                  ? "color-mix(in srgb, var(--violet) 18%, var(--surface))"
                  : "color-mix(in srgb, var(--violet) 8%, transparent)",
                color: "var(--foreground)",
              }}
            >
              Cleaned
            </button>
            <button
              type="button"
              aria-pressed={showOriginal}
              onClick={() => setShowOriginal(true)}
              className="inline-flex min-h-11 items-center rounded-full px-4 py-2 text-sm font-semibold transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
              style={{
                background: showOriginal
                  ? "color-mix(in srgb, var(--violet) 18%, var(--surface))"
                  : "color-mix(in srgb, var(--violet) 8%, transparent)",
                color: "var(--foreground)",
              }}
            >
              Original
            </button>
          </div>
        ) : null}
        <div
          className={`overflow-y-auto rounded-2xl px-4 py-3 ${maxHeightClassName}`}
          style={{
            background: "color-mix(in srgb, var(--violet) 6%, var(--surface))",
            border: "1px solid var(--hairline)",
          }}
        >
          <p
            className="whitespace-pre-wrap text-[0.9375rem] leading-relaxed"
            style={{ color: "var(--foreground)" }}
          >
            {readyText}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl px-4 py-3 ${className ?? ""}`}
      style={{
        background: "color-mix(in srgb, var(--violet) 5%, transparent)",
        border: "1px solid var(--hairline)",
      }}
      aria-live="polite"
    >
      <p
        className="text-[0.9375rem] leading-relaxed"
        style={{ color: "var(--foreground-muted)" }}
      >
        {statusMessage(status)}
      </p>
    </div>
  );
}
