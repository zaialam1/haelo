/**
 * Streak stars and page transitions.
 * Run: npm run test:celestial
 */
import assert from "node:assert/strict";
import {
  layoutStreakSky,
  shouldCelebrateStar,
} from "../src/lib/home/streakConstellation";
import type { SkySize } from "../src/lib/home/streakConstellation";
import { resolveScene } from "../src/lib/motion/scenes";

const SIZES: SkySize[] = ["phone", "tablet", "wide"];

let passed = 0;
function test(name: string, run: () => void) {
  run();
  passed += 1;
  console.log(`  ok  ${name}`);
}

console.log("Streak stars");

test("one star per streak day, none without a streak", () => {
  for (const size of SIZES) {
    for (const days of [0, 1, 2, 7, 8, 30, 70, 71, 100, 365]) {
      assert.equal(layoutStreakSky(days, size).stars.length, days);
    }
  }
});

test("stars never move as the streak grows", () => {
  for (const size of SIZES) {
    const full = layoutStreakSky(120, size).stars;
    for (const days of [1, 7, 30, 71]) {
      assert.deepEqual(
        layoutStreakSky(days, size).stars,
        full.slice(0, days),
      );
    }
  }
});

// Staying on screen is checked in pixels by test-universe-layout.ts.
test("stars never stack", () => {
  for (const size of SIZES) {
    const { stars } = layoutStreakSky(70, size);
    const spots = new Set(stars.map((s) => `${s.x.toFixed(1)},${s.y.toFixed(1)}`));
    assert.equal(spots.size, 70);
  }
});

test("lines only join stars that exist", () => {
  for (const days of [1, 5, 7, 12, 30, 90]) {
    const { stars, lines } = layoutStreakSky(days, "wide");
    for (const l of lines) assert.ok(l.from < stars.length && l.to < stars.length);
  }
  assert.equal(layoutStreakSky(1, "wide").lines.length, 0);
});

test("a star is celebrated once a day", () => {
  const today = "2026-12-28";
  assert.equal(shouldCelebrateStar(5, 1, today, null), true);
  const seen = { day: today, count: 5 };
  assert.equal(shouldCelebrateStar(5, 1, today, seen), false, "refresh");
  assert.equal(shouldCelebrateStar(5, 3, today, seen), false, "more sessions");
  assert.equal(shouldCelebrateStar(5, 0, "2026-12-29", seen), false, "no practice yet");
  assert.equal(shouldCelebrateStar(6, 1, "2026-12-29", seen), true, "next day");
  assert.equal(shouldCelebrateStar(1, 1, "2027-01-04", seen), true, "new streak");
  assert.equal(shouldCelebrateStar(0, 0, "2027-01-04", seen), false, "ended streak");
});

console.log("Page transitions");

const scene = (from: string, to: string) => resolveScene(from, to, "fade").variant;

test("each step has its scene", () => {
  assert.equal(resolveScene("/home", "/express", "warp").variant, "warp");
  assert.equal(scene("/connect", "/home"), "return");
  assert.equal(scene("/connect", "/session/connect?prompt=a"), "dive");
  assert.equal(scene("/connect", "/orbits/some-scenario"), "soft");
  assert.equal(scene("/session/connect", "/session/connect/1/review"), "soft");
  assert.equal(scene("/session/connect/1/review", "/session/connect/1/retry"), "soft");
  assert.equal(scene("/session/connect/1/retry", "/session/connect/1/compare"), "align");
  assert.equal(scene("/home", "/decorate"), "fade");
  assert.equal(scene("/journey", "/home"), "fade");
});

test("the reverse zoom lands on the planet", () => {
  const wide = resolveScene("/explore", "/home", "fade");
  assert.deepEqual([wide.originX, wide.originY, wide.accent], [81, 73, "#E9A98A"]);
  const phone = resolveScene("/explore", "/home", "fade", { compact: true });
  assert.deepEqual([phone.originX, phone.originY], [74, 69]);
});

console.log(`\n${passed} checks passed.`);
