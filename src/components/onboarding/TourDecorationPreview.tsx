"use client";

import { useState } from "react";
import { CosmeticSprite } from "@/components/cosmetics/CosmeticSprite";
import { CosmeticsOrbDecorations } from "@/components/cosmetics/CosmeticsOrbDecorations";
import { EvolvedPlanet } from "@/components/planets/EvolvedPlanet";
import { placeName } from "@/lib/cosmetics/autoLayout";
import { getCosmeticByKey } from "@/lib/cosmetics/catalog";
import type { VoicePlanetId } from "@/lib/home/voicePlanets";
import { burstSparkles, centerOf } from "@/lib/motion/sparkle";

const SAMPLES = ["alien_soft", "soft_ring", "silver_moon"].flatMap((key) => getCosmeticByKey(key) ?? []);

/** Sample only. Nothing here is bought or saved. */
export function TourDecorationPreview({ planet }: { planet: VoicePlanetId }) {
  const [index, setIndex] = useState(0);
  const item = SAMPLES[index]!;
  const name = placeName(planet);

  return (
    <div className="mt-2.5 rounded-2xl p-2" style={{ background: "var(--violet-soft)" }}>
      <div className="flex items-center gap-2">
        <div
          role="img"
          aria-label={`Preview of ${item.name} on ${name}`}
          className="flex h-24 min-w-0 flex-1 items-center justify-center overflow-hidden rounded-xl"
          style={{ background: "var(--universe-map)" }}
        >
          <div key={item.key} style={{ marginRight: item.slotTypes[0] === "ring" ? 0 : 24 }}
            className="relative size-14 motion-safe:animate-[tile-pop_560ms_cubic-bezier(0.22,1.4,0.36,1)]">
            <EvolvedPlanet planetId={planet} level={1} gradientPrefix="tour-preview" className="relative z-[1]" style={{ width: "100%", height: "100%" }} />
            {item.slotTypes[0] === "ring" ? (
              <CosmeticsOrbDecorations assignments={[{ id: "tour", userId: "", planet, slotKey: "ring", cosmeticKey: item.key, updatedAt: "" }]} />
            ) : (
              <span data-decoration="tour" className={`absolute z-[2] ${item.slotTypes[0] === "moon" ? "left-[84%] -top-3" : "left-[82%] top-6"}`}>
                <CosmeticSprite visual={item.visual} size={40} />
              </span>
            )}
          </div>
        </div>
        <div role="group" aria-label="Preview decorations" className="flex gap-1 max-[359px]:grid max-[359px]:grid-cols-2">
          {SAMPLES.map((s, i) => (
            <button
              key={s.key}
              type="button"
              aria-label={`Preview ${s.name}`}
              aria-pressed={i === index}
              onClick={(e) => {
                setIndex(i);
                burstSparkles(centerOf(e.currentTarget), { count: 8, reach: 40 });
              }}
              className="flex size-11 items-center justify-center rounded-xl border-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--violet)]"
              style={{ borderColor: i === index ? "var(--violet)" : "transparent", background: "var(--surface)" }}
            >
              <CosmeticSprite visual={s.visual} size={34} />
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-center text-xs" role="status">
        {item.name} on {name} · ✦ {item.price} Stardust
      </p>
    </div>
  );
}
