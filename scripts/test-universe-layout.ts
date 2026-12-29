/**
 * Nothing in the Universe may overlap, on any supported screen.
 * Element sizes were measured in the browser; the stage and its minimum height
 * are read from celestial.css, so changing either is checked too.
 * Run: npm run test:universe-layout
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  layoutStreakSky,
  SKY_REGIONS,
  type SkySize,
} from "../src/lib/home/streakConstellation";
import { VOICE_PLANETS } from "../src/lib/home/voicePlanets";

type Box = { name: string; x: number; y: number; w: number; h: number; round?: boolean };
const box = (name: string, x: number, y: number, w: number, h: number): Box => ({ name, x, y, w, h });
const circle = (name: string, cx: number, cy: number, d: number): Box => ({
  ...box(name, cx - d / 2, cy - d / 2, d, d),
  round: true,
});
const near = (v: number, from: number, length: number) => Math.min(Math.max(v, from), from + length);
function overlaps(a: Box, b: Box, gap = 0): boolean {
  if (b.round && !a.round) return overlaps(b, a, gap);
  if (a.round) {
    const [cx, cy, r] = [a.x + a.w / 2, a.y + a.h / 2, a.w / 2];
    const bx = b.round ? b.x + b.w / 2 : near(cx, b.x, b.w);
    const by = b.round ? b.y + b.h / 2 : near(cy, b.y, b.h);
    return Math.hypot(cx - bx, cy - by) < r + (b.round ? b.w / 2 : 0) + gap;
  }
  return a.x < b.x + b.w + gap && b.x < a.x + a.w + gap &&
  a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
}

const css = readFileSync("src/app/celestial.css", "utf8");
const px = (rem: string) => Number(rem) * 16;
function rule(selector: string, property: string): string[] {
  const found = [...css.matchAll(new RegExp(`\\${selector} \\{([^}]*)\\}`, "g"))]
    .map((m) => m[1]!.match(new RegExp(`(?:^|[\\s;])${property}: ([^;]+);`))?.[1])
    .filter((v): v is string => Boolean(v));
  assert.ok(found.length > 0, `${selector} ${property} missing`);
  return found;
}
const [wideInset, phoneInset] = rule(".universe-stage", "inset").map((v) => {
  const [top, , bottom] = v.split(" ");
  return { top: px(top!.replace("rem", "")), bottom: px(bottom!.replace("rem", "")) };
});
const [minWide, minTablet, minPhone] = rule(".universe-page", "min-height").map((v) => px(v.replace("rem", "")));

const WIDTHS: Record<SkySize, number[]> = {
  phone: [320, 344, 360, 375, 390, 412, 430, 480, 540, 600, 639],
  tablet: [640, 667, 700, 744, 768, 820, 844, 912, 932, 1023],
  wide: [1024, 1100, 1180, 1280, 1366, 1440, 1536, 1728, 1920, 2560],
};
const MIN: Record<SkySize, number> = { phone: minPhone!, tablet: minTablet!, wide: minWide! };

type Screen = { label: string; size: SkySize; w: number; h: number; top: number; stage: number };
const screens: Screen[] = (Object.keys(WIDTHS) as SkySize[]).flatMap((size) =>
  WIDTHS[size].flatMap((w) =>
    [390, 553, 620, 667, 720, 740, 768, 844, 900, 932, 1024, 1180, 1366, 1440].map((viewport) => {
      const h = Math.max(viewport, MIN[size]);
      const inset = size === "phone" ? phoneInset! : wideInset!;
      return { label: `${w}x${viewport}`, size, w, h, top: inset.top, stage: h - inset.top - inset.bottom };
    }),
  ),
);

function planets({ size, w, top, stage }: Screen): Box[] {
  const phone = size === "phone";
  const orb =
    size === "phone" ? Math.min(84, Math.max(60, 0.16 * w))
    : size === "tablet" ? Math.min(118, Math.max(80, 0.14 * w))
    : 118;
  const label = phone ? 60 : 72;
  return VOICE_PLANETS.flatMap((p) => {
    const cx = ((phone ? p.mobileX : p.x) / 100) * w;
    const cy = top + ((phone ? p.mobileY : p.y) / 100) * stage;
    const y = cy - (orb + (phone ? 19 : 28)) / 2;
    // At rest and at the top of the 6px float.
    return [
      circle(p.label, cx, y + orb / 2, orb),
      circle(p.label, cx, y + orb / 2 - 6, orb),
      box(`${p.label} label`, cx - label / 2, y + orb - 2, label, phone ? 20 : 22),
    ];
  });
}

function controls({ size, w, h, top, stage }: Screen): Box[] {
  const mid = w / 2;
  const voice = top + stage / 2;
  return size === "phone"
    ? [
        circle("My Voice", mid, voice - 13, 104),
        box("My Voice label", mid - 28, voice + 45, 56, 20),
        box("heading", mid - 126, 130, 252, 84),
        box("weekly goal", mid - 59, h - 130, 118, 38),
        box("bottom bar", mid - 104, h - 69, 208, 69),
        box("tools", 12, 62, 132, 40),
        box("Stardust and Decorate", w - 126, 62, 114, 60),
        box("top bar", 0, 0, w, 52),
      ]
    : [
        circle("My Voice", mid, voice - 20, 192),
        box("My Voice label", mid - 36, voice + 84, 72, 24),
        box("heading", mid - 135, 84, 270, 84),
        box("weekly goal", mid - 61, h - 142, 122, 42),
        box("bottom bar", mid - 108, h - 71, 216, 71),
        box("tools", 20, 80, 48, 160),
        box("Stardust, Store and Decorate", w - 172, 84, 148, 69),
        box("top bar", 0, 0, w, 58),
      ];
}

const constellations = ({ size, w, top, stage }: Screen): Box[] =>
  SKY_REGIONS[size].map(([x, y, rw, rh], i) =>
    box(`constellation ${i + 1}`, (x / 100) * w, top + (y / 100) * stage, (rw / 100) * w, (rh / 100) * stage),
  );

/** Collects every clash first, so one run shows the whole picture. */
function expectClear(find: (s: Screen) => [Box, Box][]) {
  const clashes = screens.flatMap((s) => find(s).map(([a, b]) => `${s.label}: ${a.name} / ${b.name}`));
  assert.deepEqual(clashes, []);
}
const between = (a: Box[], b: Box[], gap = 0) =>
  a.flatMap((p) => b.filter((q) => overlaps(p, q, gap)).map((q): [Box, Box] => [p, q]));
const among = (a: Box[], gap = 0) => a.flatMap((p, i) => between([p], a.slice(i + 1), gap));

let passed = 0;
function test(name: string, run: () => void) {
  run();
  passed += 1;
  console.log(`  ok  ${name}`);
}

console.log(`Universe layout, ${screens.length} screens`);

test("planets keep clear of each other, My Voice, and controls", () => {
  expectClear((s) => {
    const orbs = planets(s);
    return [
      ...among(orbs).filter(([a, b]) => !b.name.startsWith(a.name)),
      ...between(orbs, controls(s)),
    ];
  });
});

test("constellations keep clear of planets, controls, and each other", () => {
  expectClear((s) => [
    ...between(constellations(s), [...planets(s), ...controls(s)], 4),
    // Stars reach past the corners of their figure.
    ...among(constellations(s), s.size === "phone" ? 14 : 20),
  ]);
});

test("streak stars stay on screen", () => {
  for (const s of screens) {
    for (const star of layoutStreakSky(120, s.size).stars) {
      const y = s.top + (star.y / 100) * s.stage;
      assert.ok(star.x > 0 && star.x < 100 && y > 0 && y < s.h, `${s.label}: star ${star.index}`);
    }
  }
});

console.log(`\n${passed} passed`);
