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

function* orbit(cx: number, cy: number, radius: number, s: number, angles: number[], reach: number) {
  const sweep = Array.from({ length: 24 }, (_, i) => (angles[0] ?? 0) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 15);
  const at = (a: number, r: number) => around(cx + Math.cos((a * Math.PI) / 180) * r, cy + Math.sin((a * Math.PI) / 180) * r, s);
  const start = radius + s * 0.5 + 4;
  const step = Math.max(4, s / 6);
  // Try each favorite direction up close before searching further out.
  for (const a of angles) for (let r = start; r <= start + s * 0.5; r += step) yield at(a, r);
  for (let r = start; r <= radius + reach; r += step) for (const a of [...angles, ...sweep]) yield at(a, r);
}

function* spiral(cx: number, cy: number, s: number, reach: number) {
  yield around(cx, cy, s);
  for (let r = s / 3; r <= reach; r += s / 3) {
    const n = Math.max(8, Math.round((2 * Math.PI * r) / (s / 2)));
    for (let i = 0; i < n; i++) yield around(cx + Math.cos((i / n) * 2 * Math.PI) * r, cy + Math.sin((i / n) * 2 * Math.PI) * r, s);
  }
}

export function layoutUniverse(rows: SlotAssignment[], w: number, h: number, viewportW = w, extra: Box[] = [], measured?: ReturnType<typeof stageGeometry>) {
  const g = measured ?? stageGeometry(w, h, viewportW);
  const phone = g.size === "phone";
  const items = livePlacements(rows);
  const gap = phone ? 5 : 8;
  const blocked: Box[] = [g.voice, g.voiceLabel, ...g.controls, ...extra];
  for (const p of g.planets) {
    const ringed = items.some((r) => r.planet === p.id && r.slotKey === "ring");
    // Extra room above covers the float and hover growth.
    blocked.push({ ...around(p.cx, p.cy - 3, p.orb + 8), round: true }, { ...p.label, y: p.label.y - 8, h: p.label.h + 8 });
    if (ringed) blocked.push(around(p.cx, p.cy, p.orb * 1.4, p.orb * 0.7));
  }
  const fits = (b: Box, taken: Box[]) =>
    b.x >= 4 && b.y >= 0 && b.x + b.w <= w - 4 && b.y + b.h <= h &&
    !blocked.some((o) => clashes(b, o, gap)) && !taken.some((o) => clashes(b, o, gap));

  const loose = items.filter((r) => r.slotKey !== "ring");
  const ordered = [...loose.filter((r) => r.planet !== "universe"), ...loose.filter((r) => r.planet === "universe")];
  const halos = g.planets.map((p) => ({ ...around(p.cx, p.cy, p.orb * 1.5), round: true }));
  const areas = universeAreas(g.size);

  let placed: Placed[] = [];
  for (const scale of [1, 0.85, 0.72, 0.6, 0.5]) {
    placed = [];
    for (const r of ordered) {
      const visual = getCosmeticByKey(r.cosmeticKey!)!.visual;
      const p = g.planets.find((q) => q.id === r.planet);
      let s: number;
      let cx0 = 0, cy0 = 0;
      let spots: Iterable<Box>;
      if (p) {
        s = Math.round((phone ? 32 : measured ? 40 : 48) * scale);
        const flip = p.cx > w / 2;
        const angles = (ANGLES[r.slotKey] ?? [0]).map((a) => (flip ? 180 - a : a));
        spots = orbit(p.cx, p.cy, p.orb / 2, s, angles, Math.max(w, h));
      } else {
        const base = r.slotKey === "nebula_haze" ? (phone ? 60 : 88) : phone ? 42 : 60;
        s = Math.round(base * scale);
        const a = areas.find((q) => q.slot === r.slotKey)?.box ?? { x: 40, y: 0, w: 20, h: 10 };
        const cx = Math.min(w - s / 2 - 6, Math.max(s / 2 + 6, ((a.x + a.w / 2) / 100) * w));
        const cy = Math.min(h - s / 2, Math.max(s / 2, ((a.y + a.h / 2) / 100) * h));
        cx0 = cx; cy0 = cy;
        spots = spiral(cx, cy, s, Math.max(w, h));
      }
      let spot: Box | undefined;
      // Outer Space items first look for open sky away from the planets.
      if (!p) for (const b of spiral(cx0, cy0, s, s * 3)) if (fits(b, placed) && !halos.some((o) => clashes(b, o))) { spot = b; break; }
      for (const b of spot ? [spot] : spots) {
        if (fits(b, placed)) {
          placed.push({ ...b, id: r.id, visual, planet: r.planet });
          break;
        }
      }
    }
    if (placed.length === ordered.length) break;
  }
  return { placed, blocked, geometry: g };
}

/**
 * Close-up of one planet, in percent of the planet's width.
 * Everything stays inside `frame`.
 */
export function layoutCloseUp(rows: SlotAssignment[], frame: Box) {
  const items = livePlacements(rows);
  const rings = items.filter((r) => r.slotKey === "ring");
  const loose = items.filter((r) => r.slotKey !== "ring");
  const blocked: Box[] = [{ ...around(50, 50, 100), round: true }];
  if (rings.length) blocked.push(around(50, 50, 140, 70));
  let placed: Placed[] = [];
  for (const s of [40, 34, 29, 25, 21, 18]) {
    placed = [];
    for (const r of loose) {
      for (const b of orbit(50, 50, 47, s, ANGLES[r.slotKey] ?? [0], 200)) {
        if (b.x < frame.x || b.y < frame.y || b.x + s > frame.x + frame.w || b.y + s > frame.y + frame.h) continue;
        if ([...blocked, ...placed].some((o) => clashes(b, o, 3))) continue;
        placed.push({ ...b, id: r.id, visual: getCosmeticByKey(r.cosmeticKey!)!.visual, planet: r.planet });
        break;
      }
    }
    if (placed.length === loose.length) break;
  }
  return { placed, rings };
}
