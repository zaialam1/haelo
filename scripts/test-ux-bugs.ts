/**
 * Regression tests for the five reported Halo UX bugs.
 * Run: npx tsx scripts/test-ux-bugs.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyzePcmSamples } from "../src/lib/audio/acousticAnalysis";
import {
  buildCustomSignupConfirmPath,
  buildSignupConfirmPath,
} from "../src/lib/auth/signupConfirmEmail";
import {
  SIGNUP_CONFIRM_TTL_MS,
  createSignupConfirmToken,
  signupConfirmExpired,
  signupConfirmTokenMatches,
} from "../src/lib/auth/signupConfirmToken";
import { planetInk } from "../src/lib/home/voicePlanets";
import {
  parseTourState,
  tourRoute,
  tourStateForPath,
} from "../src/lib/onboarding/productTour";
import { buildContentSecurityPolicy } from "../src/lib/security/csp";
import {
  acousticEvidenceIsSufficient,
  pacingEvidenceIsSufficient,
  toneEvidenceIsSufficient,
} from "../src/lib/sessions/speakingInsightsAcoustics";

let passed = 0;
function check(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`ok: ${name}`);
  } catch (error) {
    console.error(`FAIL: ${name}`);
    throw error;
  }
}

function relLum(hex: string): number {
  const value = hex.replace("#", "");
  const rgb = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) / 255);
  const lin = rgb.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lin[0]! + 0.7152 * lin[1]! + 0.0722 * lin[2]!;
}

function contrast(a: string, b: string): number {
  const L1 = relLum(a);
  const L2 = relLum(b);
  const lighter = Math.max(L1, L2);
  const darker = Math.min(L1, L2);
  return (lighter + 0.05) / (darker + 0.05);
}

check("signup confirmation links use a device-independent token hash", () => {
  const path = buildSignupConfirmPath("abcTOKEN", "/home", "signup");
  assert.equal(path, "/auth/confirm?token_hash=abcTOKEN&type=signup&next=%2Fhome");
  const custom = buildCustomSignupConfirmPath("user-1", "rawTOKEN", "/home");
  assert.equal(custom, "/auth/confirm?uid=user-1&token=rawTOKEN&next=%2Fhome");
  const issued = createSignupConfirmToken(1_000);
  assert.equal(signupConfirmTokenMatches(issued.token, issued.hash), true);
  assert.equal(signupConfirmExpired(issued.expiresAt, 1_000 + SIGNUP_CONFIRM_TTL_MS - 1), false);
  assert.equal(signupConfirmExpired(issued.expiresAt, 1_000 + SIGNUP_CONFIRM_TTL_MS), true);
  const source = readFileSync("src/lib/auth/signupActions.ts", "utf8");
  assert.match(source, /sendSignupConfirmEmail/);
  assert.match(source, /admin\.auth\.admin\.createUser/);
  assert.match(source, /captchaCheck: "verify"/);
  assert.doesNotMatch(source, /auth\.signUp\(/);
  assert.doesNotMatch(source, /auth\.updateUser\(/);
  const callback = readFileSync("src/app/auth/callback/page.tsx", "utf8");
  assert.match(callback, /\/auth\/confirmed\?status=login/);
  const confirmed = readFileSync("src/app/auth/confirmed/page.tsx", "utf8");
  assert.match(confirmed, /Email confirmed/);
  assert.match(confirmed, /status === "login"/);
});

check("tour follows Back to Universe instead of trapping the user on Stand", () => {
  const practice = parseTourState(
    JSON.stringify({ step: "practice", planet: "stand" }),
  );
  assert.ok(practice);
  assert.equal(tourRoute(practice!), "/stand");
  const home = tourStateForPath(practice!, "/home");
  assert.equal(home?.step, "planet");
  assert.equal(home?.planet, "stand");
  const journey = tourStateForPath(practice!, "/journey");
  assert.equal(journey?.step, "journey");
  const retry = parseTourState(JSON.stringify({ step: "retry", planet: "stand" }));
  assert.equal(tourRoute({ step: "journey", planet: "stand" }), "/journey");
  assert.equal(retry?.step, "retry");
  const tourUi = readFileSync("src/components/onboarding/ProductTour.tsx", "utf8");
  assert.match(tourUi, /pendingPath/);
  assert.match(tourUi, /navigatingToTourRoute/);
  const connect = tourStateForPath(practice!, "/connect");
  assert.equal(connect?.planet, "connect");
  assert.equal(connect?.step, "practice");
  assert.equal(tourStateForPath(practice!, "/settings"), null);
  const tour = readFileSync("src/components/onboarding/ProductTour.tsx", "utf8");
  assert.doesNotMatch(tour, /if \(route && !onRoute\) router\.push\(route\)/);
  assert.match(tour, /tourStateForPath/);
});

check("CSP allows Turnstile and PostHog assets without wildcards or disabling policy", () => {
  const csp = buildContentSecurityPolicy("noncevalue");
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /script-src 'self' 'nonce-noncevalue' 'strict-dynamic'/);
  assert.match(csp, /https:\/\/challenges\.cloudflare\.com/);
  assert.match(csp, /https:\/\/us-assets\.i\.posthog\.com/);
  assert.match(csp, /https:\/\/eu-assets\.i\.posthog\.com/);
  assert.match(csp, /img-src 'self' data: blob: https:\/\/\*\.supabase\.co https:\/\/challenges\.cloudflare\.com/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.doesNotMatch(csp, /script-src[^;]*\*/);
  assert.doesNotMatch(csp, /unsafe-inline.*script-src|script-src[^;]*unsafe-inline/);
  assert.doesNotMatch(csp, /default-src \*/);
});

check("normal practice audio with thin pitch can still support pacing", () => {
  const sampleRate = 16000;
  const seconds = 6;
  const samples = new Float32Array(sampleRate * seconds);
  for (let i = 0; i < samples.length; i++) {
    const t = i / sampleRate;
    const voiced = t % 0.7 < 0.45;
    samples[i] = voiced ? 0.2 * Math.sin(2 * Math.PI * 180 * t) : 0.01 * Math.sin(2 * Math.PI * 40 * t);
  }
  const metrics = analyzePcmSamples(samples, sampleRate);
  assert.equal(metrics.available, true);
  assert.equal(pacingEvidenceIsSufficient(metrics), true);
  assert.equal(acousticEvidenceIsSufficient(metrics), true);

  const thinPitch = {
    available: true as const,
    quality: "low" as const,
    durationSeconds: 12,
    speechDurationSeconds: 9,
    pauseCount: 3,
    energyVariation: 0.2,
  };
  assert.equal(pacingEvidenceIsSufficient(thinPitch), true);
  assert.equal(toneEvidenceIsSufficient(thinPitch), true);
  assert.equal(
    toneEvidenceIsSufficient({
      available: true,
      quality: "low",
      durationSeconds: 12,
      speechDurationSeconds: 9,
      pauseCount: 3,
    }),
    false,
  );
});

check("text inks meet WCAG AA on Halo surfaces while planet fills stay unchanged", () => {
  const lightSurfaces = ["#fff8f0", "#ffffff", "#efe8f6", "#f5f0f8"];
  const darkSurfaces = ["#221d24", "#332c38", "#2a2233"];
  for (const bg of lightSurfaces) {
    assert.ok(contrast("#8d3d5c", bg) >= 4.5, `express/rose ink on ${bg}`);
    assert.ok(contrast("#5b4b8a", bg) >= 4.5, `stand ink on ${bg}`);
    assert.ok(contrast("#2f5f86", bg) >= 4.5, `connect ink on ${bg}`);
    assert.ok(contrast("#7a4328", bg) >= 4.5, `explore ink on ${bg}`);
    assert.ok(contrast("#7a5a10", bg) >= 4.5, `gold ink on ${bg}`);
    assert.ok(contrast("#5c534c", bg) >= 4.5, `muted on ${bg}`);
  }
  for (const bg of darkSurfaces) {
    assert.ok(contrast("#f0b8d0", bg) >= 4.5, `express ink dark on ${bg}`);
    assert.ok(contrast("#c4b6ea", bg) >= 4.5, `stand ink dark on ${bg}`);
    assert.ok(contrast("#9ec4e4", bg) >= 4.5, `connect ink dark on ${bg}`);
    assert.ok(contrast("#f0c2a8", bg) >= 4.5, `explore ink dark on ${bg}`);
    assert.ok(contrast("#f6d365", bg) >= 4.5, `gold ink dark on ${bg}`);
    assert.ok(contrast("#c4b8ae", bg) >= 4.5, `muted dark on ${bg}`);
    assert.ok(contrast("#b0a59c", bg) >= 4.5, `placeholder dark on ${bg}`);
    assert.ok(contrast("#f0b4b4", bg) >= 4.5, `danger dark on ${bg}`);
  }
  assert.ok(contrast("#9b2c2c", "#fff8f0") >= 4.5, "danger light");
  assert.ok(contrast("#7a5a10", "#efe8f6") >= 3, "gold-ink outline on lilac");
  assert.equal(planetInk("express"), "var(--planet-express-ink)");
  const planets = readFileSync("src/lib/home/voicePlanets.ts", "utf8");
  assert.match(planets, /color: "#E8A0BF"/);
  assert.match(planets, /color: "#5B4B8A"/);
  assert.match(planets, /color: "#6B9BC7"/);
  assert.match(planets, /color: "#E9A98A"/);
});

console.log(`ux bug tests passed (${passed})`);
