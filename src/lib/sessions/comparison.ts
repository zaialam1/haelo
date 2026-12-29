/**
 * Retake comparison stored in session_analyses.comparison_observation.
 * New comparisons are a short blurb. Older rows may still use three sections
 * or a single paragraph.
 */

export type ComparisonFeedback = {
  blurb?: string;
  whatChanged: string;
  whatWorked: string;
  keepPracticing: string;
};

function asTrimmedString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function parseComparisonFeedback(
  raw: string | null | undefined,
): ComparisonFeedback | null {
  const value = raw?.trim() ?? "";
  if (!value) return null;

  if (value.startsWith("{")) {
    try {
      const parsed = JSON.parse(value) as Record<string, unknown>;
      const blurb = asTrimmedString(parsed.blurb ?? parsed.summary);
      const whatChanged = asTrimmedString(
        parsed.whatChanged ?? parsed.what_changed,
      );
      const whatWorked = asTrimmedString(
        parsed.whatWorked ?? parsed.what_worked,
      );
      const keepPracticing = asTrimmedString(
        parsed.keepPracticing ?? parsed.keep_practicing,
      );
      if (blurb || whatChanged || whatWorked || keepPracticing) {
        return {
          blurb: blurb || undefined,
          whatChanged: whatChanged || blurb,
          whatWorked,
          keepPracticing,
        };
      }
    } catch {
      // Fall through to legacy paragraph handling.
    }
  }

  return {
    whatChanged: value,
    whatWorked: "",
    keepPracticing: "",
  };
}

export function serializeComparisonFeedback(
  comparison: ComparisonFeedback,
): string {
  const blurb = comparison.blurb?.trim() ?? "";
  if (blurb) {
    return JSON.stringify({ blurb });
  }
  return JSON.stringify({
    whatChanged: comparison.whatChanged.trim(),
    whatWorked: comparison.whatWorked.trim(),
    keepPracticing: comparison.keepPracticing.trim(),
  });
}

export function comparisonHasContent(
  comparison: ComparisonFeedback | null | undefined,
): boolean {
  if (!comparison) return false;
  return Boolean(
    comparison.blurb ||
      comparison.whatChanged ||
      comparison.whatWorked ||
      comparison.keepPracticing,
  );
}

export function comparisonDisplayText(
  comparison: ComparisonFeedback | null | undefined,
): string {
  if (!comparison) return "";
  if (comparison.blurb?.trim()) return comparison.blurb.trim();
  return [comparison.whatChanged, comparison.whatWorked, comparison.keepPracticing]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" ");
}
