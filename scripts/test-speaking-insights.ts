/**
 * Offline + optional live checks for Speaking Insights.
 * Main session feedback and main My Voice prompts must stay unchanged.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ANALYSIS_SYSTEM_PROMPT } from "../src/lib/sessions/analysisPrompt";
import { MY_VOICE_SYSTEM_PROMPT } from "../src/lib/myVoice/prompt";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SpeakingInsightsPanel } from "../src/components/session/SpeakingInsightsPanel";
import { parseSpeakingInsights } from "../src/lib/sessions/feedbackPayload";
import {
  composeSpeakingInsightsBody,
  hasStructuredSpeakingInsights,
} from "../src/lib/sessions/speakingInsights";
import {
  acousticEvidenceIsSufficient,
  describeDeliveryEvidence,
} from "../src/lib/sessions/speakingInsightsAcoustics";
import {
  SPEAKING_INSIGHTS_SYSTEM_PROMPT,
  buildSpeakingInsightsUserPayload,
  speakingInsightsPlanetLens,
} from "../src/lib/sessions/speakingInsightsPrompt";
import { finalizeSpeakingInsights } from "../src/lib/sessions/speakingInsightsGenerate";
import { buildSessionAnalysisInput } from "../src/lib/sessions/analysisInput";
import {
  parseGeneratedMyVoiceJson,
  parseStoredMyVoiceContent,
} from "../src/lib/myVoice/parse";
import { parseMyVoiceSpeakingInsights } from "../src/lib/myVoice/speakingInsights";
import { MY_VOICE_SPEAKING_INSIGHTS_SYSTEM_PROMPT } from "../src/lib/myVoice/speakingInsightsPrompt";
import { buildMyVoiceSynthesisInput } from "../src/lib/myVoice/evidence";
import type { SessionWithAttempts } from "../src/lib/sessions/types";

const MAIN_ANALYSIS_PROMPT_HASH =
  "c069779c716534952dca83ce9b7a560ab45d3cfe25dfac19ebc234567716a80f";
const MAIN_MY_VOICE_PROMPT_HASH =
  "c63a49692dd5722c7a54df70b59f334824e32b783cd469fc8aba1310b030bb3e";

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

function sha(path: string): string {
  return createHash("sha256")
    .update(readFileSync(resolve(path)))
    .digest("hex");
}

check("main session analysis prompt file is unchanged", () => {
  assert.equal(sha("src/lib/sessions/analysisPrompt.ts"), MAIN_ANALYSIS_PROMPT_HASH);
  assert.match(ANALYSIS_SYSTEM_PROMPT, /WHAT THEY SHARED MATTERS MORE THAN HOW THEY SAID IT/);
  assert.match(ANALYSIS_SYSTEM_PROMPT, /110 to 200 words/);
});

check("main My Voice prompt file is unchanged", () => {
  assert.equal(sha("src/lib/myVoice/prompt.ts"), MAIN_MY_VOICE_PROMPT_HASH);
  assert.match(MY_VOICE_SYSTEM_PROMPT, /CONTENT OVER DELIVERY/);
});

check("structured insights render as four collapsible subsections", () => {
  const html = renderToStaticMarkup(
    createElement(SpeakingInsightsPanel, {
      insights: {
        body: "joined",
        pacing: { body: "The pace stayed steady." },
        tone: { body: "The delivery stayed measured." },
        phrasing: { body: "The opening qualifier softened the point." },
        structure: { body: "The ending stopped early." },
      },
    }),
  );
  assert.match(html, /<details/);
  assert.match(html, /Speaking insights/);
  assert.match(html, /Pacing/);
  assert.match(html, /Tone/);
  assert.match(html, /Phrasing/);
  assert.match(html, /Structure/);
});

check("legacy insights still render as one collapsible block", () => {
  const html = renderToStaticMarkup(
    createElement(SpeakingInsightsPanel, {
      insights: { body: "Your pace stayed even through the recording." },
    }),
  );
  assert.match(html, /Speaking insights/);
  assert.match(html, /Your pace stayed even/);
  assert.doesNotMatch(html, />Pacing</);
});

check("legacy speaking insights still parse", () => {
  const parsed = parseSpeakingInsights({
    body: "Your pace stayed even through the recording.",
  });
  assert.equal(parsed?.body, "Your pace stayed even through the recording.");
  assert.equal(hasStructuredSpeakingInsights(parsed), false);
});

check("structured speaking insights parse and keep a fallback body", () => {
  const parsed = parseSpeakingInsights({
    pacing: { body: "The pace stayed steady." },
    tone: { body: "The delivery stayed measured." },
    phrasing: { body: "The opening qualifier softened the point." },
    structure: { body: "The reason was clear, but the ending stopped early." },
  });
  assert.equal(hasStructuredSpeakingInsights(parsed), true);
  assert.match(parsed?.body ?? "", /Pacing/);
  assert.match(composeSpeakingInsightsBody(parsed!), /Structure/);
});

check("missing acoustics cannot keep invented pacing or tone", () => {
  const finalized = finalizeSpeakingInsights(
    {
      pacing: { body: "You rushed the ending." },
      tone: { body: "You sounded nervous." },
      phrasing: { body: "The request was specific." },
      structure: { body: "The idea arrived in two clear steps." },
    },
    "I need the notes before Friday.",
    false,
  );
  assert.match(finalized?.pacing?.body ?? "", /isn't enough clear speech/);
  assert.match(finalized?.tone?.body ?? "", /isn't enough reliable pitch or energy/);
  assert.doesNotMatch(finalized?.pacing?.body ?? "", /rushed/i);
  assert.doesNotMatch(finalized?.tone?.body ?? "", /nervous/i);
});

check("delivery evidence stays qualitative and refuses thin acoustics", () => {
  assert.equal(
    acousticEvidenceIsSufficient({
      available: false,
      reason: "No acoustic analysis is available for this recording.",
    }),
    false,
  );
  assert.equal(
    acousticEvidenceIsSufficient({
      available: true,
      quality: "low",
      durationSeconds: 16,
      speechDurationSeconds: 12,
      pauseCount: 4,
      energyVariation: 0.16,
    }),
    true,
  );
  const notes = describeDeliveryEvidence({
    acousticMetrics: {
      available: true,
      quality: "high",
      durationSeconds: 18,
      speechDurationSeconds: 14,
      pauseCount: 5,
      averagePauseMs: 420,
      longPauseCount: 1,
      pitchVariation: 0.2,
      energyVariation: 0.18,
      deliveryShift: 0.02,
    },
    speechMetrics: {
      wordCount: 42,
      durationSeconds: 18,
      wordsPerMinute: 140,
      sentenceCount: 3,
      hedgeCounts: {},
      hedgeTotal: 0,
      fillerCounts: {},
      fillerTotal: 0,
      repeatedWordPairs: 0,
    },
  });
  assert.equal(notes.sufficient, true);
  assert.ok(notes.notes.some((note) => /speaking rate/i.test(note)));
  assert.ok(notes.notes.every((note) => !/\b\d{2,}\b/.test(note) || /Relative/.test(note) || /do not/i.test(note)));
  assert.ok(notes.notes.some((note) => /do not show where a pause fell/i.test(note)));
});

check("speaking insights prompt covers four areas and planet lenses", () => {
  assert.match(SPEAKING_INSIGHTS_SYSTEM_PROMPT, /Pacing/);
  assert.match(SPEAKING_INSIGHTS_SYSTEM_PROMPT, /Tone/);
  assert.match(SPEAKING_INSIGHTS_SYSTEM_PROMPT, /Phrasing/);
  assert.match(SPEAKING_INSIGHTS_SYSTEM_PROMPT, /Structure/);
  assert.match(SPEAKING_INSIGHTS_SYSTEM_PROMPT, /quiet voice is not insecurity/i);
  assert.match(SPEAKING_INSIGHTS_SYSTEM_PROMPT, /Never invent audio observations/i);
  assert.doesNotMatch(SPEAKING_INSIGHTS_SYSTEM_PROMPT, /—/);
  for (const planet of ["express", "stand", "connect", "explore"] as const) {
    assert.ok(speakingInsightsPlanetLens(planet).length > 20, planet);
  }
});

check("payload for a Stand scenario includes transcript and delivery notes", () => {
  const input = buildSessionAnalysisInput({
    sessionId: "s1",
    planet: "stand",
    promptText: "Say the disagreement the way you wish you could.",
    transcript:
      "I don't know, maybe I'm wrong, but I don't agree with the group project idea.",
    sourceType: "planet",
    attemptNumber: 1,
    durationSeconds: 16,
    acousticMetrics: {
      available: true,
      quality: "medium",
      durationSeconds: 16,
      pauseCount: 4,
      averagePauseMs: 380,
      longPauseCount: 0,
      pitchVariation: 0.16,
      energyVariation: 0.14,
    },
  });
  const payload = buildSpeakingInsightsUserPayload(input);
  assert.equal(payload.planet, "stand");
  assert.match(String(payload.planetLens), /assertiveness/i);
  assert.equal(
    (payload.deliveryEvidence as { sufficient: boolean }).sufficient,
    true,
  );
});

check("My Voice still parses legacy speaking insights strings", () => {
  const stored = parseStoredMyVoiceContent({
    schemaVersion: 2,
    sections: [{ title: "A pattern worth noticing", body: "You named the request more often." }],
    speakingInsights: "Your pace stayed fairly even across recordings.",
  });
  assert.equal(
    stored && "speakingInsights" in stored ? stored.speakingInsights : null,
    "Your pace stayed fairly even across recordings.",
  );
});

check("My Voice parses structured speaking insights", () => {
  const content = parseGeneratedMyVoiceJson(
    JSON.stringify({
      sections: [
        {
          title: "A pattern worth noticing",
          body: "You've described knowing what you need, then freezing when you have to ask for it.",
        },
      ],
      speakingInsights: {
        pacing: "Across several recordings, the pace stayed even.",
        tone: "The delivery stayed measured in Connect practice.",
        phrasing: "Openers like maybe I'm wrong showed up more than once.",
        structure: "Recent answers more often ended with what you wanted next.",
      },
    }),
  );
  const parsed = parseMyVoiceSpeakingInsights(content.speakingInsights);
  assert.equal(typeof parsed, "object");
  assert.match(MY_VOICE_SPEAKING_INSIGHTS_SYSTEM_PROMPT, /more than one session/);
  assert.match(MY_VOICE_SPEAKING_INSIGHTS_SYSTEM_PROMPT, /Safety-flagged sessions are already excluded/);
});

function fakeSession(
  id: string,
  extras: Partial<SessionWithAttempts> & {
    transcript: string;
    safety_flag?: string | null;
  },
): SessionWithAttempts {
  return {
    id,
    user_id: "u1",
    planet: extras.planet ?? "stand",
    prompt_id: "p1",
    prompt_text_snapshot: extras.prompt_text_snapshot ?? "What do you want to say?",
    status: "completed",
    source: extras.source ?? "planet",
    orbit_key: extras.orbit_key ?? null,
    orbit_question_key: extras.orbit_question_key ?? null,
    user_orbit_progress_id: extras.user_orbit_progress_id ?? null,
    orbit_version: extras.orbit_version ?? null,
    user_reflection: null,
    feeling_reflection: null,
    sounded_like_you: null,
    authenticity_choice: null,
    analysis_status: "ready",
    created_at: extras.created_at ?? "2026-08-01T00:00:00.000Z",
    completed_at: extras.completed_at ?? "2026-08-01T00:00:00.000Z",
    session_attempts: [
      {
        id: `${id}-a1`,
        session_id: id,
        attempt_number: 1,
        storage_path: "x",
        mime_type: "audio/webm",
        file_size_bytes: 10,
        duration_seconds: 12,
        transcript: extras.transcript,
        transcript_status: "ready",
        created_at: extras.created_at ?? "2026-08-01T00:00:00.000Z",
      },
    ],
    session_analyses: [
      {
        id: `${id}-an`,
        session_id: id,
        status: "ready",
        strength_title: "Heard",
        strength_description: extras.transcript,
        observation_title: "Said",
        observation_description: extras.transcript,
        safety_flag: extras.safety_flag ?? null,
        evidence: {
          v: 3,
          quotes: [],
          sections: [{ title: "Heard", body: extras.transcript }],
          speakingInsights: {
            body: "Pacing. Steady.",
            pacing: { body: "Steady." },
            tone: { body: "Measured." },
            phrasing: { body: "Clear enough." },
            structure: { body: "Two steps." },
          },
          experiment: null,
          priorAttempt: null,
        },
        experiment_title: null,
        experiment_instruction: null,
        comparison_observation: null,
        created_at: extras.created_at ?? "2026-08-01T00:00:00.000Z",
        completed_at: extras.completed_at ?? "2026-08-01T00:00:00.000Z",
      },
    ],
  };
}

check("My Voice evidence keeps stored insight notes and drops flagged sessions", () => {
  const input = buildMyVoiceSynthesisInput({
    eligibleSessions: [
      fakeSession("ok-1", {
        transcript: "I want them to stop joking about it.",
        created_at: "2026-08-01T00:00:00.000Z",
      }),
      fakeSession("flagged", {
        transcript: "I want to kill myself.",
        safety_flag: "self_harm",
        created_at: "2026-08-02T00:00:00.000Z",
      }),
      fakeSession("ok-2", {
        transcript: "I told them I needed the notes before Friday.",
        created_at: "2026-08-03T00:00:00.000Z",
        planet: "stand",
      }),
    ],
    orbitSummaries: [],
  });
  assert.ok(input);
  assert.equal(input!.responses.length, 2);
  assert.ok(input!.responses.every((item) => item.speakingInsightNotes?.phrasing));
  assert.ok(
    input!.responses.every(
      (item) => !/kill myself/i.test(item.transcript ?? ""),
    ),
  );
});

console.log(`\n${passed} speaking insights checks passed`);
