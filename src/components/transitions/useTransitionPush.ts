"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useOptionalPageTransition } from "@/components/transitions/PageTransitionProvider";
import type { TransitionVariant } from "@/lib/motion/scenes";

/** `router.push` with the matching page transition. */
export function useTransitionPush() {
  const router = useRouter();
  const navigate = useOptionalPageTransition()?.navigate;

  return useCallback(
    (href: string, variant: TransitionVariant = "fade") => {
      if (navigate) void navigate({ href, variant });
      else router.push(href);
    },
    [navigate, router],
  );
}
