import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

export const TESTING_PROJECT_REF = "dooxlthlsuzoxvitckhl";
export const TESTING_SUPABASE_URL = `https://${TESTING_PROJECT_REF}.supabase.co`;
export const PRODUCTION_PROJECT_REF = "qimsncihvbfpstngtuzv";
export const TESTING_PORT = "3001";
export const TESTING_SITE_URL = "http://localhost:3001";

const REQUIRED_TESTING_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
];

export function parseEnvFile(filePath) {
  const values = {};
  if (!existsSync(filePath)) return values;
  for (const rawLine of readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[key] = value;
  }
  return values;
}

function hostFromUrl(url) {
  try {
    return new URL(url).host;
  } catch {
    return "";
  }
}

function fail(message) {
  throw new Error(message);
}

export function assertSafeTestingTarget(testing, production = {}) {
  const url = (testing.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
  const host = hostFromUrl(url);

  if (!url) {
    fail("Missing NEXT_PUBLIC_SUPABASE_URL in .env.testing.local.");
  }
  if (host !== `${TESTING_PROJECT_REF}.supabase.co`) {
    fail(
      `Refusing to start: testing URL must be ${TESTING_SUPABASE_URL}. Found host "${host || "invalid"}".`,
    );
  }
  if (url.includes(PRODUCTION_PROJECT_REF) || host.includes(PRODUCTION_PROJECT_REF)) {
    fail("Refusing to start: production Supabase project URL detected.");
  }

  const productionUrl = (production.NEXT_PUBLIC_SUPABASE_URL || "").replace(
    /\/$/,
    "",
  );
  if (productionUrl && url === productionUrl) {
    fail("Refusing to start: testing URL matches .env.local production URL.");
  }

  for (const key of REQUIRED_TESTING_KEYS) {
    if (!testing[key]?.trim()) {
      fail(`Missing ${key} in .env.testing.local.`);
    }
  }

  for (const key of [
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
  ]) {
    if (production[key] && testing[key] === production[key]) {
      fail(`Refusing to start: ${key} matches the production credential in .env.local.`);
    }
  }

  const dbUrl = testing.HALO_TESTING_DB_URL?.trim();
  if (dbUrl) {
    normalizeTestingDbUrl(dbUrl);
  }
}

export function normalizeTestingDbUrl(rawUrl) {
  const raw = (rawUrl || "").trim();
  if (!raw) {
    fail("Missing HALO_TESTING_DB_URL in .env.testing.local.");
  }
  if (raw.includes(PRODUCTION_PROJECT_REF)) {
    fail("Refusing to continue: HALO_TESTING_DB_URL points at production.");
  }
  if (!raw.includes(TESTING_PROJECT_REF)) {
    fail(
      "Refusing to continue: HALO_TESTING_DB_URL must include the halo-testing project ref.",
    );
  }

  const schemeSplit = raw.split("://");
  if (schemeSplit.length !== 2 || !/^postgres(ql)?$/i.test(schemeSplit[0])) {
    fail("HALO_TESTING_DB_URL must be a postgres connection URI.");
  }

  const rest = schemeSplit[1];
  const at = rest.lastIndexOf("@");
  if (at <= 0) {
    fail("HALO_TESTING_DB_URL is missing a host.");
  }

  const userinfo = rest.slice(0, at);
  const hostpart = rest.slice(at + 1);
  const colon = userinfo.indexOf(":");
  if (colon <= 0) {
    fail("HALO_TESTING_DB_URL is missing a database password.");
  }

  const user = decodeURIComponent(userinfo.slice(0, colon));
  let password = userinfo.slice(colon + 1);
  try {
    password = decodeURIComponent(password);
  } catch {
    // Keep the raw password if it is not URI-encoded yet.
  }
  if (password.startsWith("[") && password.endsWith("]") && password.length >= 2) {
    password = password.slice(1, -1);
  }
  if (!password || /YOUR-PASSWORD/i.test(password)) {
    fail("HALO_TESTING_DB_URL still contains a password placeholder.");
  }
  if (!user.includes(TESTING_PROJECT_REF) && !hostpart.includes(TESTING_PROJECT_REF)) {
    fail(
      "Refusing to continue: HALO_TESTING_DB_URL must include the halo-testing project ref.",
    );
  }
  if (user.includes(PRODUCTION_PROJECT_REF) || hostpart.includes(PRODUCTION_PROJECT_REF)) {
    fail("Refusing to continue: HALO_TESTING_DB_URL points at production.");
  }

  return `${schemeSplit[0]}://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${hostpart}`;
}

export function loadTestingEnv({ requireDbUrl = false } = {}) {
  const testingPath = resolve(".env.testing.local");
  if (!existsSync(testingPath)) {
    fail(
      "Missing .env.testing.local. Create it with halo-testing credentials only.",
    );
  }

  const testing = parseEnvFile(testingPath);
  const production = parseEnvFile(resolve(".env.local"));
  assertSafeTestingTarget(testing, production);

  if (requireDbUrl && !testing.HALO_TESTING_DB_URL?.trim()) {
    fail(
      "Missing HALO_TESTING_DB_URL in .env.testing.local. Use the halo-testing database connection string.",
    );
  }

  if (testing.HALO_TESTING_DB_URL?.trim()) {
    testing.HALO_TESTING_DB_URL = normalizeTestingDbUrl(testing.HALO_TESTING_DB_URL);
  }

  return testing;
}

export const TESTING_MIGRATION_ORDER = [
  "20260803_create_reflections.sql",
  "20260804_extend_reflections_sessions.sql",
  "20260804_reflections_audio_storage.sql",
  "20260804_reflections_transcript.sql",
  "20260805_create_sessions.sql",
  "20260806_session_attune_flow.sql",
  "20260806_journey_metrics.sql",
  "20260806_profiles_connections.sql",
  "20260806_username_availability_anon.sql",
  "20260806_orbits.sql",
  "20260807_professional_profiles.sql",
  "20260807_remove_professional_verification_gate.sql",
  "20260808_fix_connection_guard_rls.sql",
  "20260808_orbit_recommendations.sql",
  "20260808_schedule_orbit_reminders.sql",
  "20260809_user_voice_summaries.sql",
  "20260810_generalize_connections.sql",
  "20260811_gamification.sql",
  "20260812_launch_readiness.sql",
  "20260813_age_gate.sql",
  "20260814_universe_cosmetics.sql",
  "20260815_unlimited_cosmetic_placements.sql",
  "20260816_security_hardening.sql",
  "20261227_confidence_platform.sql",
  "20261227_halo_api_grants.sql",
  "20261227_youth_safety.sql",
  "20261228_eligibility_attach_guard.sql",
  "20261229_recording_disclosure_guard.sql",
  "20261230_clear_notifications.sql",
  "20261231_universe_customization.sql",
  "20270101_security_hardening.sql",
  "20270102_abuse_and_reward_locks.sql",
  "20270103_signup_csp_permissions.sql",
  "20270104_signup_eligibility_carryforward.sql",
  "20270104c_impact_stats.sql",
  "20270104d_site_visits.sql",
  "20270105_impact_anonymous_sessions.sql",
];
