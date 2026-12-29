"use client";

import { useEffect } from "react";
import { burstSparkles } from "@/lib/motion/sparkle";

/** A few sparks where an important `[data-sparkle]` control is pressed. */
export function TouchSparkles() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = (e.target as Element | null)?.closest?.(
        "a[data-sparkle], button[data-sparkle]",
      );
      if (!target) return;
      const r = target.getBoundingClientRect();
      // Keyboard activation reports 0,0, so fall back to the middle.
      const at =
        e.clientX || e.clientY
          ? { x: e.clientX, y: e.clientY }
          : { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      burstSparkles(at, { count: 7, reach: 38 });
    };
    document.addEventListener("click", onClick, { passive: true });
    return () => document.removeEventListener("click", onClick);
  }, []);
  return null;
}
