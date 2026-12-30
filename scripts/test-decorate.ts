/** Run: npx tsx scripts/test-decorate.ts */
import assert from "node:assert/strict";
import { autoSlot, clashes, core, layoutCloseUp, layoutUniverse, PLACES, placesFor, PLANET_LIMIT, SPACE_LIMIT } from "../src/lib/cosmetics/autoLayout";
import { COSMETICS_CATALOG } from "../src/lib/cosmetics/catalog";
import type { SlotAssignment } from "../src/lib/cosmetics/types";
import { HALO_SHARE_MESSAGE, shareHalo } from "../src/lib/share/shareHalo";

const rows: SlotAssignment[] = [];
for (const planet of PLACES) {
  let n = 0;
  // Take items of each kind in turn, ring first.
  const pool = [...COSMETICS_CATALOG].sort((a, b) => Number(b.slotTypes[0] === "ring") - Number(a.slotTypes[0] === "ring"));
  for (let i = 0; i < pool.length; i++) {
    const item = pool[(i * 7) % pool.length]!;
    if (rows.some((r) => r.cosmeticKey === item.key)) continue;
    const slotKey = autoSlot(rows, planet, item.key);
    if (!slotKey) continue;
    rows.push({ id: `${planet}${n}`, userId: "u", planet, slotKey, cosmeticKey: item.key, updatedAt: String(rows.length).padStart(3, "0") });
    n++;
  }
  assert.equal(n, planet === "universe" ? SPACE_LIMIT : PLANET_LIMIT, planet);
}
for (const c of COSMETICS_CATALOG) assert.ok(placesFor(c.key).length, c.key);

const loose = rows.filter((r) => r.slotKey !== "ring").length;
for (const [w, vh] of [[320, 568], [375, 667], [390, 844], [600, 900], [640, 700], [768, 1024], [1024, 600], [1280, 720], [1440, 900], [1920, 1080]]) {
  const h = w < 640 ? Math.max(vh, 708) - 318 : w < 1024 ? Math.max(vh, 800) - 292 : Math.max(vh, 676) - 292;
  const t = performance.now();
  const { placed, blocked, shared, geometry } = layoutUniverse(rows, w, h, w);
  assert.equal(placed.length, loose, `${w}x${vh}`);
  placed.forEach((a, i) => {
    const at = `${w}x${vh} ${a.id}`;
    for (const b of a.planet === "universe" ? blocked : shared) assert.ok(!clashes(a, b), at);
    for (const b of placed.slice(i + 1)) assert.ok(!clashes(core(a), core(b)), at);
    for (const p of geometry.planets) {
      assert.ok(!clashes(core(a), p.label), at);
      if (p.id !== a.planet) assert.ok(!clashes(a, { ...p.body, round: true }), at);
      // Never buried in its own planet.
      else assert.ok(Math.hypot(a.x + a.w / 2 - p.cx, a.y + a.h / 2 - p.cy) >= p.orb / 2 + a.w * 0.29, at);
    }
  });
  // A single decoration on each planet stays right beside it.
  const single = geometry.planets.map((p) => rows.find((r) => r.planet === p.id && r.slotKey !== "ring")!);
  for (const a of layoutUniverse(single, w, h, w).placed) {
    const p = geometry.planets.find((q) => q.id === a.planet)!;
    assert.ok(Math.hypot(a.x + a.w / 2 - p.cx, a.y + a.h / 2 - p.cy) <= p.orb / 2 + a.w * 0.5, `${w}x${vh} ${a.id} too far`);
  }
  console.log(`ok ${w}x${vh} size ${placed[0]!.w}px ${Math.round(performance.now() - t)}ms`);
}
for (const frame of [{ x: -75, y: -45, w: 250, h: 190 }, { x: -90, y: -8, w: 280, h: 116 }, { x: -8, y: -8, w: 158, h: 116 }]) {
  for (const p of PLACES.slice(0, 4)) {
    const here = rows.filter((r) => r.planet === p);
    assert.equal(layoutCloseUp(here, frame).placed.length, here.filter((r) => r.slotKey !== "ring").length);
  }
}

async function share() {
  assert.equal(HALO_SHARE_MESSAGE, "I've been using Halo to build my confidence through guided practice. Give it a try! https://www.halo-speak.com/");
  assert.equal(HALO_SHARE_MESSAGE.split("https://www.halo-speak.com/").length - 1, 1);
  assert.equal(HALO_SHARE_MESSAGE.match(/https?:|halo-speak|vercel|haelo/gi)?.length, 2);
  const sent: unknown[] = [];
  const clipboard = { writeText: async (t: string) => void sent.push(t) };
  assert.equal(await shareHalo({ share: async (d) => void sent.push(d), clipboard }), "native");
  assert.equal(await shareHalo({ clipboard }), "clipboard");
  assert.equal(await shareHalo({ share: async () => { throw { name: "AbortError" }; }, clipboard }), "cancelled");
  assert.equal(await shareHalo({ share: async () => { throw { name: "NotAllowedError" }; }, clipboard }), "clipboard");
  assert.equal(await shareHalo({}), "error");
  assert.deepEqual(sent, [{ text: HALO_SHARE_MESSAGE }, HALO_SHARE_MESSAGE, HALO_SHARE_MESSAGE]);
  console.log("ok sharing");
}
void share();
