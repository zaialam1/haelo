/**
 * Retake comparison stored in session_analyses.comparison_observation.
 * New comparisons are JSON. Older rows may still be a single paragraph.
 */

export type ComparisonFeedback = {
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
      const whatChanged = asTrimmedString(
        parsed.whatChanged ?? parsed.what_changed,
      );
      const whatWorked = asTrimmedString(
        parsed.whatWorked ?? parsed.what_worked,
      );
      const keepPracticing = asTrimmedString(
        parsed.keepPracticing ?? parsed.keep_practicing,
      );
      if (whatChanged || whatWorked || keepPracticing) {
        return { whatChanged, whatWorked, keepPracticing };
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
    comparison.whatChanged || comparison.whatWorked || comparison.keepPracticing,
  );
}
