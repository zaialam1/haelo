"use client";

import { tidyGeneratedCopy } from "@/lib/ai/brandVoice";
import {
  comparisonHasContent,
  parseComparisonFeedback,
  type ComparisonFeedback,
} from "@/lib/sessions/comparison";

type ComparisonSectionsProps = {
  comparison?: ComparisonFeedback | null;
  raw?: string | null;
  accentColor?: string;
};

function Section({
  title,
  body,
  accentColor,
}: {
  title: string;
  body: string;
  accentColor: string;
}) {
  if (!body.trim()) return null;
  return (
    <div className="mt-6">
      <p
        className="text-[0.6875rem] font-semibold tracking-[0.1em] uppercase"
        style={{ color: accentColor }}
      >
        {title}
      </p>
      <p
        className="mt-2 text-[0.9375rem] leading-relaxed"
        style={{ color: "var(--foreground)" }}
      >
        {tidyGeneratedCopy(body)}
      </p>
    </div>
  );
}

export function ComparisonSections({
  comparison,
  raw,
  accentColor = "var(--violet)",
}: ComparisonSectionsProps) {
  const parsed = comparison ?? parseComparisonFeedback(raw);
  if (!comparisonHasContent(parsed) || !parsed) return null;

  return (
    <div>
      <Section
        title="What changed"
        body={parsed.whatChanged}
        accentColor={accentColor}
      />
      <Section
        title="What worked"
        body={parsed.whatWorked}
        accentColor={accentColor}
      />
      <Section
        title="What to keep practicing"
        body={parsed.keepPracticing}
        accentColor={accentColor}
      />
    </div>
  );
}
