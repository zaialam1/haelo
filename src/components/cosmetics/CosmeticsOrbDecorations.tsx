import { getCosmeticByKey } from "@/lib/cosmetics/catalog";
import { packPlanetDecorations } from "@/lib/cosmetics/layout";
import type { SlotAssignment } from "@/lib/cosmetics/types";
import {
  CosmeticSprite,
  type SpritePart,
} from "@/components/cosmetics/CosmeticSprite";

type CosmeticsOrbDecorationsProps = {
  assignments: SlotAssignment[];
};

export function CosmeticsOrbDecorations({
  assignments,
}: CosmeticsOrbDecorationsProps) {
  const active = assignments.filter((assignment) => assignment.cosmeticKey);
  if (active.length === 0) return null;
  const packed = packPlanetDecorations(active);

  return (
    <>
      {packed.flatMap((item) => {
        const assignment = active.find((row) => row.id === item.assignmentId);
        const cosmetic = assignment?.cosmeticKey
          ? getCosmeticByKey(assignment.cosmeticKey)
          : null;
        if (!cosmetic) return [];
        const parts: SpritePart[] =
          item.slotKey === "ring" ? ["back", "front"] : ["whole"];
        return parts.map((part) => (
          <span
            key={`${item.assignmentId}-${part}`}
            className="pointer-events-none absolute"
            style={{
              left: `${item.left}%`,
              top: `${item.top}%`,
              width: `${item.sizePct}%`,
              height: `${item.sizePct}%`,
              zIndex: part === "front" ? 2 : item.z,
              transform: "translate(-50%, -50%)",
            }}
            aria-hidden="true"
          >
            <span
              className={
                item.slotKey === "creature"
                  ? "companion-wander block h-full w-full"
                  : "block h-full w-full"
              }
              style={
                item.slotKey === "creature"
                  ? {
                      animationDelay: `${-(item.assignmentId.charCodeAt(0) % 9)}s`,
                    }
                  : undefined
              }
            >
              <CosmeticSprite
                visual={cosmetic.visual}
                size={64}
                part={part}
                className="h-full w-full"
              />
            </span>
          </span>
        ));
      })}
    </>
  );
}
