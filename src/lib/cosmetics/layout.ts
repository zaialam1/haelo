import { VOICE_PLANETS } from "@/lib/home/voicePlanets";
import { getCosmeticByKey } from "@/lib/cosmetics/catalog";
import type {
  CosmeticsSlotKey,
  CosmeticVisualId,
  SlotAssignment,
} from "@/lib/cosmetics/types";
import {
  PLANET_SLOT_KEYS,
  SLOT_CAPACITY,
  UNIVERSE_SLOT_KEYS,
} from "@/lib/cosmetics/types";

export type StageSize = "phone" | "tablet" | "wide";

export type PctBox = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type PackedDecoration = {
  assignmentId: string;
  slotKey: CosmeticsSlotKey;
  visual: CosmeticVisualId;
  left: number;
  top: number;
  size: number;
};

type Area = {
  slot: CosmeticsSlotKey;
  label: string;
  box: PctBox;
};

const ANIMATION_PAD_PX = 6;
const MIN_SIZE_PX = 28;

export function stageSizeForWidth(width: number): StageSize {
  if (width < 640) return "phone";
  if (width < 1024) return "tablet";
  return "wide";
}

export function preferredSpritePx(
  slot: CosmeticsSlotKey,
  size: StageSize,
): number {
  const phone = size === "phone";
  if (slot === "nebula_haze") return phone ? 70 : 92;
  if (slot === "outer_comet") return phone ? 50 : 66;
  if (
    slot === "space_north" ||
    slot === "space_west" ||
    slot === "space_east" ||
    slot === "space_south"
  ) {
    return phone ? 44 : 56;
  }
  return phone ? 36 : 44;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function planetOrbPx(size: StageSize, viewportW: number): number {
  if (size === "phone") return clamp(viewportW * 0.16, 60, 84);
  if (size === "tablet") return clamp(viewportW * 0.14, 80, 118);
  return 118;
}

export function universeAreas(size: StageSize): Area[] {
  if (size === "phone") {
    return [
      { slot: "space_north", label: "North sky", box: { x: 34, y: 1, w: 32, h: 14 } },
      { slot: "outer_comet", label: "Comet", box: { x: 70, y: 1, w: 28, h: 15 } },
      { slot: "space_west", label: "West sky", box: { x: 1, y: 43, w: 16, h: 16 } },
      { slot: "space_east", label: "East sky", box: { x: 83, y: 43, w: 16, h: 16 } },
      { slot: "nebula_haze", label: "Nebula", box: { x: 1, y: 84, w: 32, h: 15 } },
      { slot: "space_south", label: "South sky", box: { x: 67, y: 84, w: 32, h: 15 } },
    ];
  }
  return [
    { slot: "space_north", label: "North sky", box: { x: 36, y: 1.5, w: 28, h: 13 } },
    { slot: "outer_comet", label: "Comet", box: { x: 72, y: 1.5, w: 26, h: 14 } },
    { slot: "space_west", label: "West sky", box: { x: 1, y: 43, w: 12, h: 16 } },
    { slot: "space_east", label: "East sky", box: { x: 87, y: 43, w: 12, h: 16 } },
    { slot: "nebula_haze", label: "Nebula", box: { x: 1.5, y: 85, w: 28, h: 14 } },
    { slot: "space_south", label: "South sky", box: { x: 70.5, y: 85, w: 28, h: 14 } },
  ];
}

export function protectedUniverseBoxes(
  size: StageSize,
  stageW = 390,
  stageH = 560,
  viewportW = stageW,
): PctBox[] {
  const phone = size === "phone";
  const orbPx = planetOrbPx(size, viewportW);
  const labelPx = phone ? 22 : 26;
  const padPx = 10;
  const planets = VOICE_PLANETS.map((planet) => {
    const cx = ((phone ? planet.mobileX : planet.x) / 100) * stageW;
    const cy = ((phone ? planet.mobileY : planet.y) / 100) * stageH;
    const groupH = orbPx + labelPx + 8;
    const groupW = Math.max(orbPx + padPx * 2, phone ? 64 : 78);
    return {
      x: ((cx - groupW / 2) / stageW) * 100,
      y: ((cy - groupH / 2) / stageH) * 100,
      w: (groupW / stageW) * 100,
      h: (groupH / stageH) * 100,
    };
  });
  const voicePx = phone ? 118 : 210;
  const voiceLabel = phone ? 8 : 28;
  const voice = {
    x: (((stageW - voicePx) / 2) / stageW) * 100,
    y: (((stageH - voicePx - voiceLabel) / 2) / stageH) * 100,
    w: (voicePx / stageW) * 100,
    h: ((voicePx + voiceLabel) / stageH) * 100,
  };
  return [...planets, voice];
}

function overlaps(a: PctBox, b: PctBox, gap = 0): boolean {
  return (
    a.x < b.x + b.w + gap &&
    b.x < a.x + a.w + gap &&
    a.y < b.y + b.h + gap &&
    b.y < a.y + a.h + gap
  );
}

function toPx(box: PctBox, stageW: number, stageH: number): PctBox {
  return {
    x: (box.x / 100) * stageW,
    y: (box.y / 100) * stageH,
    w: (box.w / 100) * stageW,
    h: (box.h / 100) * stageH,
  };
}

function packSizes(
  count: number,
  area: PctBox,
  preferred: number,
): { size: number; cols: number; rows: number } {
  if (count <= 0) return { size: preferred, cols: 1, rows: 1 };
  let size = preferred;
  while (size >= MIN_SIZE_PX) {
    const cols = Math.max(
      1,
      Math.floor((area.w + ANIMATION_PAD_PX) / (size + ANIMATION_PAD_PX)),
    );
    const rows = Math.ceil(count / cols);
    const needW = cols * size + (cols - 1) * ANIMATION_PAD_PX;
    const needH = rows * size + (rows - 1) * ANIMATION_PAD_PX;
    if (needW <= area.w + 0.5 && needH <= area.h + 0.5) {
      return { size, cols, rows };
    }
    size -= 2;
  }
  const cols = Math.max(1, Math.floor(area.w / (MIN_SIZE_PX + ANIMATION_PAD_PX)));
  return { size: MIN_SIZE_PX, cols, rows: Math.ceil(count / cols) };
}

function nudgeClear(
  box: PctBox,
  blocked: PctBox[],
  area: PctBox,
): PctBox {
  let next = { ...box };
  for (const zone of blocked) {
    if (!overlaps(next, zone, 2)) continue;
    const candidates: PctBox[] = [
      { ...next, x: zone.x - next.w - 3 },
      { ...next, x: zone.x + zone.w + 3 },
      { ...next, y: zone.y - next.h - 3 },
      { ...next, y: zone.y + zone.h + 3 },
    ];
    const fit = candidates.find(
      (candidate) =>
        candidate.x >= area.x - 0.5 &&
        candidate.y >= area.y - 0.5 &&
        candidate.x + candidate.w <= area.x + area.w + 0.5 &&
        candidate.y + candidate.h <= area.y + area.h + 0.5 &&
        blocked.every((other) => !overlaps(candidate, other, 2)),
    );
    if (fit) next = fit;
  }
  if (next.w <= area.w) {
    next.x = Math.min(area.x + area.w - next.w, Math.max(area.x, next.x));
  } else {
    next.x = area.x + (area.w - next.w) / 2;
  }
  if (next.h <= area.h) {
    next.y = Math.min(area.y + area.h - next.h, Math.max(area.y, next.y));
  } else {
    next.y = area.y + (area.h - next.h) / 2;
  }
  return next;
}

export function packUniverseDecorations(
  assignments: SlotAssignment[],
  size: StageSize,
  stageW = 390,
  stageH = 560,
  viewportW = stageW,
): PackedDecoration[] {
  const areas = universeAreas(size);
  const blocked = protectedUniverseBoxes(size, stageW, stageH, viewportW).map(
    (box) => toPx(box, stageW, stageH),
  );
  const packed: PackedDecoration[] = [];

  for (const area of areas) {
    const items = assignments.filter(
      (assignment) =>
        assignment.planet === "universe" &&
        assignment.slotKey === area.slot &&
        assignment.cosmeticKey,
    );
    if (items.length === 0) continue;
    const areaPx = toPx(area.box, stageW, stageH);
    const preferred = preferredSpritePx(area.slot, size);
    const fitted = packSizes(items.length, areaPx, preferred);

    items.forEach((assignment, index) => {
      const item = getCosmeticByKey(assignment.cosmeticKey!);
      if (!item) return;
      const col = index % fitted.cols;
      const row = Math.floor(index / fitted.cols);
      const usedW =
        fitted.cols * fitted.size + (fitted.cols - 1) * ANIMATION_PAD_PX;
      const usedH =
        fitted.rows * fitted.size + (fitted.rows - 1) * ANIMATION_PAD_PX;
      const originX = areaPx.x + Math.max(0, (areaPx.w - usedW) / 2);
      const originY = areaPx.y + Math.max(0, (areaPx.h - usedH) / 2);
      let box: PctBox = {
        x: originX + col * (fitted.size + ANIMATION_PAD_PX),
        y: originY + row * (fitted.size + ANIMATION_PAD_PX),
        w: fitted.size,
        h: fitted.size,
      };
      box = nudgeClear(box, [...blocked, ...packed.map(packedPx)], areaPx);
      packed.push({
        assignmentId: assignment.id,
        slotKey: area.slot,
        visual: item.visual,
        left: ((box.x + box.w / 2) / stageW) * 100,
        top: ((box.y + box.h / 2) / stageH) * 100,
        size: fitted.size,
      });
    });
  }

  return packed;

  function packedPx(item: PackedDecoration): PctBox {
    return {
      x: (item.left / 100) * stageW - item.size / 2,
      y: (item.top / 100) * stageH - item.size / 2,
      w: item.size,
      h: item.size,
    };
  }
}

export function universeLayoutIsClear(
  assignments: SlotAssignment[],
  size: StageSize,
  stageW: number,
  stageH: number,
  viewportW = stageW,
): boolean {
  const packed = packUniverseDecorations(
    assignments,
    size,
    stageW,
    stageH,
    viewportW,
  );
  const blocked = protectedUniverseBoxes(size, stageW, stageH, viewportW).map(
    (box) => toPx(box, stageW, stageH),
  );
  for (let i = 0; i < packed.length; i += 1) {
    const item = packed[i]!;
    const box = {
      x: (item.left / 100) * stageW - item.size / 2,
      y: (item.top / 100) * stageH - item.size / 2,
      w: item.size,
      h: item.size,
    };
    if (blocked.some((zone) => overlaps(box, zone, 1))) return false;
    for (let j = i + 1; j < packed.length; j += 1) {
      const other = packed[j]!;
      const otherBox = {
        x: (other.left / 100) * stageW - other.size / 2,
        y: (other.top / 100) * stageH - other.size / 2,
        w: other.size,
        h: other.size,
      };
      if (overlaps(box, otherBox, 2)) return false;
    }
  }
  return true;
}

export function slotIsFull(
  assignments: SlotAssignment[],
  planet: string,
  slot: CosmeticsSlotKey,
): boolean {
  const count = assignments.filter(
    (assignment) =>
      assignment.planet === planet &&
      assignment.slotKey === slot &&
      assignment.cosmeticKey,
  ).length;
  return count >= SLOT_CAPACITY[slot];
}

export function compatibleSlotsForPlanet(
  planet: string,
  cosmeticKey: string,
): CosmeticsSlotKey[] {
  const item = getCosmeticByKey(cosmeticKey);
  if (!item) return [];
  const allowed = planet === "universe" ? UNIVERSE_SLOT_KEYS : PLANET_SLOT_KEYS;
  return allowed.filter((slot) => item.slotTypes.includes(slot));
}

export function firstOpenCompatibleSlot(
  assignments: SlotAssignment[],
  planet: string,
  cosmeticKey: string,
): CosmeticsSlotKey | null {
  return (
    compatibleSlotsForPlanet(planet, cosmeticKey).find(
      (slot) => !slotIsFull(assignments, planet, slot),
    ) ?? null
  );
}

export type OrbPack = {
  assignmentId: string;
  slotKey: CosmeticsSlotKey;
  left: number;
  top: number;
  sizePct: number;
  z: number;
};

const ORB_ANCHORS: Record<
  string,
  { sizePct: number; z: number; spots: Array<{ left: number; top: number }> }
> = {
  ring: { sizePct: 158, z: 0, spots: [{ left: 50, top: 50 }] },
  sky: {
    sizePct: 50,
    z: 2,
    spots: [
      { left: 0, top: 6 },
      { left: 44, top: 0 },
      { left: -18, top: 40 },
    ],
  },
  moon: {
    sizePct: 40,
    z: 2,
    spots: [
      { left: 104, top: 16 },
      { left: 86, top: -16 },
    ],
  },
  creature: {
    sizePct: 46,
    z: 3,
    spots: [
      { left: 94, top: 76 },
      { left: 56, top: 114 },
      { left: 118, top: 48 },
    ],
  },
  ground: {
    sizePct: 44,
    z: 2,
    spots: [
      { left: 28, top: 94 },
      { left: 92, top: 114 },
      { left: 0, top: 70 },
    ],
  },
};

export function packPlanetDecorations(
  assignments: SlotAssignment[],
): OrbPack[] {
  const packed: OrbPack[] = [];
  for (const slot of PLANET_SLOT_KEYS) {
    const layout = ORB_ANCHORS[slot];
    if (!layout) continue;
    const items = assignments.filter(
      (assignment) => assignment.slotKey === slot && assignment.cosmeticKey,
    );
    items.forEach((assignment, index) => {
      if (slot === "ring") {
        packed.push({
          assignmentId: assignment.id,
          slotKey: slot,
          left: 50,
          top: 50,
          sizePct: layout.sizePct + index * 12,
          z: layout.z,
        });
        return;
      }
      const spot =
        layout.spots[index] ??
        layout.spots[index % layout.spots.length]!;
      const overflow = index >= layout.spots.length;
      const countScale =
        items.length <= 1 ? 1 : items.length === 2 ? 0.84 : 0.64;
      packed.push({
        assignmentId: assignment.id,
        slotKey: slot,
        left: overflow ? spot.left + (index % 2 === 0 ? -4 : 4) : spot.left,
        top: overflow ? spot.top + 4 : spot.top,
        sizePct: layout.sizePct * countScale * (overflow ? 0.82 : 1),
        z: layout.z + index,
      });
    });
  }
  return packed;
}

export function planetLayoutIsClear(assignments: SlotAssignment[]): boolean {
  const packed = packPlanetDecorations(assignments);
  for (let i = 0; i < packed.length; i += 1) {
    const a = packed[i]!;
    if (a.slotKey === "ring") continue;
    for (let j = i + 1; j < packed.length; j += 1) {
      const b = packed[j]!;
      if (b.slotKey === "ring") continue;
      const dist = Math.hypot(a.left - b.left, a.top - b.top);
      const gap = a.slotKey === b.slotKey ? 1.2 : 1.5;
      if (dist < (a.sizePct + b.sizePct) / 2 + gap) return false;
    }
  }
  return true;
}
