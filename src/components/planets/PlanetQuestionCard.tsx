"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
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
  const [mobileCtaSlot, setMobileCtaSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 1023px)");
    const syncSlot = () => {
      setMobileCtaSlot(
        media.matches ? document.getElementById("planet-session-cta-slot") : null,
      );
    };
    syncSlot();
    media.addEventListener("change", syncSlot);
    return () => media.removeEventListener("change", syncSlot);
  }, []);

  const sessionHref = useMemo(() => {
    if (!promptId) return sessionBaseHref;
    return `${sessionBaseHref}?prompt=${encodeURIComponent(promptId)}`;
  }, [promptId, sessionBaseHref]);

  const sessionButton = (
    <TransitionLink
      href={sessionHref}
      variant="fade"
      accent={accent}
      data-sparkle=""
      className="inline-flex min-h-12 items-center justify-center rounded-full px-8 py-3 text-sm font-semibold tracking-wide transition-transform hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--gold)] sm:text-base"
      style={{
        background: "var(--violet)",
        color: "var(--on-violet)",
        boxShadow: `0 8px 28px color-mix(in srgb, var(--violet) 28%, transparent)`,
      }}
    >
      {sessionCta}
    </TransitionLink>
  );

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
      className="flex scroll-mt-24 scroll-mb-28 flex-col items-center text-center lg:items-start lg:text-left"
      aria-labelledby="try-this-heading"
    >
      <p
        className="text-[0.6875rem] font-semibold tracking-[0.16em] uppercase"
        style={{ color: "var(--violet)" }}
      >
        Next question
      </p>
      <h2 id="try-this-heading" className="sr-only">
        Next {planetLabel} question
      </h2>
      <div className="mt-4 flex max-w-lg items-start gap-2">
        <p
          className="min-w-0 flex-1 font-[family-name:var(--font-fraunces)] text-xl leading-snug sm:text-2xl lg:text-[1.65rem]"
          style={{
            color: "var(--foreground)",
            fontVariationSettings: '"opsz" 72, "SOFT" 35, "WONK" 0, "wght" 500',
          }}
        >
          &ldquo;{text}&rdquo;
        </p>
        <button
          type="button"
          onClick={() => void refreshQuestion()}
          disabled={busy}
          aria-label="Show another question"
          className="mt-0.5 inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-opacity hover:opacity-80 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
          style={{ color: "var(--foreground-muted)" }}
        >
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
        </button>
      </div>

      {busy ? (
        <p
          className="mt-2 inline-flex items-center gap-2 text-sm"
          style={{ color: "var(--foreground-muted)" }}
        >
          <HaloOrbit size={18} />
          Finding another…
        </p>
      ) : null}

      {error ? (
        <p className="mt-2 text-sm" style={{ color: "var(--rose-deep, #D478A0)" }} role="alert">
          {error}
        </p>
      ) : null}

      {mobileCtaSlot ? null : (
        <div className="planet-session-cta mt-8 flex w-full justify-center lg:justify-start sm:mt-9">
          {sessionButton}
        </div>
      )}
      {mobileCtaSlot
        ? createPortal(
            <div className="planet-session-cta flex w-full justify-center">
              {sessionButton}
            </div>,
            mobileCtaSlot,
          )
        : null}
    </section>
  );
}
