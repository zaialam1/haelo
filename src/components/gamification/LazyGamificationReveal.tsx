"use client";

import { useSyncExternalStore } from "react";
import { readTourSnapshot, subscribeTour } from "@/lib/onboarding/productTour";
import dynamic from "next/dynamic";
import type { GamificationReveal } from "@/lib/gamification/types";

const GamificationRevealOverlay = dynamic(
  () =>
    import("@/components/gamification/GamificationRevealOverlay").then(
      (m) => m.GamificationRevealOverlay,
    ),
  { ssr: false },
);

export function LazyGamificationReveal({
  reveals,
  explainPlanetGrowth = false,
}: {
  reveals: GamificationReveal[];
  explainPlanetGrowth?: boolean;
}) {
  // Hold reveals until a replayed tour ends.
  const touring = useSyncExternalStore(subscribeTour, () => readTourSnapshot() != null, () => true);
  if (touring) return null;

  return (
    <GamificationRevealOverlay
      reveals={reveals}
      explainPlanetGrowth={explainPlanetGrowth}
    />
  );
}
