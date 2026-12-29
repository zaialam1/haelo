/**
 * Offline tests for the confidence / well-being transformation.
 * Uses synthetic audio and mocked analysis JSON. No API calls.
 */
import assert from "node:assert/strict";
import { analyzePcmSamples } from "../src/lib/audio/acousticAnalysis";
import { validateAcousticMetrics } from "../src/lib/audio/validateAcousticMetrics";
import { VOICE_PLANETS } from "../src/lib/home/voicePlanets";
import { PLANET_PAGES } from "../src/lib/planets/content";
import {
  ALL_PROMPTS,
  getPromptById,
  getPromptTextForLookup,
  getHistoricalPromptText,
  snapshotMatchesCurrentPrompt,
} from "../src/lib/prompts/catalog";
import { buildSessionAnalysisInput } from "../src/lib/sessions/analysisInput";
import { pickGuestPrompt } from "../src/lib/guest/prompts";
import { readFileSync } from "node:fs";
import { selectPrompt } from "../src/lib/prompts/selectors";
import { computeMetricTrend } from "../src/lib/myVoice/trends";
import { LEGACY_PROMPT_TEXTS } from "../src/lib/prompts/legacyTexts";
import { PREVIOUS_BANK_PROMPT_TEXTS } from "../src/lib/prompts/previousBankTexts";
import approvedQuestions from "../src/lib/prompts/approvedQuestions.json";
import { validatePromptBank } from "../src/lib/prompts/validation";
import { ALL_ORBITS, getOrbitByKey } from "../src/lib/orbits/catalog";
import { ORBIT_REGIONS } from "../src/lib/orbits/regions";
import { validateOrbitContent } from "../src/lib/orbits/validation";
import { parseAnalysisJson } from "../src/lib/sessions/analysisProvider";
import { mapAnalysisRow } from "../src/lib/sessions/analysisMap";
import { assessTranscriptDistress } from "../src/lib/safety/distress";
import { JOURNEY_METRIC_LABELS } from "../src/lib/journey/metrics";
import { mapPracticeSessionsToJourneySessions } from "../src/lib/journey/mapSession";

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

function sineTone(opts: {
  seconds: number;
  sampleRate: number;
  hz: number;
  amplitude: number;
  silenceEveryMs?: number;
}): Float32Array {
  const length = Math.round(opts.seconds * opts.sampleRate);
  const samples = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / opts.sampleRate;
    const ms = t * 1000;
    const silent =
      opts.silenceEveryMs != null &&
      Math.floor(ms / opts.silenceEveryMs) % 2 === 1;
    samples[i] = silent ? 0 : Math.sin(2 * Math.PI * opts.hz * t) * opts.amplitude;
  }
  return samples;
}

check("planet taglines match the new purposes", () => {
  assert.equal(
    VOICE_PLANETS.find((p) => p.id === "express")?.tagline,
    "Communicate with confidence.",
  );
  assert.equal(
    VOICE_PLANETS.find((p) => p.id === "stand")?.tagline,
    "Speak up for what matters.",
  );
  assert.equal(
    PLANET_PAGES.connect.shortLine,
    "Build social confidence by exploring how you start conversations, form relationships, and navigate everyday interactions.",
  );
  assert.equal(
    PLANET_PAGES.explore.shortLine,
    "Build self-awareness by reflecting on your values, experiences, identity, and aspirations.",
  );
});

check("prompt bank validates with metadata and standalone wording", () => {
  const result = validatePromptBank(ALL_PROMPTS);
  assert.equal(result.ok, true, JSON.stringify(result.issues.slice(0, 8)));
  assert.equal(ALL_PROMPTS.length, 600);
  for (const prompt of ALL_PROMPTS) {
    assert.ok(prompt.format);
    assert.ok(prompt.prompt.trim().split(/\s+/).length >= 4);
  }
});

check("legacy prompt texts preserve substantially rewritten IDs", () => {
  assert.ok(LEGACY_PROMPT_TEXTS.connect_145);
  assert.notEqual(getPromptById("connect_145")?.prompt, "Why?");
  assert.equal(getPromptTextForLookup("connect_145"), getPromptById("connect_145")?.prompt);
  assert.equal(
    getHistoricalPromptText("connect_145", "Why?"),
    "Why?",
  );
  assert.equal(
    getHistoricalPromptText("connect_145"),
    PREVIOUS_BANK_PROMPT_TEXTS.connect_145,
  );
  assert.notEqual(
    getHistoricalPromptText("connect_145"),
    getPromptById("connect_145")?.prompt,
  );
  assert.equal(
    snapshotMatchesCurrentPrompt("connect_145", LEGACY_PROMPT_TEXTS.connect_145),
    false,
  );
  assert.equal(
    snapshotMatchesCurrentPrompt(
      "connect_145",
      getPromptById("connect_145")?.prompt,
    ),
    true,
  );
});

check("rewritten prompt IDs do not attach new metadata to old snapshots", () => {
  const current = getPromptById("connect_145");
  assert.ok(current);
  const historical = buildSessionAnalysisInput({
    sessionId: "s-legacy",
    planet: "connect",
    promptId: "connect_145",
    promptText: PREVIOUS_BANK_PROMPT_TEXTS.connect_145,
    transcript: "I talk to my sister.",
    sourceType: "planet",
    attemptNumber: 1,
    durationSeconds: 12,
  });
  assert.equal(historical.questionPrompt, PREVIOUS_BANK_PROMPT_TEXTS.connect_145);
  assert.equal(historical.questionContext.promptFormat, null);
  assert.equal(historical.questionContext.psychologicalObjective, null);
  assert.equal(historical.questionContext.displayLevel, null);
  assert.equal(historical.questionContext.category, null);
  assert.equal(historical.questionContext.levelTitle, null);

  const fresh = buildSessionAnalysisInput({
    sessionId: "s-current",
    planet: "connect",
    promptId: "connect_145",
    promptText: current!.prompt,
    transcript: "I talk to my sister.",
    sourceType: "planet",
    attemptNumber: 1,
    durationSeconds: 12,
  });
  assert.equal(fresh.questionContext.promptFormat, current!.format ?? null);
  assert.equal(fresh.questionContext.displayLevel, current!.displayLevel);
  assert.equal(fresh.questionContext.category, current!.category);
  assert.ok(fresh.questionContext.levelTitle);
  assert.ok(fresh.questionContext.psychologicalObjective);
});

check("approved bank keeps 30 questions per level and exact wording", () => {
  const planets = ["express", "stand", "connect", "explore"] as const;
  for (const planet of planets) {
    const approved = approvedQuestions[planet];
    assert.equal(approved.length, 150);
    for (const item of approved) {
      const current = getPromptById(item.id);
      assert.ok(current, item.id);
      assert.equal(current!.prompt, item.prompt);
      assert.equal(current!.displayLevel, item.displayLevel);
      assert.equal(current!.category, item.category);
    }
    for (const level of [1, 2, 3, 4, 5] as const) {
      const levelPrompts = ALL_PROMPTS.filter(
        (p) => p.planet === planet && p.displayLevel === level,
      );
      assert.equal(levelPrompts.length, 30);
      assert.equal(
        levelPrompts.filter((p) => p.category === "real_life_scenario").length,
        15,
      );
      assert.equal(
        levelPrompts.filter((p) => p.category === "introspective").length,
        15,
      );
    }
  }
});

check("regular bank is half scenarios and half reflections", () => {
  const counts = { scenario: 0, reflection: 0, opinion: 0, light: 0 };
  for (const prompt of ALL_PROMPTS) {
    counts[prompt.format ?? "reflection"] += 1;
  }
  assert.equal(counts.scenario, 300);
  assert.equal(counts.reflection, 300);
  assert.equal(counts.opinion, 0);
  assert.equal(counts.light, 0);
});

check("Stand Level 1 stays low-pressure", () => {
  const levelOne = ALL_PROMPTS.filter(
    (p) => p.planet === "stand" && p.displayLevel === 1,
  );
  assert.equal(levelOne.length, 30);
  assert.ok(levelOne.every((p) => p.depth === "light" && p.challenge === "beginner"));
});

check("skip excludes the current prompt when another exists", () => {
  const first = selectPrompt({
    planet: "express",
    planetLevel: 1,
    random: () => 0,
  });
  assert.ok(first);
  const next = selectPrompt({
    planet: "express",
    planetLevel: 1,
    excludePromptId: first!.id,
    random: () => 0,
  });
  assert.ok(next);
  assert.notEqual(next!.id, first!.id);
});

check("guest skip picker does not return the skipped prompt", () => {
  const first = pickGuestPrompt({
    recentPromptIds: [],
    random: () => 0,
  });
  const next = pickGuestPrompt({
    recentPromptIds: [],
    excludePromptId: first.id,
    random: () => 0,
  });
  assert.notEqual(next.id, first.id);
});

check("mixed Journey metric versions are not treated as one trend", () => {
  const samples = [
    { recordedAt: "2026-01-01T00:00:00.000Z", metricsVersion: "1", metrics: [{ metric: "directness" as const, score: 20, level: 1 as const, status: "scored" as const }] },
    { recordedAt: "2026-01-02T00:00:00.000Z", metricsVersion: "1", metrics: [{ metric: "directness" as const, score: 22, level: 2 as const, status: "scored" as const }] },
    { recordedAt: "2026-01-03T00:00:00.000Z", metricsVersion: "2", metrics: [{ metric: "directness" as const, score: 80, level: 4 as const, status: "scored" as const }] },
    { recordedAt: "2026-01-04T00:00:00.000Z", metricsVersion: "2", metrics: [{ metric: "directness" as const, score: 82, level: 5 as const, status: "scored" as const }] },
  ];
  const trend = computeMetricTrend("directness", samples);
  assert.equal(trend.direction, "insufficient");
});

check("new orbit region and ten digital orbits exist", () => {
  assert.equal(ORBIT_REGIONS.length, 5);
  assert.ok(ORBIT_REGIONS.some((r) => r.key === "life_in_a_digital_world"));
  const digital = ALL_ORBITS.filter(
    (o) => o.regionKey === "life_in_a_digital_world",
  );
  assert.equal(digital.length, 10);
  assert.equal(digital.every((o) => o.questions.length === 6), true);
  assert.ok(getOrbitByKey("digital_comparing_myself_to_others"));
  const result = validateOrbitContent(ALL_ORBITS);
  assert.equal(result.ok, true, JSON.stringify(result.issues.slice(0, 8)));
});

check("synthetic voiced audio yields available acoustic metrics", () => {
  const samples = sineTone({
    seconds: 2.4,
    sampleRate: 16000,
    hz: 180,
    amplitude: 0.3,
    silenceEveryMs: 400,
  });
  const metrics = analyzePcmSamples(samples, 16000);
  assert.equal(metrics.available, true);
  if (metrics.available) {
    assert.ok((metrics.durationSeconds ?? 0) > 2);
    assert.ok((metrics.pauseCount ?? 0) >= 1);
    assert.ok(metrics.quality);
  }
});

check("silent audio is unavailable rather than invented", () => {
  const samples = new Float32Array(16000);
  const metrics = analyzePcmSamples(samples, 16000);
  assert.equal(metrics.available, false);
});

check("server validation drops impossible acoustic values", () => {
  const validated = validateAcousticMetrics({
    available: true,
    durationSeconds: 12,
    pauseCount: 3,
    pitchVariation: 99,
    energyVariation: 0.4,
  });
  assert.equal(validated.available, true);
  if (validated.available) {
    assert.equal(validated.pitchVariation, undefined);
    assert.equal(validated.energyVariation, 0.4);
  }
});

check("analysis parser accepts the four-section schema", () => {
  const transcript =
    "My grandfather taught me to ride a bike. He means a lot to me.";
  const parsed = parseAnalysisJson(
    {
      strength: {
        title: "A specific memory",
        description: "The bike story gave the speech a concrete moment.",
      },
      content: {
        title: "The point came late",
        description: "The main message arrived after several memories.",
      },
      delivery: {
        title: "Pace stayed even",
        description: "The transcript and timing do not show a rushed ending.",
      },
      evidence: [{ text: "He means a lot to me." }],
      experiment: {
        title: "Open with the point",
        instruction: "Start by saying what he means to you.",
      },
      journeyMetrics: [
        {
          metric: "voice_confidence",
          score: 62,
          level: 4,
          status: "scored",
        },
        {
          metric: "expressiveness",
          score: 58,
          level: 3,
          status: "scored",
        },
      ],
    },
    transcript,
    false,
    { planet: "express" },
  );
  assert.equal(parsed.content?.title, "The point came late");
  // Delivery notes keep their text and always sit under one plain heading.
  assert.equal(parsed.delivery?.title, "Speaking insights");
  assert.equal(
    parsed.delivery?.description,
    "The transcript and timing do not show a rushed ending.",
  );
  assert.equal(parsed.speakingInsights?.body, parsed.delivery?.description);
  assert.equal(parsed.observation.title, "The point came late");
});

check("historical analysis rows still render without new columns", () => {
  const mapped = mapAnalysisRow({
    id: "a1",
    session_id: "s1",
    status: "ready",
    strength_title: "Clear ask",
    strength_description: "You said what you wanted.",
    observation_title: "The ask came last",
    observation_description: "The request arrived after a long setup.",
    evidence: [{ text: "I want them to stop." }],
    experiment_title: "Lead with it",
    experiment_instruction: "Start with the request.",
    comparison_observation: null,
    created_at: new Date().toISOString(),
    completed_at: new Date().toISOString(),
  });
  assert.equal(mapped?.observation?.title, "The ask came last");
  assert.equal(mapped?.content?.title, "The ask came last");
  assert.equal(mapped?.delivery, undefined);
});

check("Journey keeps historical analysis content and four-section fields", () => {
  const sessions = mapPracticeSessionsToJourneySessions([
    {
      id: "s-hist",
      user_id: "u1",
      planet: "stand",
      prompt_id: "stand_001",
      prompt_text_snapshot: "Say what you need.",
      status: "completed",
      source: "planet",
      orbit_key: null,
      orbit_question_key: null,
      user_orbit_progress_id: null,
      orbit_version: null,
      user_reflection: null,
      feeling_reflection: null,
      sounded_like_you: null,
      authenticity_choice: null,
      analysis_status: "ready",
      created_at: "2026-01-01T00:00:00.000Z",
      completed_at: "2026-01-01T00:01:00.000Z",
      session_attempts: [
        {
          id: "a1",
          session_id: "s-hist",
          attempt_number: 1,
          storage_path: "path",
          mime_type: "audio/webm",
          file_size_bytes: 1000,
          duration_seconds: 12,
          transcript: "I want them to stop.",
          transcript_status: "ready",
          created_at: "2026-01-01T00:00:00.000Z",
        },
      ],
      session_analyses: {
        id: "an1",
        session_id: "s-hist",
        status: "ready",
        strength_title: "Clear ask",
        strength_description: "You said what you wanted.",
        observation_title: "The ask came last",
        observation_description: "The request arrived after a long setup.",
        evidence: [{ text: "I want them to stop." }],
        experiment_title: "Lead with it",
        experiment_instruction: "Start with the request.",
        comparison_observation: null,
        created_at: "2026-01-01T00:01:00.000Z",
        completed_at: "2026-01-01T00:01:00.000Z",
      },
    },
  ]);
  const journey = sessions[0]!;
  assert.equal(journey.analysisObservation?.title, "The ask came last");
  assert.equal(journey.analysisContent?.title, "The ask came last");
  assert.equal(journey.analysisStrength?.description, "You said what you wanted.");
  assert.equal(journey.analysisDelivery, null);
});

check("explicit distress is flagged; ordinary stress is not", () => {
  assert.equal(
    assessTranscriptDistress("I want to kill myself tonight.").flagged,
    true,
  );
  assert.equal(
    assessTranscriptDistress("I don't want to be alive anymore.").flagged,
    true,
  );
  assert.equal(
    assessTranscriptDistress("My dad hits me and I am not safe at home.").flagged,
    true,
  );
  assert.equal(
    assessTranscriptDistress("I was raped and I don't know who to tell.").flagged,
    true,
  );
  assert.equal(
    assessTranscriptDistress("I had a stressful day and felt left out.").flagged,
    false,
  );
  assert.equal(
    assessTranscriptDistress("I paused a lot and said um.").flagged,
    false,
  );
  assert.equal(
    assessTranscriptDistress("This homework is going to kill me.").flagged,
    false,
  );
  assert.equal(
    assessTranscriptDistress("He's going to kill me if I go home.").flagged,
    true,
  );
  assert.equal(
    assessTranscriptDistress("I could kill myself laughing at that joke.").flagged,
    false,
  );
  assert.equal(
    assessTranscriptDistress("I cut myself shaving this morning.").flagged,
    false,
  );
  assert.equal(
    assessTranscriptDistress("We watched Suicide Squad after school.").flagged,
    false,
  );
  assert.equal(
    assessTranscriptDistress("I'm dying of embarrassment.").flagged,
    false,
  );
});

check("professionals cannot query comfort check-ins or acoustic metrics", () => {
  const files = [
    "src/lib/professional/data.ts",
    "src/lib/recommendations/data.ts",
    "src/lib/recommendations/actions.ts",
    "src/app/professional/page.tsx",
    "src/app/professional/home/page.tsx",
    "src/app/professional/connections/page.tsx",
    "src/app/professional/recommend/page.tsx",
  ];
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    assert.equal(source.includes("comfort_"), false, file);
    assert.equal(source.includes("acoustic_metrics"), false, file);
    assert.equal(source.includes('from("sessions")'), false, file);
    assert.equal(source.includes('from("session_attempts")'), false, file);
    assert.equal(source.includes('from("session_analyses")'), false, file);
  }
});

check("journey label no longer says Voice Confidence", () => {
  assert.equal(JOURNEY_METRIC_LABELS.voice_confidence, "Message steadiness");
});

console.log(`\n${passed} confidence-platform tests passed.`);
