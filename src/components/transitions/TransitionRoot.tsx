"use client";

import { TouchSparkles } from "@/components/celestial/TouchSparkles";
import { PageTransitionProvider } from "@/components/transitions/PageTransitionProvider";

export function TransitionRoot({ children }: { children: React.ReactNode }) {
  return (
    <PageTransitionProvider>
      {children}
      <TouchSparkles />
    </PageTransitionProvider>
  );
}
