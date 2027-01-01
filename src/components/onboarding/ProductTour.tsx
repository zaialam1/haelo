"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { trackEvent } from "@/lib/analytics/track";
import { getVoicePlanetById, VOICE_PLANETS, type VoicePlanetId } from "@/lib/home/voicePlanets";
import {
  clearTourSession,
  parseTourState,
  readTourSnapshot,
  readTourState,
  startTourSession,
  subscribeTour,
  tourCoveredMilestones,
  tourRoute,
  tourStateForPath,
  tourSteps,
  writeTourState,
  type ProductTourState,
  type ProductTourStepId,
} from "@/lib/onboarding/productTour";
import { completeProductTourAction } from "@/lib/preferences/actions";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]";
const PRIMARY = `inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--violet)] px-5 text-sm font-semibold text-[var(--on-violet)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS}`;
const QUIET = `min-h-11 rounded-full px-3 text-sm font-semibold text-[var(--violet)] hover:opacity-80 ${FOCUS}`;

const PURPOSE: Record<VoicePlanetId, string> = {
  express: "Say what you think and feel",
  stand: "Speak up and set boundaries",
  connect: "Start conversations, make friends",
  explore: "Get to know yourself",
};

const TARGETS: Partial<Record<ProductTourStepId, string>> = {
  practice: "planet-question",
  retry: "planet-question",
  journey: "nav-journey",
};

const ICONS: Record<ProductTourStepId, string> = {
  planet: "◎",
  practice: "❝",
  retry: "↻",
  journey: "✧",
};

const target = (id: string) => document.querySelector<HTMLElement>(`[data-tour="${id}"]`);

function highlightFor(state: ProductTourState): string | null {
  if (state.step === "planet") return state.planet ? `planet-${state.planet}` : null;
  return TARGETS[state.step] ?? null;
}

export function ProductTour({ autoStart = false }: { autoStart?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const raw = useSyncExternalStore(subscribeTour, readTourSnapshot, () => null);
  const state = useMemo(() => parseTourState(raw), [raw]);
  const [triedNewQuestion, setTriedNewQuestion] = useState(false);
  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const finishing = useRef(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!autoStart || readTourState() || finishing.current) return;
    startTourSession();
    trackEvent("onboarding_started");
  }, [autoStart]);

  // Keep the step the tour just chose until that page actually opens.
  // Otherwise /stand would rewrite a Journey step back to practice mid-navigation.
  if (pendingPath && pathname === pendingPath) {
    setPendingPath(null);
  }
  const navigatingToTourRoute = Boolean(
    pendingPath && pathname !== pendingPath,
  );
  const adapted = state
    ? navigatingToTourRoute
      ? state
      : tourStateForPath(state, pathname)
    : null;
  const onRoute = Boolean(adapted);
  const step = adapted?.step;
  const highlight = adapted ? highlightFor(adapted) : null;

  useEffect(() => {
    if (!state || !adapted || navigatingToTourRoute) return;
    if (adapted.step === state.step && adapted.planet === state.planet) return;
    writeTourState(adapted);
  }, [adapted, navigatingToTourRoute, state]);

  useEffect(() => {
    if (!step || !onRoute) return;
    cardRef.current?.focus({ preventScroll: true });
    document.body.dataset.tourStep = step;
    // Keep the planets clear of the card, whatever its height.
    const card = cardRef.current;
    const observer = new ResizeObserver(() => {
      if (card) document.body.style.setProperty("--tour-space", `${window.innerHeight - card.getBoundingClientRect().top + 8}px`);
    });
    if (card) observer.observe(card);
    return () => {
      observer.disconnect();
      document.body.style.removeProperty("--tour-space");
      delete document.body.dataset.tourStep;
    };
  }, [step, onRoute]);

  useEffect(() => {
    if (!highlight || !onRoute) return;
    const el = target(highlight);
    if (!el) return;
    el.dataset.tourActive = "true";
    if (step === "practice" || step === "retry") {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
    }
    return () => {
      delete el.dataset.tourActive;
    };
  }, [highlight, onRoute, step]);

  function finish(completed: boolean, navigating: boolean | string = false) {
    if (finishing.current || !state) return;
    finishing.current = true;
    const covered = completed ? tourCoveredMilestones(adapted?.step ?? state.step) : [];
    clearTourSession();
    trackEvent("onboarding_milestone_reached");
    void completeProductTourAction(covered)
      .catch(() => {})
      .finally(() => {
        if (typeof navigating === "string") {
          setPendingPath(navigating);
          router.push(navigating);
        } else if (!navigating) router.refresh();
      });
  }

  // Let people use the real controls on the page while the tour is open.
  useEffect(() => {
    if (!adapted || !onRoute) return;
    const onClick = (event: MouseEvent) => {
      const el = event.target instanceof Element ? event.target : null;
      if (!el || cardRef.current?.contains(el)) return;
      const orb = el.closest<HTMLElement>('[data-tour^="planet-"]');
      const planet = getVoicePlanetById(orb?.dataset.tour?.slice(7) ?? "");
      if (adapted.step === "planet") {
        if (!planet) return;
        event.preventDefault();
        event.stopPropagation();
        writeTourState({ ...adapted, planet: planet.id });
      } else if (adapted.step === "practice" || adapted.step === "retry") {
        if (el.closest("[data-tour-refresh]")) setTriedNewQuestion(true);
        if (el.closest("[data-tour-start]")) finish(true, true);
      } else if (adapted.step === "journey") {
        if (el.closest('a[href="/home"]')) finish(true, true);
      } else if (el.closest('a[href]:not([href="/home"])')) {
        finish(true, true);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (document.querySelector('.home-utility-btn[aria-expanded="true"]')) return;
      finish(false);
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("keydown", onKey, true);
    };
  });

  if (!adapted || !onRoute) return null;

  const steps = tourSteps();
  const index = steps.indexOf(adapted.step);
  const isLast = index === steps.length - 1;
  const planet = adapted.planet ? getVoicePlanetById(adapted.planet) : undefined;

  function go(offset: number) {
    if (!adapted) return;
    const next = steps[index + offset];
    if (!next) {
      finish(true);
      return;
    }
    writeTourState({ ...adapted, step: next });
    const nextRoute = tourRoute({ ...adapted, step: next });
    if (nextRoute !== pathname) {
      setPendingPath(nextRoute);
      router.push(nextRoute);
    }
  }

  const copy: Record<ProductTourStepId, { title: string; body: string }> = {
    planet: {
      title: "Your Universe",
      body: "Four planets, each for a different kind of practice. Pick one to look inside.",
    },
    practice: {
      title: "Practice questions",
      body: triedNewQuestion
        ? "Swapped. Tap Start practice whenever one looks good, or keep going."
        : "One question you answer out loud. Tap New question to swap it, or Start practice to answer.",
    },
    retry: {
      title: "Try again",
      body: "After you get feedback, you can tap Try again and answer the same question another way.",
    },
    journey: {
      title: "Your Journey",
      body: "Each question you finish adds a star here. Tap one to hear your answer and read the feedback.",
    },
  };
  const current = copy[adapted.step];

  return (
    <div
      ref={cardRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="false"
      aria-labelledby="product-tour-title"
      aria-describedby="product-tour-body"
      className={`tour-card fixed inset-x-0 z-[79] mx-auto w-full max-w-md px-3 outline-none ${
        adapted.step === "journey" ? "bottom-24" : "bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:bottom-6"
      } ${adapted.step === "planet" ? "sm:max-w-lg" : ""}`}
    >
      <div
        className="max-h-[70dvh] overflow-y-auto rounded-3xl border px-4 pb-3 pt-2 shadow-[var(--shadow-soft)] sm:px-5 sm:pb-4"
        style={{
          background: "linear-gradient(165deg, color-mix(in srgb, var(--violet) 12%, var(--surface)), var(--surface) 55%)",
          borderColor: "color-mix(in srgb, var(--gold) 45%, var(--surface-border))",
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <p className="shrink-0 text-xs font-semibold" style={{ color: "var(--violet)" }}>
            Step {index + 1} of {steps.length}
          </p>
          <div className="flex flex-1 gap-1" aria-hidden="true">
            {steps.map((id, i) => (
              <span
                key={id}
                className="h-1 flex-1 rounded-full transition-colors"
                style={{ background: i <= index ? "var(--violet)" : "var(--surface-border)" }}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => finish(false)}
            className={`-mr-2 min-h-11 shrink-0 rounded-full px-2 text-sm font-medium hover:opacity-70 ${FOCUS}`}
            style={{ color: "var(--foreground-muted)" }}
          >
            Skip tour
          </button>
        </div>

        <div key={adapted.step} className="motion-safe:animate-[reveal-rise_0.35s_ease-out]">
          <h2
            id="product-tour-title"
            className="flex items-center gap-2.5 font-[family-name:var(--font-fraunces)] text-xl leading-snug"
            style={{ fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550' }}
          >
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-full font-sans text-base"
              style={{ background: "color-mix(in srgb, var(--gold) 40%, var(--surface))", color: "var(--violet)" }}
            >
              {ICONS[adapted.step]}
            </span>
            {current.title}
          </h2>
          <p id="product-tour-body" aria-live="polite" className="mt-1.5 text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
            {current.body}
          </p>

          {adapted.step === "planet" ? (
            <div role="group" aria-label="Planets" className="mt-3 grid grid-cols-2 gap-2">
              {VOICE_PLANETS.map((option) => {
                const selected = option.id === adapted.planet;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => writeTourState({ ...adapted, planet: option.id })}
                    className={`flex flex-col items-start rounded-2xl border-2 px-3 py-2 text-left transition-colors ${FOCUS}`}
                    style={{
                      borderColor: selected ? "var(--violet)" : "var(--surface-border)",
                      background: selected ? "color-mix(in srgb, var(--violet) 14%, var(--surface))" : "var(--surface)",
                      color: "var(--foreground)",
                    }}
                  >
                    <span className="flex items-center gap-1.5 text-sm font-semibold">
                      <span className="size-2.5 rounded-full" style={{ background: option.color }} aria-hidden="true" />
                      {option.label}
                    </span>
                    <span className="text-xs leading-snug" style={{ color: "var(--foreground-muted)" }}>
                      {PURPOSE[option.id]}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        <div className="mt-3 flex items-center justify-between gap-3">
          {index > 0 ? (
            <button type="button" onClick={() => go(-1)} className={`-ml-3 ${QUIET}`}>Back</button>
          ) : (
            <span />
          )}
          {isLast ? (
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => go(1)} className={QUIET}>Done</button>
              <button type="button" onClick={() => finish(true, `/${adapted.planet ?? "express"}`)} className={PRIMARY}>
                Go practice
              </button>
            </div>
          ) : (
            <button type="button" disabled={adapted.step === "planet" && !planet} onClick={() => go(1)} className={PRIMARY}>
              {adapted.step === "planet" && planet ? `Go to ${planet.label}` : "Next"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
