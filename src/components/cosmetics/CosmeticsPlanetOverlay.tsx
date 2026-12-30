import { layoutCloseUp, type Box } from "@/lib/cosmetics/autoLayout";
import type { SlotAssignment } from "@/lib/cosmetics/types";
import { CosmeticSprite } from "@/components/cosmetics/CosmeticSprite";
import { CosmeticsOrbDecorations } from "@/components/cosmetics/CosmeticsOrbDecorations";

/** Beside the planet, clear of the title underneath. */
export const HERO_FRAME: Box = { x: -90, y: -8, w: 280, h: 116 };
export const HERO_FRAME_WIDE: Box = { x: -8, y: -8, w: 158, h: 116 };

function Items({ assignments, frame, className }: { assignments: SlotAssignment[]; frame: Box; className?: string }) {
  return (
    <div className={className}>
      {layoutCloseUp(assignments, frame).placed.map((b) => (
        <span
          key={b.id}
          data-decoration={b.id}
          className="absolute"
          style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%`, zIndex: 2 }}
        >
          <CosmeticSprite visual={b.visual} size={96} className="h-full w-full" />
        </span>
      ))}
    </div>
  );
}

export function CosmeticsPlanetOverlay({ assignments, frame }: { assignments: SlotAssignment[]; frame?: Box }) {
  if (assignments.length === 0) return null;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-visible" aria-hidden="true">
      <CosmeticsOrbDecorations assignments={assignments} />
      {frame ? (
        <Items assignments={assignments} frame={frame} />
      ) : (
        <>
          <Items assignments={assignments} frame={HERO_FRAME} className="lg:hidden" />
          <Items assignments={assignments} frame={HERO_FRAME_WIDE} className="max-lg:hidden" />
        </>
      )}
    </div>
  );
}
