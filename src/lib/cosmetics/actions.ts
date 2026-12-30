"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { autoSlot, placeName, placesFor } from "@/lib/cosmetics/autoLayout";
import { getCosmeticByKey } from "@/lib/cosmetics/catalog";
import type { CosmeticsPlanetId, CosmeticsState } from "@/lib/cosmetics/types";
import { ALL_COSMETICS_PLANETS } from "@/lib/cosmetics/types";
import { getCosmeticsState, getOwnedCosmetics, getSlotAssignments } from "@/lib/cosmetics/wallet";
import { trackEvent } from "@/lib/analytics";
import { syncCountMilestones } from "@/lib/gamification/process";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type CosmeticsActionResult =
  | { ok: true; state: CosmeticsState; message?: string }
  | { ok: false; message: string };

const RETRY = "Couldn’t save that. Try again.";

async function requireUserClient() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, message: "Log in to continue." };
  if (user.is_anonymous) return { ok: false as const, message: "Create an account to decorate." };
  return { ok: true as const, supabase, user };
}

function revalidateCosmeticsPaths() {
  for (const path of ["/home", "/decorate", "/milestones", "/connect", "/stand", "/explore", "/express"]) {
    revalidatePath(path);
  }
}

/** Same id for the same user and item, so two requests can't place it twice. */
function placementId(userId: string, key: string) {
  const h = createHash("sha256").update(`halo-placement:${userId}:${key}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export async function getCosmeticsStateAction(): Promise<CosmeticsActionResult> {
  const gate = await requireUserClient();
  if (!gate.ok) return gate;
  return { ok: true, state: await getCosmeticsState(gate.supabase, gate.user.id) };
}

/**
 * Places or moves a decoration. Charges only when `buy` is set and the user
 * doesn't own it yet. The database charges at most once per item.
 */
export async function decorateAction(input: {
  cosmeticKey: string;
  planet: string;
  /** The one placement to move. Leave out to add a new one. */
  placementId?: string;
  buy?: boolean;
}): Promise<CosmeticsActionResult> {
  const gate = await requireUserClient();
  if (!gate.ok) return gate;
  const { supabase, user } = gate;

  const item = getCosmeticByKey(input.cosmeticKey);
  const planet = input.planet as CosmeticsPlanetId;
  if (!item || !ALL_COSMETICS_PLANETS.includes(planet) || !placesFor(item.key).includes(planet)) {
    return { ok: false, message: "That decoration can’t go there." };
  }

  const [owned, rows] = await Promise.all([
    getOwnedCosmetics(supabase, user.id),
    getSlotAssignments(supabase, user.id),
  ]);
  const current = input.placementId
    ? rows.find((r) => r.id === input.placementId && r.cosmeticKey === item.key)
    : undefined;
  if (input.placementId && !current) return { ok: false, message: "Couldn’t find that decoration. Refresh and try again." };
  const done = async (): Promise<CosmeticsActionResult> => {
    revalidateCosmeticsPaths();
    return { ok: true, state: await getCosmeticsState(supabase, user.id) };
  };
  if (current?.planet === planet) return done();
  // A repeated request for a new placement is a no-op. Other copies are never touched.
  if (!current && rows.some((r) => r.cosmeticKey === item.key)) {
    return rows.some((r) => r.cosmeticKey === item.key && r.planet === planet)
      ? done()
      : { ok: false, message: "That decoration is already placed. Refresh to see it." };
  }

  const slot = autoSlot(rows, planet, item.key);
  if (!slot) return { ok: false, message: `${placeName(planet)} is full. Try somewhere else.` };

  if (!owned.some((o) => o.cosmeticKey === item.key)) {
    if (input.buy !== true) return { ok: false, message: "You don’t own that decoration yet." };
    const { data, error } = await supabase.rpc("purchase_cosmetic", { p_cosmetic_key: item.key });
    if (error) console.error("[cosmetics] purchase failed:", error.message);
    const payload = data as { ok?: boolean; error?: string; already?: boolean } | null;
    if (!payload?.ok) {
      // A parallel request may have finished the same purchase.
      const after = await getOwnedCosmetics(supabase, user.id);
      if (!after.some((o) => o.cosmeticKey === item.key)) {
        return {
          ok: false,
          message: payload?.error === "insufficient_stardust" ? "Not enough Stardust yet. Keep practicing." : RETRY,
        };
      }
    } else {
      trackEvent("cosmetic_purchased", { cosmeticKey: item.key, rarity: item.rarity, already: Boolean(payload.already) });
    }
  }

  const values = { planet, slot_key: slot, updated_at: new Date().toISOString() };
  const table = supabase.from("universe_slot_assignments");
  const { error } = current
    ? await table.update(values).eq("id", current.id).eq("user_id", user.id)
    : await table.insert({ ...values, id: placementId(user.id, item.key), user_id: user.id, cosmetic_key: item.key });
  if (error && error.code !== "23505") {
    console.error("[cosmetics] place failed:", error.message);
    revalidateCosmeticsPaths();
    return { ok: false, message: "It’s yours, but we couldn’t place it. Try again." };
  }

  try {
    await syncCountMilestones(createAdminClient(), user.id, "decorate", supabase);
  } catch (e) {
    console.error("[cosmetics] milestone check failed:", e);
  }

  trackEvent("cosmetic_equipped", { planet, slotKey: slot, cleared: false });
  return done();
}

/** Takes one placement out of the Universe. The user still owns the item. */
export async function removeCosmeticPlacementAction(id: string): Promise<CosmeticsActionResult> {
  const gate = await requireUserClient();
  if (!gate.ok) return gate;
  const { error } = await gate.supabase
    .from("universe_slot_assignments")
    .delete()
    .eq("id", id)
    .eq("user_id", gate.user.id);
  if (error) {
    console.error("[cosmetics] remove failed:", error.message);
    return { ok: false, message: "Couldn’t remove that decoration." };
  }
  trackEvent("cosmetic_equipped", { cleared: true });
  revalidateCosmeticsPaths();
  return { ok: true, state: await getCosmeticsState(gate.supabase, gate.user.id), message: "Removed. It’s still yours." };
}
