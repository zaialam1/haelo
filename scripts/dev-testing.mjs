#!/usr/bin/env node
/**
 * Start Halo against the isolated halo-testing Supabase project.
 * Loads .env.testing.local explicitly. Next.js port number is not used
 * to choose credentials.
 */
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import {
  TESTING_PORT,
  TESTING_SITE_URL,
  TESTING_SUPABASE_URL,
  loadTestingEnv,
  parseEnvFile,
} from "./testing-env.mjs";

async function verifyTestingProject(env) {
  const response = await fetch(`${TESTING_SUPABASE_URL}/auth/v1/health`, {
    headers: {
      apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      Authorization: `Bearer ${env.NEXT_PUBLIC_SUPABASE_ANON_KEY}`,
    },
  });
  if (!response.ok) {
    throw new Error(
      `halo-testing health check failed (${response.status}). Confirm the testing anon key.`,
    );
  }
}

async function main() {
  const testing = loadTestingEnv();
  await verifyTestingProject(testing);

  const localEnv = parseEnvFile(resolve(process.cwd(), ".env.local"));
  const testingOpenAi = (testing.OPENAI_API_KEY || "").trim();
  const localOpenAi = (localEnv.OPENAI_API_KEY || "").trim();
  const inheritedOpenAi = (process.env.OPENAI_API_KEY || "").trim();
  const openaiKey = testingOpenAi || localOpenAi || inheritedOpenAi;
  const openaiConfigured = Boolean(openaiKey);
  // Testing still sets models explicitly so local production env cannot override them.
  const analysisModel =
    (testing.OPENAI_ANALYSIS_MODEL || "").trim() || "gpt-6.2-sol";
  const transcriptionModel =
    (testing.OPENAI_TRANSCRIPTION_MODEL || "").trim() || "gpt-transcribe";

  console.log("Starting Halo testing server");
  console.log(`  target: ${TESTING_SUPABASE_URL}`);
  console.log(`  site:   ${TESTING_SITE_URL}`);
  console.log("  production .env.local is not used for Supabase credentials");
  console.log(
    `  openai: ${openaiConfigured ? "configured" : "missing"} (key is not printed)`,
  );
  console.log(`  analysis model: ${analysisModel}`);
  console.log(`  transcription model: ${transcriptionModel}`);
  console.log(
    `  service role: ${testing.SUPABASE_SERVICE_ROLE_KEY?.trim() ? "loaded for halo-testing" : "missing"}`,
  );

  const childEnv = {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: testing.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: testing.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: testing.SUPABASE_SERVICE_ROLE_KEY,
    NEXT_PUBLIC_SITE_URL: testing.NEXT_PUBLIC_SITE_URL || TESTING_SITE_URL,
    HALO_NEXT_DIST_DIR: ".next-testing",
    CRON_SECRET: testing.CRON_SECRET || "",
    RESEND_API_KEY: testing.RESEND_API_KEY || "",
    RESEND_FROM_EMAIL: testing.RESEND_FROM_EMAIL || "",
    HALO_ADMIN_EMAILS: testing.HALO_ADMIN_EMAILS || "",
    HALO_OWNER_EMAIL: testing.HALO_OWNER_EMAIL || "",
    ELIGIBILITY_COOKIE_SECRET: testing.ELIGIBILITY_COOKIE_SECRET || "",
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: testing.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "",
    TURNSTILE_SECRET_KEY: testing.TURNSTILE_SECRET_KEY || "",
    HALO_SUPABASE_CAPTCHA: testing.HALO_SUPABASE_CAPTCHA || "",
  };

  // Never inject an empty OPENAI_API_KEY. Prefer a testing-file key, then the
  // existing local key. Production Supabase credentials are never copied.
  if (openaiKey) {
    childEnv.OPENAI_API_KEY = openaiKey;
  } else {
    delete childEnv.OPENAI_API_KEY;
  }
  childEnv.OPENAI_ANALYSIS_MODEL = analysisModel;
  childEnv.OPENAI_TRANSCRIPTION_MODEL = transcriptionModel;

  const child = spawn(
    process.platform === "win32" ? "npx.cmd" : "npx",
    ["next", "dev", "-p", TESTING_PORT],
    {
      stdio: "inherit",
      env: childEnv,
    },
  );

  child.on("exit", (code, signal) => {
    if (signal) process.kill(process.pid, signal);
    process.exit(code ?? 1);
  });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
