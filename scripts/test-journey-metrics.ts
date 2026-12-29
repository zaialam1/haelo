/**
 * Offline tests for Journey metrics parse and levels, orbit averages, a timeline
 * layout that never reflects a score, and session details that never show one.
 */
import assert from "node:assert/strict";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JourneySessionDetail } from "../src/components/journey/JourneySessionDetail";
import {
  buildJourneyViewModel,
  decorativeY,
  layoutJourneyNodes,
} from "../src/lib/journey/layout";
import {
  averageOrbitVoiceConfidence,
  expectedMetricsForPlanet,
  JOURNEY_METRIC_LABELS,
  scoreToLevel,
} from "../src/lib/journey/metrics";
import type { JourneySession } from "../src/lib/journey/types";
import { parseAnalysisJson } from "../src/lib/sessions/analysisProvider";
import {
  hasInsufficientJourneyEvidence,
  parseJourneyMetrics,
} from "../src/lib/sessions/journeyMetricsParse";
import { buildAnalysisUserPayload } from "../src/lib/sessions/analysisPrompt";
import { buildSessionAnalysisInput } from "../src/lib/sessions/analysisInput";

let passed = 0;
function check(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`ok — ${name}`);
  } catch (e) {
    console.error(`FAIL — ${name}`);
    throw e;
  }
}

check("scoreToLevel bands match 1–20 … 81–100", () => {
  assert.equal(scoreToLevel(1), 1);
  assert.equal(scoreToLevel(20), 1);
  assert.equal(scoreToLevel(21), 2);
  assert.equal(scoreToLevel(40), 2);
  assert.equal(scoreToLevel(41), 3);
  assert.equal(scoreToLevel(60), 3);
  assert.equal(scoreToLevel(61), 4);
  assert.equal(scoreToLevel(80), 4);
  assert.equal(scoreToLevel(81), 5);
  assert.equal(scoreToLevel(100), 5);
});

check("session details show feedback but never a rating", () => {
  const render = (score: number | null) =>
    renderToStaticMarkup(
      createElement(
        AppRouterContext.Provider,
        { value: {} as never },
        createElement(JourneySessionDetail, {
          session: session({
            sessionId: "rated",
            recordedAt: "2026-08-01T12:00:00.000Z",
            planet: "express",
            haloObservation: "The bike story made it concrete.",
            journeyMetrics:
              score == null
                ? null
                : [
                    { metric: "voice_confidence", score, level: scoreToLevel(score), status: "scored" },
                    { metric: "expressiveness", score, level: scoreToLevel(score), status: "scored" },
                  ],
          }),
        }),
      ),
    );
  const unscored = render(null);
  assert.match(unscored, /Feedback/);
  // Identical markup, so no score, level, or label can be reaching the page.
  for (const score of [3, 37, 58, 77, 96]) assert.equal(render(score), unscored);
  assert.doesNotMatch(unscored, /Journey Lens/i);
  for (const label of Object.values(JOURNEY_METRIC_LABELS)) {
    assert.equal(unscored.includes(label), false, label);
  }
});

check("planet expected metrics always include voice_confidence", () => {
  for (const planet of ["stand", "connect", "explore", "express"] as const) {
    const keys = expectedMetricsForPlanet(planet);
    assert.equal(keys[0], "voice_confidence");
    assert.equal(keys.length, 2);
  }
  assert.deepEqual(expectedMetricsForPlanet("stand"), [
    "voice_confidence",
    "directness",
  ]);
  assert.deepEqual(expectedMetricsForPlanet("connect"), [
    "voice_confidence",
    "listener_clarity",
  ]);
});

check("parseJourneyMetrics fills missing as insufficient_data", () => {
  const metrics = parseJourneyMetrics([], "stand");
  assert.equal(metrics.length, 2);
  assert.ok(metrics.every((m) => m.status === "insufficient_data"));
});

check("parseJourneyMetrics derives level from score", () => {
  const metrics = parseJourneyMetrics(
    [
      { metric: "voice_confidence", score: 73, level: 2, status: "scored" },
      { metric: "directness", score: 55, status: "scored" },
    ],
    "stand",
  );
  assert.equal(metrics[0]!.level, 4);
  assert.equal(metrics[1]!.level, 3);
});

check("short transcript forces insufficient evidence", () => {
  assert.equal(hasInsufficientJourneyEvidence("hi", null), true);
  assert.equal(
    hasInsufficientJourneyEvidence(
      "I want them to stop joking about my voice right now please.",
      { wordCount: 12, durationSeconds: 10, wordsPerMinute: 72, sentenceCount: 1, hedgeCounts: {}, hedgeTotal: 0, fillerCounts: {}, fillerTotal: 0, repeatedWordPairs: 0 },
    ),
    false,
  );
});

check("parseAnalysisJson includes journeyMetrics for Stand", () => {
  const transcript =
    "I don't want them to keep joking about it. Please stop.";
  const parsed = parseAnalysisJson(
    {
      strength: { title: "Clear", description: "You named it." },
      observation: {
        title: "Direct",
        description: 'You said "Please stop."',
      },
      evidence: [{ text: "Please stop." }],
      experiment: { title: "Lead", instruction: "Start with the ask." },
      journeyMetrics: [
        { metric: "voice_confidence", score: 68, status: "scored" },
        { metric: "directness", score: 77, status: "scored" },
      ],
    },
    transcript,
    false,
    { planet: "stand" },
  );
  assert.equal(parsed.journeyMetrics.length, 2);
  assert.equal(parsed.journeyMetrics[0]!.metric, "voice_confidence");
  assert.equal(parsed.journeyMetrics[1]!.metric, "directness");
  assert.equal(parsed.journeyMetrics[1]!.score, 77);
  assert.equal(parsed.journeyMetrics[1]!.level, 4);
});

check("analysis payload schema includes journeyMetrics", () => {
  const input = buildSessionAnalysisInput({
    sessionId: "s1",
    planet: "express",
    promptText: "Tell a story.",
    transcript: "Last week I told my friend how quiet I felt at lunch and why it mattered.",
    sourceType: "planet",
    attemptNumber: 1,
    durationSeconds: 20,
  });
  const payload = buildAnalysisUserPayload(input);
  assert.ok(payload.journeyScoring);
  assert.ok((payload.schema as { journeyMetrics?: unknown }).journeyMetrics);
  assert.deepEqual(
    (payload.journeyScoring as { requiredMetrics: string[] }).requiredMetrics,
    ["voice_confidence", "expressiveness"],
  );
});

function session(
  partial: Partial<JourneySession> & Pick<JourneySession, "sessionId" | "recordedAt" | "planet">,
): JourneySession {
  return {
    planetLabel: partial.planet,
    prompt: "prompt",
    promptId: null,
    sessionType: "main",
    clips: [],
    userReflection: null,
    haloObservation: null,
    voiceNotes: [],
    themeLabel: null,
    changeObservation: null,
    ...partial,
  };
}

check("orbit cluster average requires enough valid scores", () => {
  assert.equal(averageOrbitVoiceConfidence([70, 80, null, 60, 50, 90]), 70);
  assert.equal(averageOrbitVoiceConfidence([70, 80, null]), null);
  assert.equal(averageOrbitVoiceConfidence([40, 50, 60, 70]), 55);
});

/** `count` Stand sessions, a day apart unless told otherwise. */
function timeline(count: number, score: (i: number) => number | null, stepHours = 24) {
  const start = Date.parse("2026-08-01T12:00:00.000Z");
  return Array.from({ length: count }, (_, i) => {
    const value = score(i);
    return session({
      sessionId: `t${i}`,
      recordedAt: new Date(start + i * stepHours * 3_600_000).toISOString(),
      planet: "stand",
      journeyMetrics:
        value == null
          ? null
          : [
              { metric: "voice_confidence", score: value, level: scoreToLevel(value), status: "scored" },
              { metric: "directness", score: value, level: scoreToLevel(value), status: "scored" },
            ],
    });
  });
}
const place = (nodes: { x: number; y: number; size: number }[]) =>
  nodes.map(({ x, y, size }) => ({ x, y, size }));

check("scores never change where or how a star is drawn", () => {
  const low = layoutJourneyNodes(timeline(30, () => 5));
  const high = layoutJourneyNodes(timeline(30, () => 98));
  const rising = layoutJourneyNodes(timeline(30, (i) => 1 + i * 3));
  const unscored = layoutJourneyNodes(timeline(30, () => null));
  assert.deepEqual(place(high), place(low));
  assert.deepEqual(place(rising), place(low));
  assert.deepEqual(place(unscored), place(low));
});

check("layout leaves stored scores and dates untouched", () => {
  const sessions = timeline(6, (i) => 20 + i);
  const before = structuredClone(sessions);
  const nodes = layoutJourneyNodes(sessions);
  assert.deepEqual(sessions, before);
  nodes.forEach((n, i) => {
    assert.deepEqual(n.journeyMetrics, before[i]!.journeyMetrics);
    assert.equal(n.recordedAt, before[i]!.recordedAt);
  });
});

check("the path drifts without trending up or down", () => {
  const ys = Array.from({ length: 200 }, (_, i) => decorativeY(i));
  assert.ok(ys.every((y) => y > 0.15 && y < 0.85));
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
  assert.ok(Math.abs(mean(ys.slice(0, 100)) - mean(ys.slice(100))) < 0.02);
});

check("a new session leaves earlier heights alone", () => {
  const before = layoutJourneyNodes(timeline(12, () => 50));
  const after = layoutJourneyNodes(timeline(13, () => 50));
  before.forEach((n, i) => assert.equal(after[i]!.y, n.y));
});

check("stars stay in time order with room between them", () => {
  // Twenty sessions minutes apart, then one two months later.
  const burst = timeline(20, () => 50, 0.1);
  const late = session({
    sessionId: "late",
    recordedAt: "2026-10-01T12:00:00.000Z",
    planet: "stand",
  });
  const nodes = layoutJourneyNodes([...burst, late]);
  const even = 0.88 / (nodes.length - 1);
  for (let i = 1; i < nodes.length; i++) {
    assert.ok(nodes[i]!.x - nodes[i - 1]!.x >= even * 0.49);
  }
  const gap = (i: number) => nodes[i]!.x - nodes[i - 1]!.x;
  assert.ok(gap(20) > gap(10) * 5, "a long break still reads as a long break");
});

check("buildJourneyViewModel stores filter", () => {
  const model = buildJourneyViewModel([], { filter: "explore" });
  assert.equal(model.filter, "explore");
});

console.log(`\n${passed} checks passed.`);
