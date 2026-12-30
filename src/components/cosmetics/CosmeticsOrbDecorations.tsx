import { RING_SCALE } from "@/lib/cosmetics/autoLayout";
import { getCosmeticByKey } from "@/lib/cosmetics/catalog";
import type { SlotAssignment } from "@/lib/cosmetics/types";
import { CosmeticSprite } from "@/components/cosmetics/CosmeticSprite";

/** Rings wrap the planet. Everything else is placed by the Universe layer. */
export function CosmeticsOrbDecorations({ assignments }: { assignments: SlotAssignment[] }) {
  const rings = assignments.filter((a) => a.slotKey === "ring" && a.cosmeticKey);
  return rings.flatMap((ring, i) => {
    const item = getCosmeticByKey(ring.cosmeticKey!);
    if (!item) return [];
    const size = `${RING_SCALE * 100 + i * 14}%`;
    return (["back", "front"] as const).map((part) => (
      <span
        key={`${ring.id}-${part}`}
        data-ring={ring.id}
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{ width: size, height: size, zIndex: part === "front" ? 2 : 0 }}
        aria-hidden="true"
      >
        <CosmeticSprite visual={item.visual} size={96} part={part} className="h-full w-full" />
      </span>
    ));
  });
}
