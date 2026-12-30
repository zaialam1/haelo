"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { STAR_PATH } from "@/components/celestial/StreakSky";
import { MilestoneBadge } from "@/components/milestones/MilestoneBadge";
import { TourDecorationPreview } from "@/components/onboarding/TourDecorationPreview";
import { trackEvent } from "@/lib/analytics/track";
import { STARDUST_FIRST_OF_DAY_BONUS, STARDUST_ORBIT_COMPLETE, STARDUST_SESSION } from "@/lib/cosmetics/config";
import { getVoicePlanetById, VOICE_PLANETS, type VoicePlanetId } from "@/lib/home/voicePlanets";
import { burstSparkles, centerOf } from "@/lib/motion/sparkle";
import { MY_VOICE_MIN_SESSIONS_FOR_SYNTHESIS } from "@/lib/myVoice/thresholds";
import {
  clearTourSession,
  parseTourState,
  readTourSnapshot,
  readTourState,
  startTourSession,
  subscribeTour,
  tourCoveredMilestones,
  tourRoute,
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
const TRY = `mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-[var(--violet)] px-4 text-sm font-semibold text-[var(--foreground)] hover:bg-[var(--violet-soft)] ${FOCUS}`;

const PURPOSE: Record<VoicePlanetId, string> = {
  express: "Say what you think and feel",
  stand: "Speak up and set boundaries",
  connect: "Start conversations, make friends",
  explore: "Get to know yourself",
};

const TARGETS: Partial<Record<ProductTourStepId, string>> = {
  practice: "planet-question",
  scenarios: "planet-scenarios-heading",
  journey: "nav-journey",
  voice: "my-voice",
  stardust: "stardust",
  store: "store",
  daily: "util-daily",
  streak: "util-streak",
  milestones: "util-milestones",
  notifications: "util-notifications",
  settings: "nav-settings",
};

const ICONS: Record<ProductTourStepId, string> = {
  planet: "◎", practice: "❝", scenarios: "⋯", journey: "✧", voice: "◉", stardust: "✦",
  store: "❖", daily: "?", streak: "★", milestones: "✪", notifications: "✧", settings: "⚙︎",
};

const target = (id: string) => document.querySelector<HTMLElement>(`[data-tour="${id}"]`);

function highlightFor(state: ProductTourState): string | null {
  if (state.step === "planet") return state.planet ? `planet-${state.planet}` : null;
  return TARGETS[state.step] ?? null;
}

function closePanels() {
  document.querySelector<HTMLElement>('.home-utility-btn[aria-expanded="true"]')?.click();
}

function Demo({ children }: { children: ReactNode }) {
  return (
    <div className="mt-3 rounded-2xl px-3 py-2.5" style={{ background: "var(--violet-soft)" }}>
      {children}
    </div>
  );
}

export function ProductTour({ autoStart = false }: { autoStart?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const raw = useSyncExternalStore(subscribeTour, readTourSnapshot, () => null);
  const state = useMemo(() => parseTourState(raw), [raw]);
  const [triedNewQuestion, setTriedNewQuestion] = useState(false);
  const [demo, setDemo] = useState(0);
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
      const el = event.target instanceof Element ? event.target : null;
      if (!el || cardRef.current?.contains(el)) return;
      const orb = el.closest<HTMLElement>('[data-tour^="planet-"]');
      const planet = getVoicePlanetById(orb?.dataset.tour?.slice(7) ?? "");
      if (state.step === "planet") {
        if (!planet) return;
        event.preventDefault();
        event.stopPropagation();
        writeTourState({ ...state, planet: planet.id });
      } else if (state.step === "practice") {
        if (el.closest("[data-tour-refresh]")) setTriedNewQuestion(true);
        if (el.closest("[data-tour-start]")) finish(true, true);
      } else if (state.step === "scenarios") {
        if (el.closest('a[href^="/orbits/"]')) finish(true, true);
      } else if (state.step === "journey") {
        if (el.closest('a[href="/home"]')) finish(true, true);
      } else if (el.closest('[data-tour="my-voice"], [data-tour="stardust"], [data-tour="util-milestones"]')) {
        // These play a preview in the card.
        event.preventDefault();
        event.stopPropagation();
        setDemo((n) => n + 1);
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

  if (!state || !onRoute) return null;

  const steps = tourSteps();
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
    closePanels();
    setDemo(0);
    const nextState = { ...state, step: next };
    writeTourState(nextState);
    const nextRoute = tourRoute(nextState);
    if (nextRoute !== pathname) router.push(nextRoute);
  }

  function tryIt(el: HTMLElement) {
    setDemo((n) => n + 1);
    burstSparkles(centerOf(el), { count: 8, reach: 44 });
  }

  const copy: Record<ProductTourStepId, { title: string; body: string }> = {
    planet: {
      title: "Your Universe",
      body: "Four planets, each for a different kind of practice. Pick one to look inside.",
    },
    practice: {
      title: "Practice questions",
      body: triedNewQuestion
        ? "Swapped. Tap Start practice whenever one looks good, or keep touring."
        : "One question you answer out loud. Tap New question to swap it, or Start practice to answer.",
    },
    scenarios: {
      title: "Guided scenarios",
      body: "Six connected questions that build on each other around one real-life situation. You can stop and pick up later.",
    },
    journey: {
      title: "Your Journey",
      body: "Each question or scenario you finish adds a star here. Tap one to revisit your answer and feedback and see how you’ve grown.",
    },
    voice: {
      title: "My Voice",
      body: `After ${MY_VOICE_MIN_SESSIONS_FOR_SYNTHESIS} sessions, Halo looks across your answers for patterns and suggests something to try next.`,
    },
    stardust: {
      title: "Stardust",
      body: "You earn Stardust by practicing. Your balance lives up here.",
    },
    store: {
      title: "Decorate",
      body: "Make your Universe yours. Earn Stardust by practicing, then use it to unlock decorations for your planets.",
    },
    daily: {
      title: "Daily question",
      body: "A new question every day. Tap the question mark to open it, then Answer.",
    },
    streak: {
      title: "Streaks",
      body: "Each day in a row you practice adds a star to your sky. Tap the star counter to see your week.",
    },
    milestones: {
      title: "Milestones",
      body: "Celebrate your progress as you build confidence. Unlock milestones through practice, reflection, and exploring your Universe.",
    },
    notifications: {
      title: "Notifications",
      body: "Rewards, milestones, and updates show up behind the sparkle icon.",
    },
    settings: {
      title: "Settings",
      body: "The gear holds your account, privacy preferences, and Replay tour.",
    },
  };
  const current = copy[state.step];
  const samples = [["first_session", "First session"], ["first_all_planets", "All four planets"], ["first_orbit", "First scenario"]] as const;
  const samplesOpen = demo > samples.length ? 1 : demo;
  const streakShown = Math.min(demo, 7) || 1;

  return (
    <div
      ref={cardRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="false"
      aria-labelledby="product-tour-title"
      aria-describedby="product-tour-body"
      className={`tour-card fixed inset-x-0 z-[79] mx-auto w-full max-w-md px-3 outline-none ${
        state.step === "journey" ? "bottom-24" : "bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:bottom-6"
      } ${state.step === "planet" ? "sm:max-w-lg" : ""}`}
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

        <div key={state.step} className="motion-safe:animate-[reveal-rise_0.35s_ease-out]">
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
              {ICONS[state.step]}
            </span>
            {current.title}
          </h2>
          <p id="product-tour-body" aria-live="polite" className="mt-1.5 text-sm leading-relaxed" style={{ color: "var(--foreground-muted)" }}>
            {current.body}
          </p>

          {state.step === "planet" ? (
            <div role="group" aria-label="Planets" className="mt-3 grid grid-cols-2 gap-2">
              {VOICE_PLANETS.map((option) => {
                const selected = option.id === state.planet;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => writeTourState({ ...state, planet: option.id })}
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

          {state.step === "voice" ? (
            demo ? (
              <Demo>
                <svg viewBox="0 0 240 44" className="h-11 w-full" aria-hidden="true">
                  <polyline points="20,32 70,14 120,28 170,10 220,26" fill="none" stroke="var(--violet)" strokeWidth="2" strokeDasharray="4 4" />
                  {[[20, 32], [70, 14], [120, 28], [170, 10], [220, 26]].map(([x, y], i) => (
                    <path key={x} d={STAR_PATH} transform={`translate(${x} ${y}) scale(0.8)`} fill={i % 2 ? "var(--rose)" : "var(--gold)"} />
                  ))}
                </svg>
                <p className="text-center text-xs" role="status">Separate answers connect into patterns over time.</p>
              </Demo>
            ) : (
              <button type="button" className={TRY} onClick={(e) => tryIt(e.currentTarget)}>See how it works</button>
            )
          ) : null}

          {state.step === "stardust" ? (
            <Demo>
              <ul className="grid grid-cols-3 gap-2 text-center text-xs" style={{ color: "var(--foreground-muted)" }}>
                {[
                  [STARDUST_SESSION, "Per session"],
                  [STARDUST_FIRST_OF_DAY_BONUS, "Daily bonus"],
                  [STARDUST_ORBIT_COMPLETE, "Per scenario"],
                ].map(([amount, label]) => (
                  <li key={label}>
                    <span className="block text-base font-semibold" style={{ color: "var(--foreground)" }}>
                      <span aria-hidden="true" style={{ color: "var(--violet)" }}>✦ </span>+{amount}
                    </span>
                    {label}
                  </li>
                ))}
              </ul>
            </Demo>
          ) : null}

          {state.step === "store" ? <TourDecorationPreview planet={state.planet ?? "express"} /> : null}

          {state.step === "streak" ? (
            <Demo>
              <div className="flex items-center justify-between gap-2">
                <div className="flex gap-0.5" role="img" aria-label={`Example: ${streakShown} of 7 stars`}>
                  {Array.from({ length: 7 }, (_, i) => (
                    <svg key={i} viewBox="-11 -11 22 22" className="size-5" aria-hidden="true">
                      <path d={STAR_PATH} fill={i < streakShown ? "var(--gold)" : "var(--surface-border)"} />
                    </svg>
                  ))}
                </div>
                <button
                  type="button"
                  className={`min-h-11 rounded-full bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--violet)] ${FOCUS}`}
                  onClick={(e) => {
                    setDemo(streakShown >= 7 ? 1 : streakShown + 1);
                    burstSparkles(centerOf(e.currentTarget), { count: 6, reach: 32 });
                  }}
                >
                  Add a sample day
                </button>
              </div>
            </Demo>
          ) : null}

          {state.step === "milestones" ? (
            <Demo>
              <ul className="grid grid-cols-3 gap-2 text-center text-xs">
                {samples.map(([id, label], i) => (
                  <li key={id} className="flex flex-col items-center gap-1">
                    <MilestoneBadge id={id} locked={i >= samplesOpen} className={`size-14 ${i === samplesOpen - 1 ? "motion-safe:animate-[reveal-rise_0.4s_ease-out]" : ""}`} />
                    {label}
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="text-xs" role="status" style={{ color: "var(--foreground-muted)" }}>Example: {samplesOpen} of 3 unlocked</span>
                <button
                  type="button"
                  className={`min-h-11 rounded-full bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--violet)] ${FOCUS}`}
                  onClick={(e) => {
                    setDemo(samplesOpen + 1);
                    burstSparkles(centerOf(e.currentTarget), { count: 6, reach: 32 });
                  }}
                >
                  {samplesOpen < 3 ? "Unlock a sample" : "Start over"}
                </button>
              </div>
            </Demo>
          ) : null}

          {state.step === "daily" || state.step === "notifications" ? (
            <button type="button" className={TRY} onClick={() => target(TARGETS[state.step]!)?.click()}>
              {state.step === "daily" ? "Open today’s question" : "Open notifications"}
            </button>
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
              <button type="button" onClick={() => finish(true, `/${state.planet ?? "express"}`)} className={PRIMARY}>
                Go practice
              </button>
            </div>
          ) : (
            <button type="button" disabled={state.step === "planet" && !planet} onClick={() => go(1)} className={PRIMARY}>
              {state.step === "planet" && planet ? `Go to ${planet.label}` : "Next"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
