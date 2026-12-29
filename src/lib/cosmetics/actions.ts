"use server";

import { revalidatePath } from "next/cache";
import {
  cosmeticFitsSlot,
  getCosmeticByKey,
} from "@/lib/cosmetics/catalog";
import type {
  CosmeticsPlanetId,
  CosmeticsSlotKey,
  CosmeticsState,
} from "@/lib/cosmetics/types";
import {
  ALL_COSMETICS_PLANETS,
  PLANET_SLOT_KEYS,
  UNIVERSE_SLOT_KEYS,
} from "@/lib/cosmetics/types";
import { getCosmeticsState, getSlotAssignments } from "@/lib/cosmetics/wallet";
import { slotIsFull } from "@/lib/cosmetics/layout";
import { SLOT_LABELS } from "@/lib/cosmetics/types";
import { trackEvent } from "@/lib/analytics";
import { createClient } from "@/lib/supabase/server";

export type CosmeticsActionResult =
  | { ok: true; state: CosmeticsState; message?: string }
  | { ok: false; message: string };

async function requireUserClient() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      ok: false as const,
      message: "Log in to continue.",
      supabase: null,
      user: null,
    };
  }
  if (user.is_anonymous) {
    return {
      ok: false as const,
      message: "Create an account to use the store.",
      supabase: null,
      user: null,
    };
  }
  return { ok: true as const, supabase, user, message: undefined };
}

function isValidPlanet(planet: string): planet is CosmeticsPlanetId {
  return (ALL_COSMETICS_PLANETS as readonly string[]).includes(planet);
}

function isValidSlotForPlanet(
  planet: CosmeticsPlanetId,
  slot: string,
): slot is CosmeticsSlotKey {
  if (planet === "universe") {
    return (UNIVERSE_SLOT_KEYS as readonly string[]).includes(slot);
  }
  return (PLANET_SLOT_KEYS as readonly string[]).includes(slot);
}

function revalidateCosmeticsPaths() {
  revalidatePath("/home");
  revalidatePath("/store");
  revalidatePath("/decorate");
  revalidatePath("/connect");
  revalidatePath("/stand");
  revalidatePath("/explore");
  revalidatePath("/express");
}

export async function getCosmeticsStateAction(): Promise<CosmeticsActionResult> {
  const gate = await requireUserClient();
  if (!gate.ok || !gate.supabase || !gate.user) {
    return { ok: false, message: gate.message ?? "Log in to continue." };
  }
  const state = await getCosmeticsState(gate.supabase, gate.user.id);
  return { ok: true, state };
}

export async function purchaseCosmeticAction(
  cosmeticKey: string,
): Promise<CosmeticsActionResult> {
  const gate = await requireUserClient();
  if (!gate.ok || !gate.supabase || !gate.user) {
    return { ok: false, message: gate.message ?? "Log in to continue." };
  }

  const item = getCosmeticByKey(cosmeticKey);
  if (!item) {
    return { ok: false, message: "That decoration isn’t in the store." };
  }

  const { data, error } = await gate.supabase.rpc("purchase_cosmetic", {
    p_cosmetic_key: item.key,
  });

  if (error) {
    console.error("[cosmetics] purchase failed:", error.message);
    return {
      ok: false,
      message: "Couldn’t complete that purchase. Try again.",
    };
  }

  const payload = data as {
    ok?: boolean;
    error?: string;
    already?: boolean;
  } | null;

  if (!payload?.ok) {
    if (payload?.error === "insufficient_stardust") {
      return {
        ok: false,
        message: "Not enough Stardust yet. Keep practicing.",
      };
    }
    return {
      ok: false,
      message: "Couldn’t complete that purchase. Try again.",
    };
  }

  trackEvent("cosmetic_purchased", {
    cosmeticKey: item.key,
    rarity: item.rarity,
    already: Boolean(payload.already),
  });

  revalidateCosmeticsPaths();

  const state = await getCosmeticsState(gate.supabase, gate.user.id);
  return {
    ok: true,
    state,
    message: payload.already
      ? "You already own this."
      : `${item.name} is yours.`,
  };
}

/**
 * Add a decoration to a planet or outer-space area.
 * Each spot has a capacity so items stay visible and unstacked.
 */
export async function placeCosmeticAction(input: {
  planet: string;
  cosmeticKey: string;
  slotKey?: string;
}): Promise<CosmeticsActionResult> {
  const gate = await requireUserClient();
  if (!gate.ok || !gate.supabase || !gate.user) {
    return { ok: false, message: gate.message ?? "Log in to continue." };
  }

  if (!isValidPlanet(input.planet)) {
    return { ok: false, message: "Invalid planet." };
  }

  const item = getCosmeticByKey(input.cosmeticKey);
  if (!item) {
    return { ok: false, message: "Unknown decoration." };
  }

  const slotKey = (input.slotKey ?? item.slotTypes[0]) as string;
  if (!isValidSlotForPlanet(input.planet, slotKey)) {
    // Fall back to first slot type that works for this planet
    const fallback =
      item.slotTypes.find((s) => isValidSlotForPlanet(input.planet as CosmeticsPlanetId, s)) ??
      null;
    if (!fallback) {
      return { ok: false, message: "That decoration can’t go here." };
    }
    return placeCosmeticAction({
      planet: input.planet,
      cosmeticKey: input.cosmeticKey,
      slotKey: fallback,
    });
  }

  if (!cosmeticFitsSlot(input.cosmeticKey, slotKey as CosmeticsSlotKey)) {
    return {
      ok: false,
      message: "That decoration doesn’t fit this spot type.",
    };
  }

  const { data: owned } = await gate.supabase
    .from("user_cosmetics")
    .select("id")
    .eq("user_id", gate.user.id)
    .eq("cosmetic_key", input.cosmeticKey)
    .maybeSingle();

  if (!owned) {
    return {
      ok: false,
      message: "You don’t own that decoration yet.",
    };
  }

  const current = await getSlotAssignments(
    gate.supabase,
    gate.user.id,
    input.planet,
  );
  if (slotIsFull(current, input.planet, slotKey as CosmeticsSlotKey)) {
    const label = SLOT_LABELS[slotKey as CosmeticsSlotKey];
    return {
      ok: false,
      message: `${label} is full. Remove something, or pick another spot.`,
    };
  }

  const { error } = await gate.supabase.from("universe_slot_assignments").insert({
    user_id: gate.user.id,
    planet: input.planet,
    slot_key: slotKey,
    cosmetic_key: input.cosmeticKey,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    console.error("[cosmetics] place failed:", error.message);
    return { ok: false, message: "Couldn’t place that decoration. Try again." };
  }

  trackEvent("cosmetic_equipped", {
    planet: input.planet,
    slotKey,
    cleared: false,
  });

  revalidateCosmeticsPaths();

  const state = await getCosmeticsState(gate.supabase, gate.user.id);
  return {
    ok: true,
    state,
    message: `${item.name} added.`,
  };
}

export async function moveCosmeticPlacementAction(input: {
  assignmentId: string;
  slotKey: string;
}): Promise<CosmeticsActionResult> {
  const gate = await requireUserClient();
  if (!gate.ok || !gate.supabase || !gate.user) {
    return { ok: false, message: gate.message ?? "Log in to continue." };
  }

  const { data: row, error: readError } = await gate.supabase
    .from("universe_slot_assignments")
    .select("id, user_id, planet, slot_key, cosmetic_key, updated_at")
    .eq("id", input.assignmentId)
    .eq("user_id", gate.user.id)
    .maybeSingle();

  if (readError || !row) {
    return { ok: false, message: "Couldn’t find that decoration." };
  }

  const planet = row.planet as string;
  if (!isValidPlanet(planet) || !isValidSlotForPlanet(planet, input.slotKey)) {
    return { ok: false, message: "That spot isn’t available." };
  }
  if (!row.cosmetic_key || !cosmeticFitsSlot(row.cosmetic_key, input.slotKey as CosmeticsSlotKey)) {
    return { ok: false, message: "That decoration doesn’t fit this spot." };
  }
  if (row.slot_key === input.slotKey) {
    const state = await getCosmeticsState(gate.supabase, gate.user.id);
    return { ok: true, state, message: "Already there." };
  }

  const current = await getSlotAssignments(gate.supabase, gate.user.id, planet);
  if (slotIsFull(current, planet, input.slotKey as CosmeticsSlotKey)) {
    return {
      ok: false,
      message: `${SLOT_LABELS[input.slotKey as CosmeticsSlotKey]} is full.`,
    };
  }

  const { error } = await gate.supabase
    .from("universe_slot_assignments")
    .update({
      slot_key: input.slotKey,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.assignmentId)
    .eq("user_id", gate.user.id);

  if (error) {
    console.error("[cosmetics] move failed:", error.message);
    return { ok: false, message: "Couldn’t move that decoration." };
  }

  revalidateCosmeticsPaths();
  const state = await getCosmeticsState(gate.supabase, gate.user.id);
  return { ok: true, state, message: "Moved." };
}

/** Remove one placement by id. */
export async function removeCosmeticPlacementAction(
  assignmentId: string,
): Promise<CosmeticsActionResult> {
  const gate = await requireUserClient();
  if (!gate.ok || !gate.supabase || !gate.user) {
    return { ok: false, message: gate.message ?? "Log in to continue." };
  }

  const { error } = await gate.supabase
    .from("universe_slot_assignments")
    .delete()
    .eq("id", assignmentId)
    .eq("user_id", gate.user.id);

  if (error) {
    console.error("[cosmetics] remove failed:", error.message);
    return { ok: false, message: "Couldn’t remove that decoration." };
  }

  trackEvent("cosmetic_equipped", {
    cleared: true,
  });

  revalidateCosmeticsPaths();

  const state = await getCosmeticsState(gate.supabase, gate.user.id);
  return { ok: true, state, message: "Removed." };
}

/**
 * @deprecated Prefer placeCosmeticAction / removeCosmeticPlacementAction.
 * Kept so older clients still compile; maps clear → remove-all for that slot.
 */
export async function assignCosmeticSlotAction(input: {
  planet: string;
  slotKey: string;
  cosmeticKey: string | null;
}): Promise<CosmeticsActionResult> {
  if (input.cosmeticKey) {
    return placeCosmeticAction({
      planet: input.planet,
      cosmeticKey: input.cosmeticKey,
      slotKey: input.slotKey,
    });
  }

  const gate = await requireUserClient();
  if (!gate.ok || !gate.supabase || !gate.user) {
    return { ok: false, message: gate.message ?? "Log in to continue." };
  }
  if (!isValidPlanet(input.planet) || !isValidSlotForPlanet(input.planet, input.slotKey)) {
    return { ok: false, message: "Invalid placement." };
  }

  const { error } = await gate.supabase
    .from("universe_slot_assignments")
    .delete()
    .eq("user_id", gate.user.id)
    .eq("planet", input.planet)
    .eq("slot_key", input.slotKey);

  if (error) {
    return { ok: false, message: "Couldn’t clear that spot." };
  }

  revalidateCosmeticsPaths();
  const state = await getCosmeticsState(gate.supabase, gate.user.id);
  return { ok: true, state, message: "Cleared." };
}

export async function clearCosmeticSlotAction(input: {
  planet: string;
  slotKey: string;
}): Promise<CosmeticsActionResult> {
  return assignCosmeticSlotAction({
    planet: input.planet,
    slotKey: input.slotKey,
    cosmeticKey: null,
  });
}
