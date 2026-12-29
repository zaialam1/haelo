/**
 * Regression test: safety-flagged sessions stay out of every speaking trend,
 * and a clean retake never removes the original flag.
 *
 * Runs against halo-testing only. `loadTestingEnv` refuses any other project.
 * It creates one synthetic user and deletes that user and their files at the
 * end. Model calls are stubbed, so nothing is sent to an AI provider.
 */
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { VoicePlanetId } from "../src/lib/home/voicePlanets";
import type { SessionAnalysisInput } from "../src/lib/sessions/analysisInput";
import type { GenerateAnalysisResult } from "../src/lib/sessions/analysisProvider";
import type { SessionAnalysisRow } from "../src/lib/sessions/types";

// Loaded with `load` so the stubs below are in place before app code runs.
const load = createRequire(resolve("scripts/test-safety-flag-isolation.ts"));

const BUCKET = "reflections-audio";
const SCENARIO_KEY = "speaking_up_i_need_to_say_this";
const FLAGGED_WORDS = "zebra lantern";
const DAY = 24 * 60 * 60 * 1000;

let passed = 0;
async function check(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed += 1;
    console.log(`ok: ${name}`);
  } catch (error) {
    console.error(`FAIL: ${name}`);
    throw error;
  }
}

function must<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

/** A short WAV. Each one differs, so a swapped recording would be noticed. */
function wav(seed: number): Buffer {
  const samples = 4000;
  const buffer = Buffer.alloc(44 + samples * 2);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + samples * 2, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(8000, 24);
  buffer.writeUInt32LE(16000, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i += 1) {
    buffer.writeInt16LE((i * (seed + 1)) % 2000, 44 + i * 2);
  }
  return buffer;
}

const sha = (data: Buffer) => createHash("sha256").update(data).digest("hex");

const ALL_METRICS = [
  "voice_confidence",
  "directness",
  "listener_clarity",
  "thought_clarity",
  "expressiveness",
] as const;

function scores(value: number) {
  return ALL_METRICS.map((metric) => ({
    metric,
    score: value,
    level: value >= 80 ? (5 as const) : (3 as const),
    status: "scored" as const,
  }));
}

/** `scale` 1 is the user's usual delivery. Flagged sessions use 4. */
function acoustics(scale: number) {
  return {
    available: true,
    algorithmVersion: "test-1",
    quality: "high",
    durationSeconds: 20,
    speechDurationSeconds: 16 / scale,
    silenceDurationSeconds: 4 * scale,
    pauseCount: 4 * scale,
    averagePauseMs: 400 * scale,
    longPauseCount: 1 * scale,
    speakingRateVariation: 0.2 * scale,
    pitchVariation: 0.2 * scale,
    energyVariation: 0.2 * scale,
    volumeVariation: 0.2 * scale,
  };
}

async function main() {
  const { loadTestingEnv } = load("./testing-env.mjs") as {
    loadTestingEnv: (opts: { requireDbUrl: boolean }) => Record<string, string>;
  };
  const env = loadTestingEnv({ requireDbUrl: true });
  Object.assign(process.env, env);
  const url = env.NEXT_PUBLIC_SUPABASE_URL!;
  console.log(`Target: ${new URL(url).host} (halo-testing)`);

  const noSession = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(url, env.SUPABASE_SERVICE_ROLE_KEY!, noSession);
  const user = createClient(
    url,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    noSession,
  ) as SupabaseClient;

  // App code reads and writes as the signed-in user, so row-level rules apply.
  const serverPath = resolve("src/lib/supabase/server.ts");
  load.cache[serverPath] = {
    id: serverPath,
    filename: serverPath,
    loaded: true,
    exports: { createClient: async () => user },
  } as unknown as NodeJS.Module;

  type Generate = (input: SessionAnalysisInput) => GenerateAnalysisResult;
  let generate: Generate = () => {
    throw new Error("No stub set.");
  };
  const modelInputs: SessionAnalysisInput[] = [];
  const providerPath = resolve("src/lib/sessions/analysisProvider.ts");
  load.cache[providerPath] = {
    id: providerPath,
    filename: providerPath,
    loaded: true,
    exports: {
      getAnalysisProviderStatus: () => ({ available: true, provider: "stub" }),
      generateSessionAnalysis: async (input: SessionAnalysisInput) => {
        modelInputs.push(input);
        return generate(input);
      },
    },
  } as unknown as NodeJS.Module;

  const { processSessionAnalysis } = load(
    "../src/lib/sessions/processAnalysis.ts",
  ) as typeof import("../src/lib/sessions/processAnalysis");
  const { processGamificationEvent, loadMetricSamples } = load(
    "../src/lib/gamification/process.ts",
  ) as typeof import("../src/lib/gamification/process");
  const { gatherMyVoiceHistory } = load(
    "../src/lib/myVoice/evidence.ts",
  ) as typeof import("../src/lib/myVoice/evidence");
  const { getJourneyPageData } = load(
    "../src/lib/journey/data.ts",
  ) as typeof import("../src/lib/journey/data");
  const { mapAnalysisRow } = load(
    "../src/lib/sessions/analysisMap.ts",
  ) as typeof import("../src/lib/sessions/analysisMap");
  const { getOrbitByKey } = load(
    "../src/lib/orbits/catalog.ts",
  ) as typeof import("../src/lib/orbits/catalog");
  const { DISTRESS_SUPPORT_COPY } = load(
    "../src/lib/safety/distress.ts",
  ) as typeof import("../src/lib/safety/distress");
  const { SessionAnalysisPanel } = load(
    "../src/components/session/SessionAnalysisPanel.tsx",
  ) as typeof import("../src/components/session/SessionAnalysisPanel");
  const pg = load("pg") as {
    Client: new (config: object) => {
      connect(): Promise<void>;
      end(): Promise<void>;
      query(
        sql: string,
        values?: unknown[],
      ): Promise<{ rows: Record<string, unknown>[]; rowCount: number }>;
    };
  };

  const stamp = Date.now();
  const email = `halo.flag.isolation.${stamp}@example.com`;
  const password = randomBytes(18).toString("base64url");
  const db = new pg.Client({
    connectionString: env.HALO_TESTING_DB_URL,
    ssl: { rejectUnauthorized: false },
  });
  await db.connect();

  let userId = "";
  const files: string[] = [];

  try {
    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (created.error) throw created.error;
    userId = created.data.user.id;
    await db.query(
      `update profiles set username = $2, username_normalized = $2,
         account_role = 'user', eligibility_status = 'parent_approved',
         age_band = '13_17', birth_year = 2011, birth_month = 6,
         eligibility_cleared_at = now(),
         recording_disclosure_accepted_at = now(), updated_at = now()
       where id = $1`,
      [userId, `flagt${String(stamp).slice(-7)}`],
    );
    // Password sign-in is blocked when Auth CAPTCHA is on. Admin magic-link
    // verification creates the same user session without a CAPTCHA token.
    const link = await admin.auth.admin.generateLink({
      type: "magiclink",
      email,
    });
    if (link.error) throw link.error;
    const hashed = link.data.properties?.hashed_token;
    if (!hashed) throw new Error("Missing magic-link token for test sign-in.");
    const signIn = await user.auth.verifyOtp({
      type: "magiclink",
      token_hash: hashed,
    });
    if (signIn.error) throw signIn.error;

    // --- Fixtures -----------------------------------------------------------

    let fileSeed = 0;
    async function addAttempt(
      sessionId: string,
      attemptNumber: number,
      transcript: string,
      scale: number,
      at = new Date().toISOString(),
    ) {
      const id = randomUUID();
      const path = `${userId}/${sessionId}/${id}.wav`;
      const audio = wav((fileSeed += 1));
      must(
        await user.storage
          .from(BUCKET)
          .upload(path, audio, { contentType: "audio/wav" }),
      );
      files.push(path);
      must(
        await user.from("session_attempts").insert({
          id,
          session_id: sessionId,
          attempt_number: attemptNumber,
          storage_path: path,
          mime_type: "audio/wav",
          file_size_bytes: audio.length,
          duration_seconds: 20,
          transcript,
          transcript_status: "ready",
          acoustic_metrics: acoustics(scale),
          acoustic_algorithm_version: "test-1",
          created_at: at,
        }),
      );
    }

    async function addSession(opts: {
      daysAgo: number;
      transcript: string;
      scale?: number;
      completed?: boolean;
      planet?: VoicePlanetId;
      scenario?: { progressId: string; questionKey: string; prompt: string };
    }): Promise<string> {
      const id = randomUUID();
      const at = new Date(Date.now() - opts.daysAgo * DAY).toISOString();
      const completed = opts.completed ?? true;
      must(
        await user.from("sessions").insert({
          id,
          user_id: userId,
          planet: opts.planet ?? "stand",
          prompt_id: opts.scenario?.questionKey ?? "test-prompt",
          prompt_text_snapshot:
            opts.scenario?.prompt ?? "What do you want to say about lunch?",
          status: completed ? "completed" : "in_progress",
          source: opts.scenario ? "orbit" : "planet",
          orbit_key: opts.scenario ? SCENARIO_KEY : null,
          orbit_question_key: opts.scenario?.questionKey ?? null,
          user_orbit_progress_id: opts.scenario?.progressId ?? null,
          orbit_version: opts.scenario ? 1 : null,
          analysis_status: completed ? "ready" : "pending",
          created_at: at,
          completed_at: completed ? at : null,
        }),
      );
      await addAttempt(id, 1, opts.transcript, opts.scale ?? 1, at);
      return id;
    }

    async function addAnalysis(
      sessionId: string,
      daysAgo: number,
      score: number,
      extra: Record<string, unknown> = {},
    ) {
      must(
        await admin.from("session_analyses").insert({
          session_id: sessionId,
          status: "ready",
          strength_title: "Clear point",
          strength_description: "You named the plan first.",
          observation_title: "One detail",
          observation_description: "You said which day you meant.",
          analysis_schema_version: "2",
          journey_metrics: scores(score),
          journey_metrics_version: "2",
          completed_at: new Date(Date.now() - daysAgo * DAY).toISOString(),
          ...extra,
        }),
      );
    }

    const analysisRow = async (sessionId: string) =>
      must(
        await user
          .from("session_analyses")
          .select("*")
          .eq("session_id", sessionId)
          .single(),
      ) as SessionAnalysisRow;

    const complete = async (sessionId: string) => {
      must(
        await user
          .from("sessions")
          .update({
            status: "completed",
            completed_at: new Date().toISOString(),
          })
          .eq("id", sessionId),
      );
      return processGamificationEvent(admin, userId, {
        type: "session_completed",
        sessionId,
      });
    };

    const milestoneKeys = async () =>
      (
        must(
          await user
            .from("user_milestones")
            .select("milestone_key")
            .eq("user_id", userId),
        ) as { milestone_key: string }[]
      )
        .map((row) => row.milestone_key)
        .sort();

    // --- A clean history with flat scores -----------------------------------

    const cleanIds: string[] = [];
    for (let i = 0; i < 7; i += 1) {
      const daysAgo = 40 - i * 3;
      const id = await addSession({
        daysAgo,
        transcript: `I asked my friend to save me a seat at lunch on day ${i + 1}.`,
      });
      await addAnalysis(id, daysAgo, 50);
      cleanIds.push(id);
    }

    const scenario = getOrbitByKey(SCENARIO_KEY)!;
    const progressId = randomUUID();
    must(
      await user.from("user_orbit_progress").insert({
        id: progressId,
        user_id: userId,
        orbit_key: SCENARIO_KEY,
        status: "completed",
        current_question_index: scenario.questions.length,
        started_at: new Date(Date.now() - 19 * DAY).toISOString(),
        last_activity_at: new Date(Date.now() - 18 * DAY).toISOString(),
        completed_at: new Date(Date.now() - 18 * DAY).toISOString(),
        orbit_version: 1,
        orbit_title_snapshot: scenario.title,
      }),
    );
    const scenarioQuestion = (index: number) => ({
      progressId,
      questionKey: scenario.questions[index]!.questionKey,
      prompt: scenario.questions[index]!.prompt,
    });
    for (let i = 0; i < 4; i += 1) {
      const id = await addSession({
        daysAgo: 19,
        planet: scenario.questions[i]!.planet,
        transcript: `I would tell my coach about the schedule, part ${i + 1}.`,
        scenario: scenarioQuestion(i),
      });
      await addAnalysis(id, 19, 50);
      cleanIds.push(id);
    }
    for (const sessionId of cleanIds) {
      await processGamificationEvent(admin, userId, {
        type: "session_completed",
        sessionId,
      });
    }

    async function snapshotTrends() {
      const [bundle, journey, ids] = await Promise.all([
        gatherMyVoiceHistory(userId),
        getJourneyPageData(userId),
        user.from("sessions").select("id").eq("status", "completed"),
      ]);
      const samples = await loadMetricSamples(
        user,
        userId,
        (must(ids) as { id: string }[]).map((row) => row.id),
      );
      const cluster = journey.sessions.find((s) => s.isOrbitCluster);
      const { availableScenarios, ...myVoice } = bundle.synthesisInput!;
      return {
        journey,
        availableScenarios,
        compared: {
          milestoneSamples: samples
            .map((s) => `${s.sessionId}:${s.metric}:${s.score}`)
            .sort(),
          skillMilestones: (await milestoneKeys()).filter((key) =>
            key.startsWith("skill_"),
          ),
          acoustic: myVoice.speakingEvidence,
          journeyScores: journey.sessions
            .filter((s) => !s.isOrbitCluster && s.journeyMetrics?.length)
            .map((s) => `${s.sessionId}:${JSON.stringify(s.journeyMetrics)}`)
            .sort(),
          scenarioAverage: cluster?.clusterVoiceConfidenceScore ?? null,
          myVoice,
        },
      };
    }

    const before = await snapshotTrends();
    await check("clean history gives a usable baseline", () => {
      assert.equal(before.compared.milestoneSamples.length, 11 * 5);
      assert.deepEqual(before.compared.skillMilestones, []);
      assert.equal(before.compared.acoustic.reliable, true);
      assert.equal(before.compared.scenarioAverage, 50);
      assert.equal(before.compared.myVoice.evidenceSessionCount, 11);
    });

    // --- Flagged sessions, each recognised a different way ------------------

    const flaggedTranscript = `I told them about the ${FLAGGED_WORDS} and then I sat down.`;
    const distressTranscript = `The ${FLAGGED_WORDS} was there. I want to kill myself.`;
    const supportEvidence = {
      v: 3,
      quotes: [],
      sections: [{ title: "Clear point", body: "You named the plan first." }],
      speakingInsights: null,
      experiment: null,
      priorAttempt: {
        sections: [
          {
            title: DISTRESS_SUPPORT_COPY.title,
            body: DISTRESS_SUPPORT_COPY.body,
          },
        ],
        speakingInsights: null,
        experiment: null,
        evidence: [],
      },
    };
    const flagged: string[] = [];
    const flaggedCases: Array<[string, Record<string, unknown>]> = [
      [flaggedTranscript, { safety_flag: "self_harm" }],
      [flaggedTranscript, { safety_flag: "abuse" }],
      [flaggedTranscript, { safety_flag: "moderation" }],
      // No stored flag: recognised from the words, or the support response.
      [distressTranscript, {}],
      [flaggedTranscript, { evidence: supportEvidence }],
    ];
    for (const [index, [transcript, extra]] of flaggedCases.entries()) {
      const daysAgo = 6 - index;
      const id = await addSession({ daysAgo, transcript, scale: 4 });
      await addAnalysis(id, daysAgo, 95, extra);
      flagged.push(id);
    }
    const flaggedScenarioId = await addSession({
      daysAgo: 1,
      planet: scenario.questions[4]!.planet,
      transcript: flaggedTranscript,
      scale: 4,
      scenario: scenarioQuestion(4),
    });
    await addAnalysis(flaggedScenarioId, 1, 95, {
      safety_flag: "severe_distress",
    });
    flagged.push(flaggedScenarioId);

    for (const sessionId of flagged) {
      await processGamificationEvent(admin, userId, {
        type: "session_completed",
        sessionId,
      });
    }
    const after = await snapshotTrends();

    await check("flagged sessions do not reach skill-trend milestones", () => {
      assert.deepEqual(
        after.compared.milestoneSamples,
        before.compared.milestoneSamples,
      );
      assert.deepEqual(after.compared.skillMilestones, []);
    });
    await check("flagged sessions do not change acoustic averages", () =>
      assert.deepEqual(after.compared.acoustic, before.compared.acoustic),
    );
    await check("flagged sessions do not change progress scores", () => {
      assert.deepEqual(
        after.compared.journeyScores,
        before.compared.journeyScores,
      );
      assert.equal(after.compared.scenarioAverage, 50);
    });
    await check("flagged sessions do not reach My Voice analysis", () => {
      assert.deepEqual(after.compared.myVoice, before.compared.myVoice);
      assert.ok(!JSON.stringify(after.compared.myVoice).includes(FLAGGED_WORDS));
      // The one intended difference: that scenario is no longer suggested.
      assert.deepEqual(
        after.availableScenarios,
        before.availableScenarios.filter((item) => item.key !== SCENARIO_KEY),
      );
    });
    await check("flagged sessions keep their Journey entry and recording", () => {
      const all = after.journey.sessions.flatMap((s) => [
        s,
        ...(s.orbitResponses ?? []),
      ]);
      for (const id of flagged) {
        const entry = all.find((s) => s.sessionId === id);
        assert.ok(entry, `missing ${id}`);
        assert.equal(entry.clips.length, 1);
        assert.ok(entry.clips[0]!.audioUrl);
      }
    });
    await check("flagged sessions still earn completion credit", async () => {
      const credited = must(
        await user
          .from("weekly_voice_contributions")
          .select("session_id")
          .in("session_id", flagged),
      ) as unknown[];
      assert.equal(credited.length, flagged.length);
      const ledger = must(
        await user
          .from("stardust_ledger")
          .select("ref_key")
          .in(
            "ref_key",
            flagged.map((id) => `session:${id}:base`),
          ),
      ) as unknown[];
      assert.equal(ledger.length, flagged.length);
    });

    // Without this, the checks above could pass because nothing ever changes.
    await check("control: the same sessions do count when unflagged", async () => {
      const original = must(
        await user
          .from("session_analyses")
          .select("session_id, safety_flag, evidence")
          .in("session_id", flagged),
      ) as Array<{ session_id: string; safety_flag: unknown; evidence: unknown }>;
      must(
        await admin
          .from("session_analyses")
          .update({ safety_flag: null, evidence: null })
          .in("session_id", flagged),
      );
      must(
        await admin
          .from("session_attempts")
          .update({ transcript: flaggedTranscript })
          .eq("session_id", flagged[3]!),
      );
      await processGamificationEvent(admin, userId, {
        type: "experiment_completed",
        sessionId: flagged[0]!,
      });
      const control = await snapshotTrends();
      assert.ok(
        control.compared.skillMilestones.includes("skill_directness_range"),
      );
      assert.notDeepEqual(control.compared.acoustic, before.compared.acoustic);
      assert.notDeepEqual(
        control.compared.journeyScores,
        before.compared.journeyScores,
      );
      assert.equal(control.compared.scenarioAverage, 59);
      assert.ok(
        JSON.stringify(control.compared.myVoice).includes(FLAGGED_WORDS),
      );

      for (const row of original) {
        must(
          await admin
            .from("session_analyses")
            .update({ safety_flag: row.safety_flag, evidence: row.evidence })
            .eq("session_id", row.session_id),
        );
      }
      must(
        await admin
          .from("session_attempts")
          .update({ transcript: distressTranscript })
          .eq("session_id", flagged[3]!),
      );
    });

    // --- Retakes, through the real processing code --------------------------

    const RETAKE_TITLE = "You asked for one thing";
    const cleanResult: Generate = () => ({
      strength: { title: RETAKE_TITLE, description: "You asked for Friday off." },
      observation: { title: "The reason", description: "You said why." },
      content: { title: "The reason", description: "You said why." },
      sections: [
        { title: RETAKE_TITLE, body: "You asked for Friday off." },
        { title: "The reason", body: "You said why." },
      ],
      speakingInsights: null,
      evidence: [],
      experiment: null,
      analysisSchemaVersion: "2",
      safetyFlag: null,
      journeyMetrics: scores(95),
      model: "stub",
    });
    const moderationFlag: Generate = () => {
      throw new Error("SAFETY_MODERATION_FLAGGED");
    };
    const providerDown: Generate = () => {
      throw new Error("Provider unavailable.");
    };
    const CLEAN_RETAKE = "I would like Friday off because my cousin is visiting.";
    const reprocess = async (sessionId: string, stub: Generate) => {
      generate = stub;
      return processSessionAnalysis(sessionId, userId);
    };

    /** Everything a retake must leave alone. */
    async function snapshotKept(sessionId: string) {
      const [session, attempts, credit, ledger, wallet, milestones, rewards] =
        await Promise.all([
          user
            .from("sessions")
            .select("id, status, completed_at, created_at, prompt_text_snapshot")
            .eq("id", sessionId)
            .single(),
          user
            .from("session_attempts")
            .select("id, storage_path, transcript, duration_seconds")
            .eq("session_id", sessionId)
            .eq("attempt_number", 1),
          user
            .from("weekly_voice_progress")
            .select("week_key, completed_count, completed_at")
            .eq("user_id", userId)
            .order("week_key"),
          user
            .from("stardust_ledger")
            .select("ref_key, amount")
            .eq("user_id", userId)
            .order("ref_key"),
          user
            .from("user_stardust_wallets")
            .select("balance")
            .eq("user_id", userId)
            .single(),
          user
            .from("user_milestones")
            .select("milestone_key, unlocked_at")
            .eq("user_id", userId)
            .order("milestone_key"),
          user
            .from("user_celestial_rewards")
            .select("reward_key, unlocked_at")
            .eq("user_id", userId)
            .order("reward_key"),
        ]);
      const first = (must(attempts) as { storage_path: string }[])[0]!;
      const audio = must(
        await user.storage.from(BUCKET).download(first.storage_path),
      ) as Blob;
      return {
        session: must(session),
        firstAttempt: first,
        audio: sha(Buffer.from(await audio.arrayBuffer())),
        weekly: must(credit),
        ledger: must(ledger),
        wallet: must(wallet),
        milestones: must(milestones) as unknown[],
        rewards: must(rewards),
      };
    }

    const panel = (row: SessionAnalysisRow) =>
      renderToStaticMarkup(
        createElement(SessionAnalysisPanel, {
          analysis: mapAnalysisRow(row),
          analysisStatus: "ready",
        }),
      );
    const showsSupport = (html: string) =>
      html.includes(DISTRESS_SUPPORT_COPY.title) &&
      html.includes("988") &&
      html.includes("trusted adult");

    const cases = [
      {
        name: "distress in the first answer",
        transcript: distressTranscript,
        first: cleanResult,
        flag: "self_harm",
      },
      {
        name: "moderation on the first answer",
        transcript: flaggedTranscript,
        first: moderationFlag,
        flag: "moderation",
      },
    ];

    for (const item of cases) {
      const id = await addSession({
        daysAgo: 0,
        transcript: item.transcript,
        scale: 4,
        completed: false,
      });
      await reprocess(id, item.first);
      await complete(id);
      const kept = await snapshotKept(id);

      await check(`${item.name}: flagged, with the support response`, async () => {
        const row = await analysisRow(id);
        assert.equal(row.safety_flag, item.flag);
        assert.ok(showsSupport(panel(row)));
        assert.ok(kept.milestones.length > 0, "needs earned milestones to keep");
      });

      await addAttempt(id, 2, CLEAN_RETAKE, 4);

      await check(`${item.name}: a failed retake run keeps the flag`, async () => {
        await reprocess(id, providerDown);
        const row = await analysisRow(id);
        assert.equal(row.safety_flag, item.flag);
        assert.ok(showsSupport(panel(row)));
      });

      await check(`${item.name}: a clean retake keeps the flag`, async () => {
        modelInputs.length = 0;
        await reprocess(id, cleanResult);
        const row = await analysisRow(id);
        assert.equal(row.safety_flag, item.flag);
        assert.equal(row.strength_title, RETAKE_TITLE);
        const html = panel(row);
        assert.ok(showsSupport(html), "support response still shown");
        assert.ok(html.includes(RETAKE_TITLE), "retake feedback shown");
        assert.equal(modelInputs.length, 1);
        assert.ok(!JSON.stringify(modelInputs[0]).includes(FLAGGED_WORDS));
      });

      await check(`${item.name}: running it again changes nothing`, async () => {
        await reprocess(id, cleanResult);
        // A run can also start from a row left failed or pending.
        must(
          await admin
            .from("session_analyses")
            .update({ status: "failed" })
            .eq("session_id", id),
        );
        await reprocess(id, cleanResult);
        const row = await analysisRow(id);
        assert.equal(row.safety_flag, item.flag);
        assert.ok(showsSupport(panel(row)));
      });

      await check(`${item.name}: history, audio and rewards are kept`, async () => {
        const again = await processGamificationEvent(admin, userId, {
          type: "session_completed",
          sessionId: id,
        });
        assert.equal(again.alreadyProcessed, true);
        assert.deepEqual(await snapshotKept(id), kept);
        const attempts = must(
          await user
            .from("session_attempts")
            .select("attempt_number, transcript")
            .eq("session_id", id)
            .order("attempt_number"),
        );
        assert.deepEqual(attempts, [
          { attempt_number: 1, transcript: item.transcript },
          { attempt_number: 2, transcript: CLEAN_RETAKE },
        ]);
      });
    }

    await check("retaken flagged sessions stay out of every trend", async () => {
      const { compared } = await snapshotTrends();
      // The control run earned this milestone. Earned milestones are kept.
      assert.ok(compared.skillMilestones.includes("skill_directness_range"));
      assert.deepEqual(
        { ...compared, skillMilestones: [] },
        before.compared,
      );
    });

    await check("control: an ordinary retake is not flagged", async () => {
      const id = await addSession({
        daysAgo: 0,
        transcript: "I want Friday off, if that works for you.",
        completed: false,
      });
      await reprocess(id, cleanResult);
      await addAttempt(id, 2, CLEAN_RETAKE, 1);
      modelInputs.length = 0;
      await reprocess(id, cleanResult);
      const row = await analysisRow(id);
      assert.equal(row.safety_flag, null);
      assert.ok(!showsSupport(panel(row)));
      assert.match(modelInputs[0]!.priorTranscript ?? "", /Friday off/);
    });

    console.log(`\nAll ${passed} safety flag isolation checks passed.`);
  } finally {
    if (userId) {
      if (files.length > 0) await admin.storage.from(BUCKET).remove(files);
      const removed = await admin.auth.admin.deleteUser(userId);
      const left = await db.query(
        `select (select count(*) from auth.users where id = $1)
              + (select count(*) from sessions where user_id = $1)
              + (select count(*) from storage.objects
                  where bucket_id = $2 and name like $1::text || '/%') as n`,
        [userId, BUCKET],
      );
      if (removed.error || Number(left.rows[0]!.n) !== 0) {
        console.error(`Cleanup incomplete for synthetic user ${userId}.`);
        process.exitCode = 1;
      } else {
        console.log("Synthetic user, sessions and recordings removed.");
      }
    }
    await db.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
