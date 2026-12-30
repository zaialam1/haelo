"use client";

import { tidyGeneratedCopy } from "@/lib/ai/brandVoice";
import {
  hasStructuredMyVoiceSpeakingInsights,
} from "@/lib/myVoice/speakingInsights";
import type { MyVoiceSpeakingInsights } from "@/lib/myVoice/types";
import {
  hasStructuredSpeakingInsights,
  SPEAKING_INSIGHT_LABELS,
  speakingInsightAreas,
} from "@/lib/sessions/speakingInsights";
import type {
  SpeakingInsightAreaKey,
  SpeakingInsights,
} from "@/lib/sessions/types";
import { SPEAKING_INSIGHT_AREAS } from "@/lib/sessions/types";

const AREA_ACCENT: Record<SpeakingInsightAreaKey, string> = {
  pacing: "var(--violet)",
  tone: "var(--rose)",
  phrasing: "var(--gold)",
  structure: "#6b9bc7",
};

function AreaBlock({
  label,
  body,
  accent,
}: {
  label: string;
  body: string;
  accent: string;
}) {
  return (
    <section
      className="mt-3 rounded-2xl px-4 py-3"
      style={{
        background: `color-mix(in srgb, ${accent} 8%, var(--surface))`,
        border: "1px solid var(--hairline)",
        borderLeft: `3px solid color-mix(in srgb, ${accent} 70%, var(--hairline))`,
      }}
    >
      <p
        className="text-[0.6875rem] font-semibold tracking-[0.1em] uppercase"
        style={{ color: "var(--foreground-muted)" }}
      >
        {label}
      </p>
      <p
        className="mt-2 text-[0.9375rem] leading-relaxed"
        style={{ color: "var(--foreground)" }}
      >
        {tidyGeneratedCopy(body)}
      </p>
    </section>
  );
}

function myVoiceAreas(insights: MyVoiceSpeakingInsights) {
  if (!hasStructuredMyVoiceSpeakingInsights(insights)) return [];
  return SPEAKING_INSIGHT_AREAS.flatMap((key) => {
    const body = insights[key]?.trim();
    return body
      ? [{ key, label: SPEAKING_INSIGHT_LABELS[key], body }]
      : [];
  });
}

export function SpeakingInsightsPanel({
  insights,
  size = "session",
}: {
  insights: SpeakingInsights | MyVoiceSpeakingInsights | null | undefined;
  size?: "session" | "myVoice";
}) {
  if (!insights) return null;

  const sessionInsights =
    typeof insights === "object" && "body" in insights
      ? (insights as SpeakingInsights)
      : null;
  const areas = sessionInsights && hasStructuredSpeakingInsights(sessionInsights)
    ? speakingInsightAreas(sessionInsights)
    : myVoiceAreas(insights as MyVoiceSpeakingInsights);

  const legacyBody =
    typeof insights === "string"
      ? insights.trim()
      : areas.length === 0
        ? sessionInsights?.body?.trim() ?? ""
        : "";

  if (areas.length === 0 && !legacyBody) return null;

  const bodyClass =
    size === "myVoice"
      ? "mt-1 text-base leading-relaxed sm:text-lg"
      : "mt-2 text-[0.9375rem] leading-relaxed";

  return (
    <details className="mt-6">
      <summary
        className="w-fit cursor-pointer rounded-md py-3.5 pr-3 text-[0.6875rem] font-semibold tracking-[0.1em] uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
        style={{ color: "var(--foreground-muted)" }}
      >
        Speaking insights
      </summary>
      {areas.length > 0 ? (
        <div className="mt-1">
          {areas.map((area) => (
            <AreaBlock
              key={area.key}
              label={area.label}
              body={area.body}
              accent={AREA_ACCENT[area.key]}
            />
          ))}
        </div>
      ) : (
        <p className={bodyClass} style={{ color: "var(--foreground)" }}>
          {tidyGeneratedCopy(legacyBody)}
        </p>
      )}
    </details>
  );
}
