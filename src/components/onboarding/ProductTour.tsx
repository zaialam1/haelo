"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { trackEvent } from "@/lib/analytics/track";
import { getVoicePlanetById, VOICE_PLANETS } from "@/lib/home/voicePlanets";
import {
  clearTourSession,
  parseTourState,
  readTourSnapshot,
  readTourState,
  startTourSession,
  subscribeTour,
  tourCoveredMilestones,
  tourRoute,
  TOUR_STEPS,
  writeTourState,
  type ProductTourState,
} from "@/lib/onboarding/productTour";
import { completeProductTourAction } from "@/lib/preferences/actions";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]";

function highlightFor(state: ProductTourState): string | null {
  if (state.step === "planet") return state.planet ? `planet-${state.planet}` : null;
  if (state.step === "practice") return "planet-question";
  if (state.step === "scenarios") return "planet-scenarios-heading";
  if (state.step === "journey") return "nav-journey";
  return null;
}

export function ProductTour({ autoStart = false }: { autoStart?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const raw = useSyncExternalStore(subscribeTour, readTourSnapshot, () => null);
  const state = useMemo(() => parseTourState(raw), [raw]);
  const [triedNewQuestion, setTriedNewQuestion] = useState(false);
  const finishing = useRef(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!autoStart || readTourState() || finishing.current) return;
    startTourSession();
    trackEvent("onboarding_started");
  }, [autoStart]);

  const route = state ? tourRoute(state) : null;
  const onRoute = route === pathname;
  const step = state?.step;
  const highlight = state ? highlightFor(state) : null;

  useEffect(() => {
    if (route && !onRoute) router.push(route);
  }, [route, onRoute, router]);

  useEffect(() => {
    if (!step || !onRoute) return;
    cardRef.current?.focus({ preventScroll: true });
    document.body.dataset.tourStep = step;
    return () => {
      delete document.body.dataset.tourStep;
    };
  }, [step, onRoute]);

  useEffect(() => {
    if (!highlight || !onRoute) return;
    const el = document.querySelector<HTMLElement>(`[data-tour="${highlight}"]`);
    if (!el) return;
    el.dataset.tourActive = "true";
    if (step === "practice" || step === "scenarios") {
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
    const covered = completed ? tourCoveredMilestones(state.step) : [];
    clearTourSession();
    trackEvent("onboarding_milestone_reached");
    void completeProductTourAction(covered)
      .catch(() => {})
      .finally(() => {
        if (typeof navigating === "string") router.push(navigating);
        else if (!navigating) router.refresh();
      });
  }

  // Let people use the real controls on the page while the tour is open.
  useEffect(() => {
    if (!state || !onRoute) return;
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      if (state.step === "planet") {
        const orb = target.closest<HTMLElement>('[data-tour^="planet-"]');
        const planet = getVoicePlanetById(orb?.dataset.tour?.slice(7) ?? "");
        if (!planet) return;
        event.preventDefault();
        event.stopPropagation();
        writeTourState({ ...state, planet: planet.id });
      } else if (state.step === "practice") {
        if (target.closest("[data-tour-refresh]")) setTriedNewQuestion(true);
        if (target.closest("[data-tour-start]")) finish(true, true);
      } else if (state.step === "scenarios" && target.closest('a[href^="/orbits/"]')) {
        finish(true, true);
      } else if (state.step === "journey" && target.closest('a[href="/home"]')) {
        finish(true, true);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish(false);
    };
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKey);
    };
  });

  if (!state || !onRoute) return null;

  const steps = TOUR_STEPS;
  const index = steps.indexOf(state.step);
  const isLast = index === steps.length - 1;
  const planet = state.planet ? getVoicePlanetById(state.planet) : undefined;

  function go(offset: number) {
    if (!state) return;
    const next = steps[index + offset];
    if (!next) {
      finish(true);
      return;
    }
    const nextState = { ...state, step: next };
    writeTourState(nextState);
    const nextRoute = tourRoute(nextState);
    if (nextRoute !== pathname) router.push(nextRoute);
  }

  const copy = {
    planet: {
      title: "Pick a planet",
      body: planet
        ? `${planet.label}: ${planet.tagline}`
        : "Each one is a different kind of confidence practice.",
    },
    practice: {
      title: "Practice questions",
      body: triedNewQuestion
        ? "You can swap questions any time. Each one stands on its own."
        : "One question you answer out loud, then you’re done. Tap New question to try another.",
    },
    scenarios: {
      title: "Guided scenarios",
      body: "Six connected questions that build on each other around one real-life situation. You can stop and pick up later.",
    },
    journey: {
      title: "Your Journey",
      body: "Each question or scenario you finish adds a star here. Over time they show your progress. Tap one to revisit your answer and feedback.",
    },
  }[state.step];

  return (
    <div
      ref={cardRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="false"
      aria-labelledby="product-tour-title"
      aria-describedby="product-tour-body"
      className={`fixed inset-x-0 z-[80] mx-auto w-full max-w-md px-3 outline-none ${
        state.step === "journey"
          ? "bottom-24"
          : "bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:bottom-6"
      }`}
    >
      <div
        className="rounded-3xl border px-5 py-4 shadow-[var(--shadow-soft)]"
        style={{ background: "var(--surface)", borderColor: "var(--surface-border)" }}
      >
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-semibold" style={{ color: "var(--violet)" }}>
            Step {index + 1} of {steps.length}
          </p>
          <button
            type="button"
            onClick={() => finish(false)}
            className={`-mr-2 min-h-11 rounded-full px-3 text-sm font-medium hover:opacity-70 ${FOCUS}`}
            style={{ color: "var(--foreground-muted)" }}
          >
            Skip tour
          </button>
        </div>

        <h2
          id="product-tour-title"
          className="font-[family-name:var(--font-fraunces)] text-xl leading-snug"
          style={{ fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1, "wght" 550' }}
        >
          {copy.title}
        </h2>
        <p
          id="product-tour-body"
          aria-live="polite"
          className="mt-1 text-sm leading-relaxed"
          style={{ color: "var(--foreground-muted)" }}
        >
          {copy.body}
        </p>

        {state.step === "planet" ? (
          <div role="group" aria-label="Planets" className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {VOICE_PLANETS.map((option) => {
              const selected = option.id === state.planet;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => writeTourState({ ...state, planet: option.id })}
                  className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border-2 px-2 text-sm font-semibold ${FOCUS}`}
                  style={{
                    borderColor: selected ? "var(--violet)" : "var(--surface-border)",
                    background: selected
                      ? "color-mix(in srgb, var(--violet) 14%, var(--surface))"
                      : "transparent",
                    color: "var(--foreground)",
                  }}
                >
                  <span className="size-2.5 rounded-full" style={{ background: option.color }} aria-hidden="true" />
                  {option.label}
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="mt-4 flex items-center justify-between gap-3">
          {index > 0 ? (
            <button
              type="button"
              onClick={() => go(-1)}
              className={`-ml-3 min-h-11 rounded-full px-3 text-sm font-semibold hover:opacity-80 ${FOCUS}`}
              style={{ color: "var(--violet)" }}
            >
              Back
            </button>
          ) : (
            <span />
          )}
          {isLast ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => go(1)}
                className={`min-h-11 rounded-full px-3 text-sm font-semibold hover:opacity-80 ${FOCUS}`}
                style={{ color: "var(--violet)" }}
              >
                Done
              </button>
              <button
                type="button"
                onClick={() => finish(true, `/${state.planet ?? "express"}`)}
                className={`inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--violet)] px-5 text-sm font-semibold text-[var(--on-violet)] hover:opacity-90 ${FOCUS}`}
              >
                Go practice
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={state.step === "planet" && !planet}
              onClick={() => go(1)}
              className={`inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--violet)] px-6 text-sm font-semibold text-[var(--on-violet)] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS}`}
            >
              {state.step === "planet" && planet ? `Go to ${planet.label}` : "Next"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
