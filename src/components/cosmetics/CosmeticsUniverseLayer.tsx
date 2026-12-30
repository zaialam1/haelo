"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { SlotAssignment } from "@/lib/cosmetics/types";
import { CosmeticSprite } from "@/components/cosmetics/CosmeticSprite";
import { layoutUniverse, stageGeometry, type Box, type Placed } from "@/lib/cosmetics/autoLayout";

type Geometry = ReturnType<typeof stageGeometry>;
type Stage = { w: number; h: number; width: number; extra: Box[]; planets: Geometry["planets"]; orbs: Record<string, Element>; measured?: Geometry };

const orbFor = (id: string) => document.querySelector(`[data-tour="planet-${id}"] [data-orb]`);

function boxIn(rect: DOMRect, el: Element | null | undefined, lift = 0): Box {
  const r = el?.getBoundingClientRect();
  return r ? { x: r.left - rect.left, y: r.top - rect.top - lift, w: r.width, h: r.height } : { x: -999, y: -999, w: 0, h: 0 };
}

/** Where each planet rests, ignoring its floating motion. */
function measurePlanets(rect: DOMRect, g: Geometry) {
  return g.planets.map((p) => {
    const orb = orbFor(p.id);
    if (!orb?.parentElement) return p;
    const { transform } = getComputedStyle(orb.parentElement);
    const lift = transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m42;
    const body = boxIn(rect, orb, lift);
    return { ...p, body, label: boxIn(rect, orb.nextElementSibling, lift), orb: body.w, cx: body.x + body.w / 2, cy: body.y + body.h / 2 };
  });
}

/** The tour resizes the map, so read where everything really is. */
function measure(rect: DOMRect, g: Geometry, planets: Geometry["planets"]) {
  const voice = document.querySelector('[data-tour="my-voice"]');
  return {
    ...g,
    planets,
    voice: { ...boxIn(rect, voice?.children[0]), round: true },
    voiceLabel: boxIn(rect, voice?.children[1]),
    controls: [...document.querySelectorAll(".home-utility-btn")].map((el) => boxIn(rect, el)),
  };
}

function Sprite({ b, left, top, attached }: { b: Placed; left: number; top: number; attached?: boolean }) {
  return (
    <span
      data-decoration={b.id}
      aria-hidden="true"
      className={`pointer-events-none absolute ${attached ? "z-[3]" : "motion-safe:animate-[celestial-drift_14s_ease-in-out_infinite]"}`}
      style={{ left, top, width: b.w, height: b.h }}
    >
      <CosmeticSprite visual={b.visual} size={b.w} />
    </span>
  );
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
      const w = Math.max(1, rect.width), h = Math.max(1, rect.height);
      const g = stageGeometry(w, h, window.innerWidth);
      const planets = measurePlanets(rect, g);
      const orbs: Record<string, Element> = {};
      for (const p of planets) {
        const orb = orbFor(p.id);
        if (orb) orbs[p.id] = orb;
      }
      setStage({ w, h, width: window.innerWidth, extra, planets, orbs, measured: document.body.dataset.tourStep ? measure(rect, g, planets) : undefined });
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
    () => (stage ? layoutUniverse(assignments, stage.w, stage.h, stage.width, stage.extra, stage.measured, stage.planets).placed : []),
    [assignments, stage],
  );

  return (
    <div ref={ref} className="universe-decorations pointer-events-none absolute inset-0 z-[2]" aria-hidden="true">
      {placed.map((b) => {
        const orb = stage?.orbs[b.planet];
        const home = stage?.planets.find((p) => p.id === b.planet);
        // Inside the planet, so decorations float along with it.
        return orb && home
          ? createPortal(<Sprite b={b} left={b.x - home.body.x} top={b.y - home.body.y} attached />, orb, b.id)
          : <Sprite key={b.id} b={b} left={b.x} top={b.y} />;
      })}
    </div>
  );
}
