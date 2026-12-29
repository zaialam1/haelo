import type { SupabaseClient } from "@supabase/supabase-js";
import {
  cosmeticFitsSlot,
  getCosmeticByKey,
} from "@/lib/cosmetics/catalog";
import {
  compatibleSlotsForPlanet,
  firstOpenCompatibleSlot,
  slotIsFull,
} from "@/lib/cosmetics/layout";
import type {
  CosmeticsPlanetId,
  CosmeticsSlotKey,
  SlotAssignment,
} from "@/lib/cosmetics/types";
import {
  PLANET_SLOT_KEYS,
  UNIVERSE_SLOT_KEYS,
} from "@/lib/cosmetics/types";

function slotAllowedOnPlanet(
  planet: CosmeticsPlanetId,
  slot: string,
): slot is CosmeticsSlotKey {
  if (planet === "universe") {
    return (UNIVERSE_SLOT_KEYS as readonly string[]).includes(slot);
  }
  return (PLANET_SLOT_KEYS as readonly string[]).includes(slot);
}

function placementIsValid(assignment: SlotAssignment): boolean {
  if (!assignment.cosmeticKey) return false;
  const item = getCosmeticByKey(assignment.cosmeticKey);
  if (!item) return false;
  if (!slotAllowedOnPlanet(assignment.planet, assignment.slotKey)) return false;
  return cosmeticFitsSlot(assignment.cosmeticKey, assignment.slotKey);
}

/**
 * Move decorations whose saved spot no longer exists or no longer fits.
 * Never adds items the user did not already place.
 */
export async function normalizeSlotAssignments(
  supabase: SupabaseClient,
  userId: string,
  assignments: SlotAssignment[],
): Promise<SlotAssignment[]> {
  const next = assignments.map((assignment) => ({ ...assignment }));

  for (const assignment of next) {
    if (placementIsValid(assignment)) continue;
    if (!assignment.cosmeticKey) continue;
    const item = getCosmeticByKey(assignment.cosmeticKey);
    if (!item) continue;

    const open = firstOpenCompatibleSlot(
      next,
      assignment.planet,
      assignment.cosmeticKey,
    );
    const fallback =
      open ??
      compatibleSlotsForPlanet(assignment.planet, assignment.cosmeticKey)[0] ??
      null;
    if (!fallback || fallback === assignment.slotKey) continue;

    const { error } = await supabase
      .from("universe_slot_assignments")
      .update({
        slot_key: fallback,
        updated_at: new Date().toISOString(),
      })
      .eq("id", assignment.id)
      .eq("user_id", userId);

    if (!error) {
      assignment.slotKey = fallback;
      assignment.updatedAt = new Date().toISOString();
    }
  }

  return next;
}

export function canPlaceInSlot(
  assignments: SlotAssignment[],
  planet: string,
  slot: CosmeticsSlotKey,
): boolean {
  return !slotIsFull(assignments, planet, slot);
}
