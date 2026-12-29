"use client";

import { useMemo, useState } from "react";
import { TransitionLink } from "@/components/transitions/TransitionLink";
import { HaloOrbit } from "@/components/ui/HaloOrbit";

type PlanetQuestionCardProps = {
  planet: string;
  planetLabel: string;
  initialPromptId: string | null;
  initialText: string;
  sessionBaseHref: string;
  sessionCta: string;
  accent: string;
};

function storageKey(planet: string): string {
  return `halo.planet.recentQuestions.${planet}`;
}

function readRecent(planet: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(storageKey(planet));
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}

function writeRecent(planet: string, ids: string[]) {
  try {
    window.sessionStorage.setItem(
      storageKey(planet),
      JSON.stringify(ids.slice(0, 8)),
    );
  } catch {
    // Ignore storage failures; refresh still works for this page view.
  }
}

export function PlanetQuestionCard({
  planet,
  planetLabel,
  initialPromptId,
  initialText,
  sessionBaseHref,
  sessionCta,
  accent,
}: PlanetQuestionCardProps) {
  const [promptId, setPromptId] = useState(initialPromptId);
  const [text, setText] = useState(initialText);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sessionHref = useMemo(() => {
    if (!promptId) return sessionBaseHref;
    return `${sessionBaseHref}?prompt=${encodeURIComponent(promptId)}`;
  }, [promptId, sessionBaseHref]);

  async function refreshQuestion() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const recent = [...new Set([promptId, ...readRecent(planet)].filter(Boolean))] as string[];
    try {
      const res = await fetch(
        `/api/planets/${planet}/question?exclude=${encodeURIComponent(recent.join(","))}`,
      );
      const body = (await res.json().catch(() => null)) as {
        id?: string;
        text?: string;
        error?: string;
      } | null;
      if (!res.ok || !body?.id || !body.text) {
        setError(body?.error || "Couldn’t load another question. Try again.");
        return;
      }
      setPromptId(body.id);
      setText(body.text);
      writeRecent(planet, [body.id, ...recent.filter((id) => id !== body.id)]);
    } catch {
      setError("Couldn’t load another question. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      data-tour="planet-question"
      className="mx-auto flex w-full max-w-xl scroll-mt-24 scroll-mb-28 flex-col rounded-[1.75rem] border-2 px-5 py-5 text-left sm:px-7 sm:py-7"
      style={{
        borderColor: `color-mix(in srgb, ${accent} 55%, var(--surface-border))`,
        background: "var(--surface)",
        boxShadow: `0 14px 40px color-mix(in srgb, ${accent} 20%, transparent)`,
      }}
      aria-labelledby="try-this-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="try-this-heading"
          className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold"
          style={{
            background: `color-mix(in srgb, ${accent} 22%, var(--surface))`,
            color: "var(--foreground)",
          }}
        >
          <span className="size-2 rounded-full" style={{ background: accent }} aria-hidden="true" />
          Practice question
          <span className="sr-only"> for {planetLabel}</span>
        </h2>
        <span className="text-xs font-medium" style={{ color: "var(--foreground-muted)" }}>
          1 question
        </span>
      </div>

      <p
        id="try-this-question"
        aria-live="polite"
        className={`mt-4 font-[family-name:var(--font-fraunces)] text-xl leading-snug transition-opacity sm:text-2xl ${busy ? "opacity-50" : ""}`}
        style={{
          color: "var(--foreground)",
          fontVariationSettings: '"opsz" 72, "SOFT" 35, "WONK" 0, "wght" 500',
        }}
      >
        &ldquo;{text}&rdquo;
      </p>

      {error ? (
        <p className="mt-3 text-sm font-medium" role="alert">
          {error}
        </p>
      ) : null}

      <div
        className="planet-session-cta mt-5 flex flex-col gap-2.5 border-t pt-5 sm:flex-row sm:items-center sm:gap-3"
        style={{ borderColor: "var(--hairline)" }}
      >
        <TransitionLink
          href={sessionHref}
          variant="fade"
          accent={accent}
          data-sparkle=""
          data-tour-start=""
          aria-describedby="try-this-question"
          className="inline-flex min-h-12 items-center justify-center rounded-full px-8 py-3 text-base font-semibold transition-transform hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
          style={{ background: "var(--violet)", color: "var(--on-violet)" }}
        >
          {sessionCta}
        </TransitionLink>
        <button
          type="button"
          data-tour-refresh=""
          onClick={() => void refreshQuestion()}
          disabled={busy}
          aria-busy={busy}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border px-5 py-3 text-sm font-semibold transition-opacity hover:opacity-80 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
          style={{ color: "var(--foreground)", borderColor: "var(--surface-border)" }}
        >
          {busy ? (
            <HaloOrbit size={16} />
          ) : (
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 12a9 9 0 1 1-2.6-6.3" />
              <path d="M21 3v6h-6" />
            </svg>
          )}
          New question
        </button>
      </div>
    </section>
  );
}
