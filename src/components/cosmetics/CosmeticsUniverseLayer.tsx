"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { SlotAssignment } from "@/lib/cosmetics/types";
import { CosmeticSprite } from "@/components/cosmetics/CosmeticSprite";
import { layoutUniverse, stageGeometry, type Box } from "@/lib/cosmetics/autoLayout";

type Stage = { w: number; h: number; width: number; extra: Box[]; measured?: ReturnType<typeof stageGeometry> };

/** The tour resizes the map, so read where everything really is. */
function measure(rect: DOMRect) {
  const g = stageGeometry(rect.width, rect.height, window.innerWidth);
  const box = (el: Element | null | undefined): Box => {
    const r = el?.getBoundingClientRect();
    return r ? { x: r.left - rect.left, y: r.top - rect.top, w: r.width, h: r.height } : { x: -999, y: -999, w: 0, h: 0 };
  };
  const voice = document.querySelector('[data-tour="my-voice"]');
  return {
    ...g,
    planets: g.planets.map((p) => {
      const orb = document.querySelector(`[data-tour="planet-${p.id}"] [data-orb]`);
      const body = box(orb);
      return { ...p, body, label: box(orb?.nextElementSibling), orb: body.w, cx: body.x + body.w / 2, cy: body.y + body.h / 2 };
    }),
    voice: { ...box(voice?.children[0]), round: true },
    voiceLabel: box(voice?.children[1]),
    controls: [...document.querySelectorAll(".home-utility-btn")].map(box),
  };
}

export function CosmeticsUniverseLayer({ assignments }: { assignments: SlotAssignment[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<Stage | null>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const update = () => {
      const rect = node.getBoundingClientRect();
      // Measure real controls so nothing lands under them.
      const extra = [...document.querySelectorAll(".universe-intro, .universe-extras, [data-universe-control], [data-voice-center] > :not(:first-child)")]
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width > 0 && r.height > 0)
        .map((r) => ({ x: r.left - rect.left, y: r.top - rect.top, w: r.width, h: r.height }));
      setStage({ w: Math.max(1, rect.width), h: Math.max(1, rect.height), width: window.innerWidth, extra, measured: document.body.dataset.tourStep ? measure(rect) : undefined });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    const tour = new MutationObserver(update);
    tour.observe(document.body, { attributes: true, attributeFilter: ["data-tour-step"] });
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      tour.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  const placed = useMemo(
    () => (stage ? layoutUniverse(assignments, stage.w, stage.h, stage.width, stage.extra, stage.measured).placed : []),
    [assignments, stage],
  );

  return (
    <div ref={ref} className="universe-decorations pointer-events-none absolute inset-0 z-[2]" aria-hidden="true">
      {placed.map((b) => (
        <span
          key={b.id}
          data-decoration={b.id}
          className="absolute motion-safe:animate-[celestial-drift_14s_ease-in-out_infinite]"
          style={{ left: b.x, top: b.y, width: b.w, height: b.h }}
        >
          <CosmeticSprite visual={b.visual} size={b.w} />
        </span>
      ))}
    </div>
  );
}
