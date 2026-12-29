import type { VoicePlanetId } from "@/lib/home/voicePlanets";

export type CosmeticsPlanetId = VoicePlanetId | "universe";

export type CosmeticsSlotKey =
  | "creature"
  | "ground"
  | "moon"
  | "ring"
  | "sky"
  | "outer_comet"
  | "nebula_haze"
  | "space_north"
  | "space_west"
  | "space_east"
  | "space_south";

export type CosmeticRarity = "common" | "uncommon" | "rare" | "legendary";

export type CosmeticVisualId =
  | "alien_soft"
  | "alien_glow"
  | "fireflies"
  | "whisper_wisp"
  | "tide_creature"
  | "lantern_ground"
  | "crystal_cluster"
  | "tide_pool"
  | "moss_bloom"
  | "silver_moon"
  | "ember_moon"
  | "pearl_moon"
  | "soft_ring"
  | "ember_ring"
  | "aurora_ring"
  | "mist_sky"
  | "aurora_veil"
  | "sparkle_sky"
  | "dust_trail"
  | "distant_comet"
  | "nebula_haze"
  | "orbit_spark"
  | "garden_stone"
  | "friend_beacon"
  | "quiet_satellite"
  | "cloud_sheep"
  | "star_lily"
  | "pulse_orb"
  | "ribbon_comet"
  | "glow_fern"
  | "mirror_moon"
  | "halo_ring"
  | "golden_comet"
  | "lavender_comet"
  | "iridescent_comet"
  | "meteor_shower"
  | "northern_lights"
  | "rose_nebula"
  | "violet_nebula"
  | "spiral_galaxy"
  | "dust_cloud"
  | "star_cluster"
  | "cosmic_butterfly"
  | "floating_crystal"
  | "shooting_trail"
  | "asteroid_cluster"
  | "celestial_lantern"
  | "star_cat"
  | "moss_turtle"
  | "paper_crane"
  | "petal_ring"
  | "ice_ring"
  | "blossom_moon"
  | "lantern_moon"
  | "moonflower"
  | "observatory"
  | "crystal_cottage";

export type CosmeticDefinition = {
  key: string;
  name: string;
  blurb: string;
  /** Slots this item can be equipped into */
  slotTypes: CosmeticsSlotKey[];
  price: number;
  rarity: CosmeticRarity;
  visual: CosmeticVisualId;
};

export type OwnedCosmetic = {
  id: string;
  userId: string;
  cosmeticKey: string;
  source: "purchase" | "grant";
  acquiredAt: string;
};

export type SlotAssignment = {
  id: string;
  userId: string;
  planet: CosmeticsPlanetId;
  slotKey: CosmeticsSlotKey;
  cosmeticKey: string | null;
  updatedAt: string;
};

export type StardustWallet = {
  userId: string;
  balance: number;
};

export type StardustLedgerEntry = {
  id: string;
  userId: string;
  amount: number;
  reason: string;
  refKey: string;
  balanceAfter: number;
  createdAt: string;
};

export type CosmeticsState = {
  balance: number;
  owned: OwnedCosmetic[];
  assignments: SlotAssignment[];
};

export const PLANET_SLOT_KEYS: readonly CosmeticsSlotKey[] = [
  "creature",
  "ground",
  "moon",
  "ring",
  "sky",
] as const;

export const UNIVERSE_SLOT_KEYS: readonly CosmeticsSlotKey[] = [
  "outer_comet",
  "nebula_haze",
  "space_north",
  "space_west",
  "space_east",
  "space_south",
] as const;

export const ALL_COSMETICS_PLANETS: readonly CosmeticsPlanetId[] = [
  "connect",
  "stand",
  "explore",
  "express",
  "universe",
] as const;

export const SLOT_LABELS: Record<CosmeticsSlotKey, string> = {
  creature: "Companion",
  ground: "Ground",
  moon: "Moon",
  ring: "Ring",
  sky: "Sky",
  outer_comet: "Comet",
  nebula_haze: "Nebula",
  space_north: "North sky",
  space_west: "West sky",
  space_east: "East sky",
  space_south: "South sky",
};

export const SLOT_CAPACITY: Record<CosmeticsSlotKey, number> = {
  creature: 3,
  ground: 3,
  moon: 2,
  ring: 2,
  sky: 3,
  outer_comet: 3,
  nebula_haze: 2,
  space_north: 2,
  space_west: 2,
  space_east: 2,
  space_south: 2,
};
