/**
 * Universe cosmetics must stay visible, unstacked, and catalog-complete.
 * Run: npx tsx scripts/test-cosmetics-layout.ts
 */
import assert from "node:assert/strict";
import { COSMETICS_CATALOG } from "../src/lib/cosmetics/catalog";
import {
  packPlanetDecorations,
  packUniverseDecorations,
  planetLayoutIsClear,
  stageSizeForWidth,
  universeLayoutIsClear,
} from "../src/lib/cosmetics/layout";
import type { SlotAssignment } from "../src/lib/cosmetics/types";
import {
  PLANET_SLOT_KEYS,
  SLOT_CAPACITY,
  UNIVERSE_SLOT_KEYS,
  type CosmeticVisualId,
} from "../src/lib/cosmetics/types";
import { EXTRA_DRAWINGS } from "../src/components/cosmetics/extraSprites";

let passed = 0;
function test(name: string, run: () => void) {
  run();
  passed += 1;
  console.log(`  ok  ${name}`);
}

function assignment(
  id: string,
  planet: SlotAssignment["planet"],
  slotKey: SlotAssignment["slotKey"],
  cosmeticKey: string,
): SlotAssignment {
  return {
    id,
    userId: "user",
    planet,
    slotKey,
    cosmeticKey,
    updatedAt: "2026-12-28T00:00:00.000Z",
  };
}

console.log("Cosmetics catalog and layout");

test("every catalog item has a placement slot", () => {
  for (const item of COSMETICS_CATALOG) {
    assert.ok(item.slotTypes.length > 0, item.key);
  }
});

test("every placement slot has at least one store item", () => {
  for (const slot of [...PLANET_SLOT_KEYS, ...UNIVERSE_SLOT_KEYS]) {
    const matches = COSMETICS_CATALOG.filter((item) =>
      item.slotTypes.includes(slot),
    );
    assert.ok(matches.length > 0, slot);
  }
});

test("every catalog visual has a drawing", () => {
  const known = new Set<string>([
    ...Object.keys(EXTRA_DRAWINGS),
    "alien_soft",
    "alien_glow",
    "fireflies",
    "whisper_wisp",
    "tide_creature",
    "lantern_ground",
    "crystal_cluster",
    "tide_pool",
    "moss_bloom",
    "silver_moon",
    "ember_moon",
    "pearl_moon",
    "soft_ring",
    "ember_ring",
    "aurora_ring",
    "mist_sky",
    "aurora_veil",
    "sparkle_sky",
    "dust_trail",
    "distant_comet",
    "nebula_haze",
    "orbit_spark",
    "garden_stone",
    "friend_beacon",
    "quiet_satellite",
    "cloud_sheep",
    "star_lily",
    "pulse_orb",
    "ribbon_comet",
    "glow_fern",
    "mirror_moon",
    "halo_ring",
  ]);
  for (const item of COSMETICS_CATALOG) {
    assert.ok(known.has(item.visual), item.visual);
  }
});

test("requested outer-space decorations are in the store", () => {
  const required = [
    "golden_comet",
    "lavender_comet",
    "iridescent_comet",
    "meteor_shower",
    "northern_lights",
    "rose_nebula",
    "violet_nebula",
    "spiral_galaxy",
    "dust_cloud",
    "star_cluster",
    "cosmic_butterfly",
    "floating_crystal",
    "shooting_trail",
    "asteroid_cluster",
    "celestial_lantern",
  ];
  const keys = new Set(COSMETICS_CATALOG.map((item) => item.key));
  for (const key of required) assert.ok(keys.has(key), key);
});

const screens = [
  { w: 320, h: 430, width: 320 },
  { w: 390, h: 594, width: 390 },
  { w: 768, h: 680, width: 768 },
  { w: 1280, h: 700, width: 1280 },
  { w: 1440, h: 780, width: 1440 },
];

test("packed universe decorations stay clear of protected areas", () => {
  const placed: SlotAssignment[] = UNIVERSE_SLOT_KEYS.flatMap((slot, slotIndex) =>
    Array.from({ length: SLOT_CAPACITY[slot] }, (_, index) =>
      assignment(
        `${slot}-${index}`,
        "universe",
        slot,
        COSMETICS_CATALOG.find((item) => item.slotTypes.includes(slot))!.key,
      ),
    ).map((row, index) => ({ ...row, id: `${slotIndex}-${index}` })),
  );

  for (const screen of screens) {
    const size = stageSizeForWidth(screen.width);
    assert.equal(
      universeLayoutIsClear(placed, size, screen.w, screen.h, screen.width),
      true,
      `${screen.width}px`,
    );
    const packed = packUniverseDecorations(
      placed,
      size,
      screen.w,
      screen.h,
      screen.width,
    );
    assert.equal(packed.length, placed.length, `${screen.width} packed count`);
  }
});

test("planet decorations pack without same-slot overlap", () => {
  const placed = PLANET_SLOT_KEYS.flatMap((slot) =>
    Array.from({ length: SLOT_CAPACITY[slot] }, (_, index) =>
      assignment(
        `${slot}-${index}`,
        "express",
        slot,
        COSMETICS_CATALOG.find((item) => item.slotTypes.includes(slot))!.key,
      ),
    ),
  );
  assert.equal(planetLayoutIsClear(placed), true);
  assert.equal(packPlanetDecorations(placed).length, placed.length);
});

test("legacy center nebula is no longer packed onto My Voice", () => {
  const placed = [
    assignment("n1", "universe", "nebula_haze", "nebula_haze_item"),
  ];
  const packed = packUniverseDecorations(placed, "phone", 390, 594);
  assert.equal(packed.length, 1);
  assert.ok(packed[0]!.top > 70, "nebula should sit in the lower sky");
});

console.log(`\n${passed} passed`);

// Keep the visual union honest for the extra sprite map.
const _visuals: CosmeticVisualId[] = COSMETICS_CATALOG.map((item) => item.visual);
void _visuals;
