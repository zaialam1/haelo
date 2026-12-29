"use client";

import { useEffect, useRef, useState } from "react";
import type { SlotAssignment } from "@/lib/cosmetics/types";
import { CosmeticSprite } from "@/components/cosmetics/CosmeticSprite";
import {
  packUniverseDecorations,
  stageSizeForWidth,
} from "@/lib/cosmetics/layout";

type CosmeticsUniverseLayerProps = {
  assignments: SlotAssignment[];
};

export function CosmeticsUniverseLayer({
  assignments,
}: CosmeticsUniverseLayerProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState({ w: 390, h: 560, width: 390 });

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const update = () => {
      const rect = node.getBoundingClientRect();
      setStage({
        w: Math.max(1, rect.width),
        h: Math.max(1, rect.height),
        width: window.innerWidth,
      });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  const active = assignments.filter(
    (assignment) => assignment.cosmeticKey && assignment.planet === "universe",
  );
  const packed = packUniverseDecorations(
    active,
    stageSizeForWidth(stage.width),
    stage.w,
    stage.h,
    stage.width,
  );

  return (
    <div
      ref={ref}
      className="pointer-events-none absolute inset-0 z-[2]"
      aria-hidden="true"
    >
      {packed.map((item) => (
        <span
          key={item.assignmentId}
          className="absolute -translate-x-1/2 -translate-y-1/2 motion-safe:animate-[celestial-drift_14s_ease-in-out_infinite]"
          style={{ left: `${item.left}%`, top: `${item.top}%` }}
        >
          <CosmeticSprite visual={item.visual} size={item.size} />
        </span>
      ))}
    </div>
  );
}
