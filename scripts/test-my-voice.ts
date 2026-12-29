/**
 * Offline tests for My Voice thresholds, parsing, trends, and eligibility.
 */
import assert from "node:assert/strict";
import type { SessionWithAttempts } from "../src/lib/sessions/types";
import {
  decideMyVoiceRefresh,
  formatMyVoiceUpdatedLabel,
  MY_VOICE_BEGINNING_MAX_SESSIONS,
  MY_VOICE_MIN_SESSIONS_FOR_SYNTHESIS,
  MY_VOICE_NEW_SESSIONS_TO_REFRESH,
  myVoicePhaseFromSessionCount,
  summaryMayIncludeFlaggedSession,
} from "../src/lib/myVoice/thresholds";
import {
  parseGeneratedMyVoiceJson,
  parseStoredMyVoiceContent,
  assertMyVoiceLengthReasonable,
} from "../src/lib/myVoice/parse";
import { computeMetricTrend } from "../src/lib/myVoice/trends";
import {
  buildMyVoiceSynthesisInput,
  planetCoverageFromSessions,
  questionKindForSession,
  latestSafetyExclusionAt,
  selectEligibleMyVoiceSessions,
} from "../src/lib/myVoice/evidence";
import {
  encouragesGuessingOthersMinds,
  removeGuessingOthersMinds,
} from "../src/lib/myVoice/othersMinds";
import { sessionHasSafetyConcern } from "../src/lib/safety/sessionSafety";
import { DISTRESS_SUPPORT_COPY } from "../src/lib/safety/distress";
import { mapPracticeSessionsToJourneySessions } from "../src/lib/journey/mapSession";
import { buildMyVoiceAcousticEvidence } from "../src/lib/myVoice/acoustics";
import { MY_VOICE_SYSTEM_PROMPT } from "../src/lib/myVoice/prompt";
import { MY_VOICE_PROMPT_VERSION } from "../src/lib/myVoice/thresholds";
import { isAdaptiveMyVoiceContent } from "../src/lib/myVoice/types";
import type { JourneyMetricResult } from "../src/lib/journey/metrics";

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

function session(partial: {
  id: string;
  planet?: "connect" | "stand" | "explore" | "express";
  source?: "planet" | "daily" | "orbit";
  status?: "completed" | "in_progress";
  completed_at?: string;
  orbit_question_key?: string | null;
  user_orbit_progress_id?: string | null;
  prompt_id?: string;
  prompt_text_snapshot?: string;
  transcript?: string | null;
  firstTranscript?: string | null;
  safety_flag?: string | null;
}): SessionWithAttempts {
  const attempts = [];
  if (partial.firstTranscript) {
    attempts.push({
      id: `${partial.id}-a1`,
      session_id: partial.id,
      attempt_number: 1,
      storage_path: "a1",
      mime_type: "audio/webm",
      file_size_bytes: 1,
      duration_seconds: 20,
      transcript: partial.firstTranscript,
      transcript_status: "ready" as const,
      created_at: partial.completed_at ?? "2026-08-01T12:00:00.000Z",
    });
  }
  attempts.push({
    id: `${partial.id}-a${partial.firstTranscript ? 2 : 1}`,
    session_id: partial.id,
    attempt_number: partial.firstTranscript ? 2 : 1,
    storage_path: "a",
    mime_type: "audio/webm",
    file_size_bytes: 1,
    duration_seconds: 20,
    transcript: partial.transcript ?? "I like drawing after school.",
    transcript_status: "ready" as const,
    created_at: partial.completed_at ?? "2026-08-01T12:00:00.000Z",
  });
  return {
    id: partial.id,
    user_id: "user-1",
    planet: partial.planet ?? "stand",
    prompt_id: partial.prompt_id ?? "p1",
    prompt_text_snapshot: partial.prompt_text_snapshot ?? "Say something",
    status: partial.status ?? "completed",
    source: partial.source ?? "planet",
    orbit_key: partial.source === "orbit" ? "figuring_things_out" : null,
    orbit_question_key: partial.orbit_question_key ?? null,
    user_orbit_progress_id: partial.user_orbit_progress_id ?? null,
    orbit_version: partial.source === "orbit" ? 1 : null,
    user_reflection: null,
    feeling_reflection: null,
    sounded_like_you: null,
    authenticity_choice: null,
    analysis_status: "ready",
    created_at: partial.completed_at ?? "2026-08-01T12:00:00.000Z",
    completed_at: partial.completed_at ?? "2026-08-01T12:00:00.000Z",
    session_attempts: attempts,
    session_analyses: partial.safety_flag
      ? [
          {
            id: `${partial.id}-analysis`,
            session_id: partial.id,
            status: "ready",
            strength_title: null,
            strength_description: null,
            observation_title: null,
            observation_description: null,
            safety_flag: partial.safety_flag,
            evidence: null,
            experiment_title: null,
            experiment_instruction: null,
            comparison_observation: null,
            created_at: partial.completed_at ?? "2026-08-01T12:00:00.000Z",
            completed_at: partial.completed_at ?? "2026-08-01T12:00:00.000Z",
          },
        ]
      : undefined,
  };
}

function scored(metric: JourneyMetricResult["metric"], score: number): JourneyMetricResult {
  return {
    metric,
    score,
    level: 3,
    status: "scored",
  };
}

// --- Thresholds / phases ---

check("0 sessions → empty phase", () => {
  assert.equal(myVoicePhaseFromSessionCount(0), "empty");
});

check("1–4 sessions → beginning (no AI synthesis)", () => {
  assert.equal(MY_VOICE_BEGINNING_MAX_SESSIONS, 4);
  assert.equal(myVoicePhaseFromSessionCount(1), "beginning");
  assert.equal(myVoicePhaseFromSessionCount(2), "beginning");
  assert.equal(myVoicePhaseFromSessionCount(3), "beginning");
  assert.equal(myVoicePhaseFromSessionCount(4), "beginning");
});

check("5+ sessions → eligible for synthesis", () => {
  assert.equal(MY_VOICE_MIN_SESSIONS_FOR_SYNTHESIS, 5);
  assert.equal(myVoicePhaseFromSessionCount(5), "eligible");
  assert.equal(myVoicePhaseFromSessionCount(24), "eligible");
});

check("refresh: missing cache with enough history → generate", () => {
  const d = decideMyVoiceRefresh({
    eligibleSessionCount: 8,
    completedOrbitCount: 0,
    latestSessionAt: "2026-08-06T12:00:00.000Z",
    cached: null,
  });
  assert.equal(d.shouldGenerate, true);
  if (d.shouldGenerate) assert.equal(d.reason, "missing");
});

check("refresh: insufficient history never generates", () => {
  const d = decideMyVoiceRefresh({
    eligibleSessionCount: 3,
    completedOrbitCount: 1,
    latestSessionAt: "2026-08-06T12:00:00.000Z",
    cached: null,
  });
  assert.equal(d.shouldGenerate, false);
  if (!d.shouldGenerate) assert.equal(d.reason, "insufficient_history");
});

check("refresh: cache fresh under new-session threshold", () => {
  const d = decideMyVoiceRefresh({
    eligibleSessionCount: 10,
    completedOrbitCount: 1,
    latestSessionAt: "2026-08-06T12:00:00.000Z",
    cached: {
      sessionCountAtGeneration: 9,
      completedOrbitCountAtGeneration: 1,
      latestSessionAtGeneration: "2026-08-05T12:00:00.000Z",
      status: "ready",
      promptVersion: MY_VOICE_PROMPT_VERSION,
    },
  });
  assert.equal(d.shouldGenerate, false);
  if (!d.shouldGenerate) assert.equal(d.reason, "cache_fresh");
});

check("refresh: outdated prompt version regenerates", () => {
  const d = decideMyVoiceRefresh({
    eligibleSessionCount: 10,
    completedOrbitCount: 1,
    latestSessionAt: "2026-08-06T12:00:00.000Z",
    cached: {
      sessionCountAtGeneration: 10,
      completedOrbitCountAtGeneration: 1,
      latestSessionAtGeneration: "2026-08-06T12:00:00.000Z",
      status: "ready",
      promptVersion: "1",
    },
  });
  assert.equal(d.shouldGenerate, true);
  if (d.shouldGenerate) assert.equal(d.reason, "prompt_updated");
});

check("refresh: enough new sessions triggers update", () => {
  assert.equal(MY_VOICE_NEW_SESSIONS_TO_REFRESH, 4);
  const d = decideMyVoiceRefresh({
    eligibleSessionCount: 14,
    completedOrbitCount: 1,
    latestSessionAt: "2026-08-06T12:00:00.000Z",
    cached: {
      sessionCountAtGeneration: 10,
      completedOrbitCountAtGeneration: 1,
      latestSessionAtGeneration: "2026-08-01T12:00:00.000Z",
      status: "ready",
      promptVersion: MY_VOICE_PROMPT_VERSION,
    },
  });
  assert.equal(d.shouldGenerate, true);
  if (d.shouldGenerate) assert.equal(d.reason, "new_sessions");
});

check("refresh: new completed Orbit triggers update", () => {
  const d = decideMyVoiceRefresh({
    eligibleSessionCount: 12,
    completedOrbitCount: 2,
    latestSessionAt: "2026-08-06T12:00:00.000Z",
    cached: {
      sessionCountAtGeneration: 12,
      completedOrbitCountAtGeneration: 1,
      latestSessionAtGeneration: "2026-08-06T12:00:00.000Z",
      status: "ready",
      promptVersion: MY_VOICE_PROMPT_VERSION,
    },
  });
  assert.equal(d.shouldGenerate, true);
  if (d.shouldGenerate) assert.equal(d.reason, "new_completed_orbit");
});

check("updated label is subtle and non-numeric-score", () => {
  assert.equal(formatMyVoiceUpdatedLabel(24), "Updated after 24 sessions");
  assert.doesNotMatch(formatMyVoiceUpdatedLabel(24), /\/100|%|score/i);
});

// --- Eligibility / orbit canonical / coverage ---

check("brand-new user: zero eligible sessions", () => {
  const eligible = selectEligibleMyVoiceSessions([]);
  assert.equal(eligible.length, 0);
});

check("orbit retries: only earliest canonical per question counts", () => {
  const eligible = selectEligibleMyVoiceSessions([
    session({
      id: "orbit-q1-first",
      source: "orbit",
      planet: "stand",
      orbit_question_key: "q1",
      user_orbit_progress_id: "prog-1",
      completed_at: "2026-08-01T10:00:00.000Z",
    }),
    session({
      id: "orbit-q1-retry-session",
      source: "orbit",
      planet: "stand",
      orbit_question_key: "q1",
      user_orbit_progress_id: "prog-1",
      completed_at: "2026-08-01T11:00:00.000Z",
    }),
    session({
      id: "orbit-q2",
      source: "orbit",
      planet: "explore",
      orbit_question_key: "q2",
      user_orbit_progress_id: "prog-1",
      completed_at: "2026-08-01T12:00:00.000Z",
    }),
    session({
      id: "planet-stand",
      source: "planet",
      planet: "stand",
      completed_at: "2026-08-02T12:00:00.000Z",
    }),
  ]);
  assert.equal(eligible.length, 3);
  assert.ok(eligible.some((s) => s.id === "orbit-q1-first"));
  assert.ok(!eligible.some((s) => s.id === "orbit-q1-retry-session"));
});

check("uneven coverage: Stand heavy, Connect zero", () => {
  const sessions = [
    ...Array.from({ length: 8 }, (_, i) =>
      session({
        id: `stand-${i}`,
        planet: "stand",
        completed_at: `2026-08-0${(i % 9) + 1}T12:00:00.000Z`,
      }),
    ),
    session({ id: "explore-1", planet: "explore", completed_at: "2026-08-10T12:00:00.000Z" }),
  ];
  const coverage = planetCoverageFromSessions(selectEligibleMyVoiceSessions(sessions));
  assert.equal(coverage.stand, 8);
  assert.equal(coverage.explore, 1);
  assert.equal(coverage.connect, 0);
  assert.equal(coverage.express, 0);
});

check("in-progress sessions are excluded", () => {
  const eligible = selectEligibleMyVoiceSessions([
    session({ id: "done", status: "completed" }),
    session({ id: "wip", status: "in_progress" }),
  ]);
  assert.equal(eligible.length, 1);
  assert.equal(eligible[0]!.id, "done");
});

// --- Trends (internal; no UI numbers) ---

check("metric trend insufficient under 4 samples", () => {
  const trend = computeMetricTrend("directness", [
    { recordedAt: "2026-08-01T00:00:00.000Z", metrics: [scored("directness", 40)] },
    { recordedAt: "2026-08-02T00:00:00.000Z", metrics: [scored("directness", 50)] },
  ]);
  assert.equal(trend.direction, "insufficient");
});

check("metric trend rising when recent median clearly higher", () => {
  const trend = computeMetricTrend("directness", [
    { recordedAt: "2026-08-01T00:00:00.000Z", metrics: [scored("directness", 35)] },
    { recordedAt: "2026-08-02T00:00:00.000Z", metrics: [scored("directness", 38)] },
    { recordedAt: "2026-08-03T00:00:00.000Z", metrics: [scored("directness", 40)] },
    { recordedAt: "2026-08-04T00:00:00.000Z", metrics: [scored("directness", 70)] },
    { recordedAt: "2026-08-05T00:00:00.000Z", metrics: [scored("directness", 72)] },
    { recordedAt: "2026-08-06T00:00:00.000Z", metrics: [scored("directness", 75)] },
  ]);
  assert.equal(trend.direction, "rising");
  assert.doesNotMatch(trend.note, /\b\d{2,3}\b/);
});

check("metric trend stable when periods similar", () => {
  const trend = computeMetricTrend("voice_confidence", [
    { recordedAt: "2026-08-01T00:00:00.000Z", metrics: [scored("voice_confidence", 55)] },
    { recordedAt: "2026-08-02T00:00:00.000Z", metrics: [scored("voice_confidence", 57)] },
    { recordedAt: "2026-08-03T00:00:00.000Z", metrics: [scored("voice_confidence", 54)] },
    { recordedAt: "2026-08-04T00:00:00.000Z", metrics: [scored("voice_confidence", 56)] },
    { recordedAt: "2026-08-05T00:00:00.000Z", metrics: [scored("voice_confidence", 55)] },
    { recordedAt: "2026-08-06T00:00:00.000Z", metrics: [scored("voice_confidence", 58)] },
  ]);
  assert.equal(trend.direction, "stable");
});

check("retakes stay on the same session and do not inflate counts", () => {
  const eligible = selectEligibleMyVoiceSessions([
    session({
      id: "stand-1",
      firstTranscript: "I guess I need more time.",
      transcript: "I need until Friday to finish this properly.",
    }),
    session({ id: "stand-2", completed_at: "2026-08-02T12:00:00.000Z" }),
  ]);
  assert.equal(eligible.length, 2);
  const input = buildMyVoiceSynthesisInput({
    eligibleSessions: eligible,
    orbitSummaries: [],
  });
  assert.ok(input);
  assert.equal(input!.totalSessions, 2);
  assert.equal(
    input!.responses[0]!.firstAttemptTranscript,
    "I guess I need more time.",
  );
  assert.equal(
    input!.responses[0]!.transcript,
    "I need until Friday to finish this properly.",
  );
});

check("historical question snapshots are kept as stored", () => {
  const historical =
    "Describe a time you had to speak up, real or hypothetical.";
  const input = buildMyVoiceSynthesisInput({
    eligibleSessions: [
      session({
        id: "hist-1",
        prompt_id: "stand_001",
        prompt_text_snapshot: historical,
        transcript: "I told my lab partner I wanted to switch jobs.",
      }),
      session({ id: "hist-2", completed_at: "2026-08-02T12:00:00.000Z" }),
    ],
    orbitSummaries: [],
  });
  assert.equal(input!.responses[0]!.questionText, historical);
  assert.equal(input!.responses[0]!.historicalQuestion, true);
});

check("orbit answers are marked as scenario practice", () => {
  assert.equal(
    questionKindForSession({
      source: "orbit",
      prompt_text_snapshot: "Ask your teacher for more time.",
    }),
    "scenario_practice",
  );
  assert.equal(
    questionKindForSession({
      source: "planet",
      prompt_text_snapshot: "Give a real or hypothetical example.",
    }),
    "imagined_setup",
  );
  for (const [question, kind] of [
    ["You receive a compliment. How would you respond?", "imagined_setup"],
    ["A friend asks what made you smile today. Tell them about it.", "imagined_setup"],
    ["What is an interest you could talk about for a long time?", "open_or_personal"],
    ["When have you learned something because a plan did not work out?", "open_or_personal"],
  ] as const) {
    assert.equal(
      questionKindForSession({ source: "planet", prompt_text_snapshot: question }),
      kind,
      question,
    );
  }
});

check("scenario recommendations must exist in the catalog", () => {
  const build = (scenarioKey: string) =>
    parseGeneratedMyVoiceJson(
      JSON.stringify({
        sections: [{ title: "A pattern", body: "You waited to ask twice." }],
        exploreNext: { planet: "express", scenarioKey, body: "Try this one." },
      }),
    );
  const real = build("speaking_up_i_need_more_time");
  assert.equal(real.exploreNext?.planet, "stand");
  assert.ok(real.exploreNext?.scenarioTitle);
  assert.equal(build("made_up_scenario").exploreNext, null);
});

check("longer recordings alone do not create a pause trend", () => {
  const evidence = buildMyVoiceAcousticEvidence(
    [20, 20, 60, 60].map((durationSeconds, i) => ({
      recordedAt: `2026-08-0${i + 1}T00:00:00.000Z`,
      metrics: {
        available: true,
        quality: "high",
        algorithmVersion: "1",
        durationSeconds,
        pauseCount: durationSeconds / 5,
      },
    })),
  );
  assert.equal(evidence.reliable, true);
  assert.match(evidence.notes.join(" "), /pauses happened stayed fairly consistent/);
});

check("safety-flagged sessions are excluded from synthesis evidence", () => {
  const flagged = session({
    id: "safe-1",
    safety_flag: "severe_distress",
    transcript: "I can't go on.",
  });
  assert.equal(sessionHasSafetyConcern(flagged), true);
  const input = buildMyVoiceSynthesisInput({
    eligibleSessions: [
      flagged,
      session({ id: "ok-1", transcript: "I like drawing after school." }),
      session({ id: "ok-2", transcript: "I asked my coach to switch days." }),
    ],
    orbitSummaries: [],
  });
  assert.equal(input!.totalSessions, 2);
  assert.equal(input!.evidenceSessionCount, 2);
  assert.equal(input!.responses.length, 2);
  assert.doesNotMatch(JSON.stringify(input), /can't go on/);
});

check("flagged sessions are left out of acoustic trends, coverage and dates", () => {
  const sample = (id: string, day: number, pauseCount: number) => ({
    sessionId: id,
    recordedAt: `2026-08-0${day}T12:00:00.000Z`,
    metrics: {
      available: true,
      quality: "high",
      algorithmVersion: "1",
      durationSeconds: 60,
      pauseCount,
    },
  });
  const ok = [2, 3, 4, 5].map((day) =>
    session({ id: `ok-${day}`, completed_at: `2026-08-0${day}T12:00:00.000Z` }),
  );
  const flagged = [1, 6, 7].map((day) =>
    session({
      id: `flag-${day}`,
      planet: "connect",
      safety_flag: "moderation",
      completed_at: `2026-08-0${day}T12:00:00.000Z`,
    }),
  );
  const acousticSamples = [
    ...[2, 3, 4, 5].map((day) => sample(`ok-${day}`, day, 10)),
    sample("flag-1", 1, 10),
    sample("flag-6", 6, 60),
    sample("flag-7", 7, 60),
  ];
  const input = buildMyVoiceSynthesisInput({
    eligibleSessions: selectEligibleMyVoiceSessions([...ok, ...flagged]),
    orbitSummaries: [],
    acousticSamples,
  })!;
  assert.equal(input.speakingEvidence.sampleCount, 4);
  assert.match(input.speakingEvidence.notes.join(" "), /fairly consistent/);
  assert.equal(input.planetCoverage.connect, 0);
  assert.equal(input.timeRange.firstSessionAt, "2026-08-02T12:00:00.000Z");
  assert.equal(input.timeRange.latestSessionAt, "2026-08-05T12:00:00.000Z");
  // Same data unflagged does move the trend, so the check above means something.
  assert.match(
    buildMyVoiceAcousticEvidence(acousticSamples).notes.join(" "),
    /higher/,
  );
});

check("a clean retake does not bring a flagged session back", () => {
  const retaken = session({
    id: "retaken",
    firstTranscript: "A first answer moderation flagged.",
    safety_flag: "moderation",
  });
  const analysis = (retaken.session_analyses as { safety_flag?: string | null; evidence: unknown }[])[0]!;
  analysis.safety_flag = null;
  assert.equal(sessionHasSafetyConcern(retaken), false);
  analysis.evidence = {
    quotes: [],
    sections: [{ title: "Clear ask", body: "You asked for Friday." }],
    priorAttempt: {
      sections: [
        { title: DISTRESS_SUPPORT_COPY.title, body: DISTRESS_SUPPORT_COPY.body },
      ],
    },
  };
  assert.equal(sessionHasSafetyConcern(retaken), true);
});

check("Journey keeps a flagged recording but not its scores", () => {
  const flagged = session({ id: "j-1", safety_flag: "severe_distress" });
  const row = (flagged.session_analyses as { journey_metrics?: unknown }[])[0]!;
  row.journey_metrics = [scored("voice_confidence", 80)];
  const [star] = mapPracticeSessionsToJourneySessions([flagged]);
  assert.equal(star!.journeyMetrics, null);
  assert.equal(star!.clips.length, 1);
  assert.equal(star!.clips[0]!.audioUrl, "a");
});

check("summaries that may include a flagged session are not reused", () => {
  const at = latestSafetyExclusionAt([
    session({ id: "f", safety_flag: "abuse", completed_at: "2026-08-05T12:00:00.000Z" }),
  ]);
  const reuse = (promptVersion: string, generatedAt: string, when = at) =>
    !summaryMayIncludeFlaggedSession({ promptVersion, generatedAt }, when);
  assert.equal(reuse(MY_VOICE_PROMPT_VERSION, "2026-08-06T00:00:00.000Z"), true);
  assert.equal(reuse(MY_VOICE_PROMPT_VERSION, "2026-08-04T00:00:00.000Z"), false);
  assert.equal(reuse("1", "2026-08-06T00:00:00.000Z"), false);
  assert.equal(latestSafetyExclusionAt([session({ id: "ok" })]), null);
  assert.equal(reuse("1", "2026-08-06T00:00:00.000Z", null), true);
});

check("guessing about other people is caught, asking them is not", () => {
  for (const line of [
    "Try to imagine what your friend might be feeling.",
    "Think about what they were thinking when they said it.",
    "Before you reply, figure out what she really meant.",
    "Ask yourself why he’s feeling that way.",
    "You could guess your teacher's reasons.",
    "Put yourself in their shoes before you answer.",
    "What do you think? Wonder how other people feel about it.",
  ]) {
    assert.equal(line.split("? ").some(encouragesGuessingOthersMinds), true, line);
  }
  for (const line of [
    "That lets you say what bothered you without guessing why they felt that way.",
    "You don't have to guess what they think.",
    "You could ask, “What did you mean by that?”",
    "Think about asking your friend what they meant.",
    "Ask her how she feels about the plan.",
    "You said you kept trying to work out what they were thinking.",
    "Imagine telling your teacher what you mean in one sentence.",
    "Think about what you want your friend to know.",
  ]) {
    assert.equal(encouragesGuessingOthersMinds(line), false, line);
  }
  const cleaned = removeGuessingOthersMinds({
    schemaVersion: 2,
    sections: [
      {
        title: "Ask sooner",
        body: "You asked if you were okay. Imagine what she was feeling. Then ask again.",
      },
    ],
    exploreNext: { planet: "connect", body: "Guess what they are thinking." },
  });
  assert.equal(
    cleaned.sections[0]!.body,
    "You asked if you were okay. Then ask again.",
  );
  assert.equal(cleaned.exploreNext, null);
  assert.match(MY_VOICE_SYSTEM_PROMPT, /OTHER PEOPLE'S MINDS/);
});

check("insufficient acoustic evidence is not treated as reliable", () => {
  const evidence = buildMyVoiceAcousticEvidence([
    {
      recordedAt: "2026-08-01T00:00:00.000Z",
      metrics: { available: true, quality: "high", durationSeconds: 20, pauseCount: 3 },
    },
  ]);
  assert.equal(evidence.reliable, false);
});

// --- Parse / prompt rules ---

check("parses adaptive My Voice JSON", () => {
  const content = parseGeneratedMyVoiceJson(
    JSON.stringify({
      sections: [
        {
          title: "A pattern worth noticing",
          body: "You've described knowing what you need, then freezing when you have to ask for it.",
        },
        {
          title: "Your next step",
          body: "Before the next request, pick one clear sentence you could start with.",
        },
      ],
      exploreNext: {
        planet: "stand",
        body: "Stand has practice for asking a teacher for more time.",
      },
      speakingInsights: null,
    }),
  );
  assert.equal(content.schemaVersion, 2);
  assert.equal(content.sections.length, 2);
  assert.equal(content.exploreNext?.planet, "stand");
});

check("legacy stored summaries still parse", () => {
  const content = parseStoredMyVoiceContent({
    openingSynthesis:
      "You're getting clearer about saying what you mean without needing to explain everything first.",
    takingShape:
      "Your Stand reflections more often name the request before the backstory.",
    stillExploring:
      "How much context you give still shifts depending on the topic.",
    acrossYourVoice:
      "Across Stand and Explore, you reach for clearer wording once you've found the point.",
    carryForward:
      "Keep noticing what happens when you state your main point before explaining it.",
  });
  assert.ok(content);
  assert.equal(isAdaptiveMyVoiceContent(content!), false);
});

check("generated parser rejects legacy schema", () => {
  assert.throws(() =>
    parseGeneratedMyVoiceJson(
      JSON.stringify({
        openingSynthesis: "Hello there, this is old.",
        takingShape: "A",
        stillExploring: "B",
        acrossYourVoice: "C",
      }),
    ),
  );
});

check("rejects missing required sections", () => {
  assert.throws(() =>
    parseGeneratedMyVoiceJson(
      JSON.stringify({
        sections: [],
      }),
    ),
  );
});

check("rejects runaway length", () => {
  const long = "word ".repeat(180);
  assert.throws(() =>
    assertMyVoiceLengthReasonable({
      schemaVersion: 2,
      sections: [
        { title: "One", body: long },
        { title: "Two", body: long },
        { title: "Three", body: long },
      ],
    }),
  );
});

check("system prompt focuses on content patterns, not delivery recap", () => {
  assert.match(MY_VOICE_SYSTEM_PROMPT, /CONTENT OVER DELIVERY/);
  assert.match(MY_VOICE_SYSTEM_PROMPT, /scenario_practice/);
  assert.match(MY_VOICE_SYSTEM_PROMPT, /speakingInsights/);
  assert.match(MY_VOICE_SYSTEM_PROMPT, /personality/i);
  assert.match(MY_VOICE_SYSTEM_PROMPT, /Do not invent sessions/);
  assert.doesNotMatch(MY_VOICE_SYSTEM_PROMPT, /What's consistent/);
});

console.log(`\n${passed} My Voice checks passed`);
