/**
 * Interactive product tour. Auto-starts for new users; skippable;
 * replayable from Settings.
 *
 * Before the first session it only covers the basics: pick a planet and
 * start a question. Replays after that add scenarios and Journey.
 */
import type { VoicePlanetId } from "@/lib/home/voicePlanets";
import type { OnboardingMilestone } from "@/lib/preferences/types";

export const PRODUCT_TOUR_KEY = "halo_product_tour_v2";

export type ProductTourStepId = "planet" | "practice" | "scenarios" | "journey";

export type ProductTourState = {
  step: ProductTourStepId;
  planet: VoicePlanetId | null;
  extended: boolean;
};

const BASICS: readonly ProductTourStepId[] = ["planet", "practice"];
const EXTRAS: readonly ProductTourStepId[] = ["scenarios", "journey"];
const PLANETS: readonly string[] = ["express", "stand", "connect", "explore"];

export function tourSteps(extended: boolean): readonly ProductTourStepId[] {
  return extended ? [...BASICS, ...EXTRAS] : BASICS;
}

export function tourRoute(state: ProductTourState): string {
  if (state.step === "journey") return "/journey";
  if (state.step === "practice" || state.step === "scenarios") {
    return `/${state.planet ?? "express"}`;
  }
  return "/home";
}

/** Intros the finished tour already covered. The rest still appear in context. */
export function tourCoveredMilestones(extended: boolean): OnboardingMilestone[] {
  const covered: OnboardingMilestone[] = ["planet_discovered"];
  return extended ? [...covered, "journey_discovered", "orbits_discovered"] : covered;
}

export function parseTourState(raw: string | null): ProductTourState | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<ProductTourState>;
    const extended = value.extended === true;
    if (!value.step || !tourSteps(extended).includes(value.step)) return null;
    const planet =
      value.planet && PLANETS.includes(value.planet) ? value.planet : null;
    return { step: value.step, planet, extended };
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

export function startTourSession(extended = false): void {
  writeTourState({ step: "planet", planet: null, extended });
}
