/**
 * Automatic decoration placement. Users only choose a planet or Outer Space.
 * Slot keys stay internal and decide where Halo looks for room first.
 */
import { getCosmeticByKey } from "@/lib/cosmetics/catalog";
import { compatibleSlotsForPlanet, planetOrbPx, stageSizeForWidth, universeAreas } from "@/lib/cosmetics/layout";
import type { CosmeticsPlanetId, CosmeticsSlotKey, CosmeticVisualId, SlotAssignment } from "@/lib/cosmetics/types";
import { getVoicePlanetById, VOICE_PLANETS } from "@/lib/home/voicePlanets";

export const PLACES: readonly CosmeticsPlanetId[] = ["express", "stand", "connect", "explore", "universe"];
/** New placements stop here so everything fits, even on a small phone. */
export const PLANET_LIMIT = 4;
export const SPACE_LIMIT = 8;
export const RING_SCALE = 1.58;

export type Box = { x: number; y: number; w: number; h: number; round?: boolean };
export type Placed = Box & { id: string; visual: CosmeticVisualId; planet: CosmeticsPlanetId };

export const placeName = (place: CosmeticsPlanetId) =>
  place === "universe" ? "Outer Space" : (getVoicePlanetById(place)?.label ?? place);

export const placeIn = (place: CosmeticsPlanetId) => `${place === "universe" ? "In" : "On"} ${placeName(place)}`;

export const placesFor = (key: string) => PLACES.filter((p) => compatibleSlotsForPlanet(p, key).length > 0);

export const livePlacements = (rows: SlotAssignment[]) =>
  rows
    .filter((r) => r.cosmeticKey && getCosmeticByKey(r.cosmeticKey))
    .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt) || a.id.localeCompare(b.id));

/** Internal slot for a new placement, or null when the place is full. */
export function autoSlot(rows: SlotAssignment[], place: CosmeticsPlanetId, key: string): CosmeticsSlotKey | null {
  const item = getCosmeticByKey(key);
  if (!item) return null;
  const allowed = compatibleSlotsForPlanet(place, key);
  const here = livePlacements(rows).filter((r) => r.planet === place);
  if (here.length >= (place === "universe" ? SPACE_LIMIT : PLANET_LIMIT)) return null;
  const count = (slot: CosmeticsSlotKey) => here.filter((r) => r.slotKey === slot).length;
  // One ring per planet, since two would sit on top of each other.
  const options = item.slotTypes.filter((s) => allowed.includes(s) && !(s === "ring" && count(s) > 0));
  return options.sort((a, b) => count(a) - count(b))[0] ?? null;
}

export function clashes(a: Box, b: Box, gap = 0) {
  if (b.round) {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const nx = Math.min(Math.max(cx, a.x), a.x + a.w), ny = Math.min(Math.max(cy, a.y), a.y + a.h);
    return Math.hypot(cx - nx, cy - ny) < b.w / 2 + gap;
  }
  return a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
}

const around = (cx: number, cy: number, w: number, h = w): Box => ({ x: cx - w / 2, y: cy - h / 2, w, h });

export function stageGeometry(w: number, h: number, viewportW = w) {
  const size = stageSizeForWidth(viewportW);
  const phone = size === "phone";
  const orb = planetOrbPx(size, viewportW);
  const below = phone ? 19 : 28;
  const planets = VOICE_PLANETS.map((p) => {
    const cx = ((phone ? p.mobileX : p.x) / 100) * w;
    const cy = ((phone ? p.mobileY : p.y) / 100) * h - below / 2;
    const labelW = phone ? 62 : 76;
    return {
      id: p.id as CosmeticsPlanetId,
      cx, cy, orb,
      body: around(cx, cy, orb),
      label: { x: cx - labelW / 2, y: cy + orb / 2 + 2, w: labelW, h: below },
    };
  });
  const voice = { ...around(w / 2, h / 2 - (phone ? 13 : 20), phone ? 104 : 192), round: true };
  const voiceLabel = phone ? { x: w / 2 - 30, y: h / 2 + 42, w: 60, h: 24 } : { x: w / 2 - 38, y: h / 2 + 80, w: 76, h: 30 };
  // Controls that reach into the stage from outside it.
  const controls: Box[] = phone
    ? [{ x: w / 2 - 62, y: h - 24, w: 124, h: 40 }]
    : [{ x: 0, y: -10, w: 72, h: 58 }, { x: w / 2 - 64, y: h - 48, w: 128, h: 60 }];
  return { size, planets, voice, voiceLabel, controls };
}

/** Angles in degrees, 0 = right, 90 = down. Mirrored on the right side. */
const ANGLES: Record<string, number[]> = {
  creature: [20, 160, -10, 190],
  ground: [155, 25, 180, 0],
  moon: [-40, -140, -70, -110],
  sky: [-130, -50, -90, 190],
};

/**
 * Distance from the planet's edge to the middle of a decoration, in
 * decoration widths. Sprites have empty margins, so mascots and ground items
 * lean on the planet while moons and sky items hover just off it.
 */
const HUG: Record<string, number> = { creature: 0.3, ground: 0.32, moon: 0.46, sky: 0.4 };

/** The drawn part of a sprite, without its empty margins. */
export const core = (b: Box): Box => around(b.x + b.w / 2, b.y + b.h / 2, b.w * 0.76, b.h * 0.8);

/** Spots around a planet, closest first. `near` stops at the inner circle. */
function* orbit(cx: number, cy: number, radius: number, s: number, angles: number[], hug: number, reach: number, lowest = 0.75) {
  const sweep = Array.from({ length: 36 }, (_, i) => (angles[0] ?? 0) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 10)
    .filter((a) => Math.sin((a * Math.PI) / 180) <= lowest);
  const order = [...angles, ...sweep];
  const at = (a: number, r: number) => around(cx + Math.cos((a * Math.PI) / 180) * r, cy + Math.sin((a * Math.PI) / 180) * r, s);
  const start = radius + s * hug;
  const step = Math.max(3, s / 8);
  // Fill the whole inner circle before moving anything further out.
  for (let r = start; r <= Math.max(start, radius + reach); r += step) for (const a of order) yield at(a, r);
}

/** Room a ring takes around its planet. */
function ringRoom(rows: SlotAssignment[], cx: number, cy: number, orb: number): Box[] {
  const ring = rows.find((r) => r.slotKey === "ring");
  if (!ring) return [];
  return ring.cosmeticKey === "halo_ring"
    ? [{ ...around(cx, cy, orb * 1.3), round: true }]
    : [around(cx, cy, orb * 1.36, orb * 0.5)];
}

function* spiral(cx: number, cy: number, s: number, reach: number) {
  yield around(cx, cy, s);
  for (let r = s / 3; r <= reach; r += s / 3) {
    const n = Math.max(8, Math.round((2 * Math.PI * r) / (s / 2)));
    for (let i = 0; i < n; i++) yield around(cx + Math.cos((i / n) * 2 * Math.PI) * r, cy + Math.sin((i / n) * 2 * Math.PI) * r, s);
  }
}

type Geometry = ReturnType<typeof stageGeometry>;

/**
 * `measured` is the real map during the tour. `planets` is where the planets
 * really rest on the normal map.
 */
export function layoutUniverse(rows: SlotAssignment[], w: number, h: number, viewportW = w, extra: Box[] = [], measured?: Geometry, planets?: Geometry["planets"]) {
  const g = measured ?? { ...stageGeometry(w, h, viewportW), ...(planets ? { planets } : {}) };
  const phone = g.size === "phone";
  const items = livePlacements(rows);
  const gap = phone ? 5 : 8;
  const shared: Box[] = [g.voice, g.voiceLabel, ...g.controls, ...extra];
  const bodies = g.planets.map((p) => ({
    id: p.id,
    body: { ...around(p.cx, p.cy, p.orb), round: true },
    // Extra room above covers the float and hover growth.
    room: { ...around(p.cx, p.cy - 3, p.orb + 8), round: true },
    label: { ...p.label, y: p.label.y - 8, h: p.label.h + 8 },
    own: p.label,
    ring: ringRoom(items.filter((r) => r.planet === p.id), p.cx, p.cy, p.orb),
  }));
  const blocked: Box[] = [...shared, ...bodies.flatMap((b) => [b.room, b.label, ...b.ring])];
  const inside = (b: Box) => b.x >= 4 && b.y >= 0 && b.x + b.w <= w - 4 && b.y + b.h <= h;
  const fits = (b: Box, taken: Box[]) =>
    inside(b) && !blocked.some((o) => clashes(b, o, gap)) && !taken.some((o) => clashes(b, o, gap));
  const hugs = (b: Box, id: CosmeticsPlanetId, taken: Box[], space = gap / 2) => {
    const c = core(b);
    return inside(b) &&
      !shared.some((o) => clashes(b, o, gap)) &&
      !bodies.some((o) => o.id === id
        ? clashes(c, o.own, 2) || o.ring.some((r) => clashes(c, r))
        : clashes(b, o.room, gap) || clashes(b, o.label, gap) || o.ring.some((r) => clashes(b, r, gap))) &&
      !taken.some((o) => clashes(c, core(o), space));
  };

  const loose = items.filter((r) => r.slotKey !== "ring");
  const ordered = [...loose.filter((r) => r.planet !== "universe"), ...loose.filter((r) => r.planet === "universe")];
  // Outer Space items keep their distance so they don't look attached.
  const halos = g.planets.map((p) => ({ ...around(p.cx, p.cy, p.orb * (phone ? 1.9 : 2)), round: true }));
  const areas = universeAreas(g.size);

  let placed: Placed[] = [];
  for (const scale of [1, 0.85, 0.72, 0.6, 0.5]) {
    placed = [];
    for (const r of ordered) {
      const visual = getCosmeticByKey(r.cosmeticKey!)!.visual;
      const p = g.planets.find((q) => q.id === r.planet);
      let spot: Box | undefined;
      if (p) {
        const s = Math.round((phone ? 32 : measured ? 40 : 48) * scale);
        const flip = p.cx > w / 2;
        const angles = (ANGLES[r.slotKey] ?? [0]).map((a) => (flip ? 180 - a : a));
        const hug = HUG[r.slotKey] ?? 0.4;
        // Spread neighbors out around the sides and top before using the corners by the label.
        for (const [lowest, space] of [[0.5, s * 0.3], [0.5, gap / 2], [0.75, s * 0.3]] as const) {
          for (const b of orbit(p.cx, p.cy, p.orb / 2, s, angles, hug, s * 0.5, lowest)) if (hugs(b, p.id, placed, space)) { spot = b; break; }
          if (spot) break;
        }
        if (!spot) for (const b of orbit(p.cx, p.cy, p.orb / 2, s, angles, hug, s * 2.5)) if (hugs(b, p.id, placed)) { spot = b; break; }
        if (!spot) for (const b of orbit(p.cx, p.cy, p.orb / 2, s, angles, hug, Math.max(w, h), 1)) if (hugs(b, p.id, placed)) { spot = b; break; }
      } else {
        const base = r.slotKey === "nebula_haze" ? (phone ? 60 : 88) : phone ? 42 : 60;
        const s = Math.round(base * scale);
        const a = areas.find((q) => q.slot === r.slotKey)?.box ?? { x: 40, y: 0, w: 20, h: 10 };
        const cx = Math.min(w - s / 2 - 6, Math.max(s / 2 + 6, ((a.x + a.w / 2) / 100) * w));
        const cy = Math.min(h - s / 2, Math.max(s / 2, ((a.y + a.h / 2) / 100) * h));
        const spaceGap = phone ? 6 : 16;
        for (const b of spiral(cx, cy, s, s * 3)) {
          if (fits(b, placed) && !halos.some((o) => clashes(b, o)) && !placed.some((o) => clashes(b, o, spaceGap))) { spot = b; break; }
        }
        if (!spot) for (const b of spiral(cx, cy, s, Math.max(w, h))) if (fits(b, placed)) { spot = b; break; }
      }
      if (spot) placed.push({ ...spot, id: r.id, visual, planet: r.planet });
    }
    if (placed.length === ordered.length) break;
  }
  return { placed, blocked, shared, geometry: g };
}

/**
 * Close-up of one planet, in percent of the planet's width.
 * Everything stays inside `frame`.
 */
export function layoutCloseUp(rows: SlotAssignment[], frame: Box) {
  const items = livePlacements(rows);
  const rings = items.filter((r) => r.slotKey === "ring");
  const loose = items.filter((r) => r.slotKey !== "ring");
  const blocked = ringRoom(rings, 50, 50, 100);
  const arrange = (s: number, reach: number) => {
    const placed: Placed[] = [];
    for (const r of loose) {
      // The close-up planet has a wider rim.
      for (const b of orbit(50, 50, 52, s, ANGLES[r.slotKey] ?? [0], HUG[r.slotKey] ?? 0.4, reach, 1)) {
        if (b.x < frame.x || b.y < frame.y || b.x + s > frame.x + frame.w || b.y + s > frame.y + frame.h) continue;
        const c = core(b);
        if (blocked.some((o) => clashes(c, o)) || placed.some((o) => clashes(c, core(o), 2))) continue;
        placed.push({ ...b, id: r.id, visual: getCosmeticByKey(r.cosmeticKey!)!.visual, planet: r.planet });
        break;
      }
    }
    return placed;
  };
  // Slightly smaller items beside the planet look better than a second row.
  for (const s of [40, 34, 29]) {
    const placed = arrange(s, s * 0.6);
    if (placed.length === loose.length) return { placed, rings };
  }
  let placed: Placed[] = [];
  for (const s of [40, 34, 29, 25, 21, 18]) {
    placed = arrange(s, 200);
    if (placed.length === loose.length) break;
  }
  return { placed, rings };
}
