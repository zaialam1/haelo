/**
 * Interactive product tour. Auto-starts for new users; skippable;
 * replayable from Settings.
 *
 * Covers the basics only: planets, questions, Try again, and Journey.
 */
import type { VoicePlanetId } from "@/lib/home/voicePlanets";
import type { OnboardingMilestone } from "@/lib/preferences/types";

export const PRODUCT_TOUR_KEY = "halo_product_tour_v3";

export const TOUR_STEPS = ["planet", "practice", "retry", "journey"] as const;

export type ProductTourStepId = (typeof TOUR_STEPS)[number];

export type ProductTourState = {
  step: ProductTourStepId;
  planet: VoicePlanetId | null;
};

const PLANETS: readonly string[] = ["express", "stand", "connect", "explore"];

export function tourRoute(state: ProductTourState): string {
  if (state.step === "journey") return "/journey";
  if (state.step === "practice" || state.step === "retry") {
    return `/${state.planet ?? "express"}`;
  }
  return "/home";
}

function planetFromPath(pathname: string): VoicePlanetId | null {
  const id = pathname.split("/").filter(Boolean)[0] ?? "";
  return PLANETS.includes(id) ? (id as VoicePlanetId) : null;
}

/**
 * Follow the page the user actually opened. The tour never pushes them back
 * onto a required route.
 */
export function tourStateForPath(
  state: ProductTourState,
  pathname: string,
): ProductTourState | null {
  if (pathname === "/home") {
    return { ...state, step: "planet" };
  }
  if (pathname === "/journey") {
    return { ...state, step: "journey" };
  }
  const planet = planetFromPath(pathname);
  if (planet) {
    const step = state.step === "retry" ? "retry" : "practice";
    return { ...state, planet, step };
  }
  return null;
}

export function tourCardVisible(pathname: string): boolean {
  return tourStateForPath(
    { step: "planet", planet: null },
    pathname,
  ) != null;
}

/** Intros covered up to this step. The rest still appear in context. */
export function tourCoveredMilestones(reached: ProductTourStepId): OnboardingMilestone[] {
  const index = TOUR_STEPS.indexOf(reached);
  const covered: OnboardingMilestone[] = [];
  if (index >= 1) covered.push("planet_discovered");
  if (reached === "journey") covered.push("journey_discovered");
  return covered;
}

export function parseTourState(raw: string | null): ProductTourState | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<ProductTourState>;
    if (!value.step || !TOUR_STEPS.includes(value.step)) return null;
    const planet =
      value.planet && PLANETS.includes(value.planet) ? value.planet : null;
    return { step: value.step, planet };
  } catch {
    return null;
  }
}

export function readTourSnapshot(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return sessionStorage.getItem(PRODUCT_TOUR_KEY);
  } catch {
    return null;
  }
}

export function readTourState(): ProductTourState | null {
  return parseTourState(readTourSnapshot());
}

const listeners = new Set<() => void>();
const announce = () => listeners.forEach((listener) => listener());

export function subscribeTour(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function writeTourState(state: ProductTourState): void {
  try {
    sessionStorage.setItem(PRODUCT_TOUR_KEY, JSON.stringify(state));
  } catch {
    // Without storage the tour can't follow the user between pages.
  }
  announce();
}

export function clearTourSession(): void {
  try {
    sessionStorage.removeItem(PRODUCT_TOUR_KEY);
  } catch {}
  announce();
}

export function startTourSession(): void {
  writeTourState({ step: "planet", planet: null });
}

export function tourSteps(): readonly ProductTourStepId[] {
  return TOUR_STEPS;
}
