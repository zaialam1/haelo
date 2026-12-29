#!/usr/bin/env node
/**
 * Read-only production schema check.
 * Does not apply migrations. Refuses the halo-testing project.
 */
import { parseEnvFile, PRODUCTION_PROJECT_REF, TESTING_PROJECT_REF } from "./testing-env.mjs";
import { resolve } from "node:path";

const REQUIRED_COLUMNS = {
  sessions: ["comfort_before", "comfort_after"],
  session_attempts: ["acoustic_metrics", "acoustic_algorithm_version"],
  session_analyses: [
    "content_title",
    "delivery_title",
    "analysis_schema_version",
    "safety_flag",
  ],
  profiles: ["eligibility_status", "recording_disclosure_accepted_at"],
};

const REQUIRED_TABLES = [
  "eligibility_tickets",
  "parental_consent_requests",
  "notifications",
];

const REQUIRED_RPCS = [
  "attach_eligibility_ticket",
  "current_user_recording_allowed",
  "is_practice_eligible_status",
];

function fail(message) {
  throw new Error(message);
}

async function main() {
  const production = parseEnvFile(resolve(".env.local"));
  const url = (production.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
  const key = production.SUPABASE_SERVICE_ROLE_KEY || "";
  let host = "";
  try {
    host = new URL(url).host;
  } catch {
    fail("Production URL in .env.local is missing or invalid.");
  }

  if (host !== `${PRODUCTION_PROJECT_REF}.supabase.co`) {
    fail(`Refusing to verify: .env.local is not the production project.`);
  }
  if (url.includes(TESTING_PROJECT_REF) || host.includes(TESTING_PROJECT_REF)) {
    fail("Refusing to verify: testing project URL detected.");
  }
  if (!key.trim()) {
    fail("Missing SUPABASE_SERVICE_ROLE_KEY in .env.local.");
  }

  const response = await fetch(`${url}/rest/v1/`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      Accept: "application/openapi+json",
    },
  });
  if (!response.ok) {
    fail(`Production schema request failed (${response.status}).`);
  }

  const spec = await response.json();
  const definitions = spec.definitions || spec.components?.schemas || {};
  const paths = spec.paths || {};

  const missingTables = REQUIRED_TABLES.filter((name) => !definitions[name]);
  const missingColumns = [];
  for (const [table, columns] of Object.entries(REQUIRED_COLUMNS)) {
    const props = definitions[table]?.properties || {};
    for (const column of columns) {
      if (!props[column]) missingColumns.push(`${table}.${column}`);
    }
  }
  const missingRpcs = REQUIRED_RPCS.filter(
    (name) => !paths[`/rpc/${name}`],
  );

  const clearAllReady = Boolean(
    definitions.notifications?.properties?.id,
  );

  const report = {
    project: PRODUCTION_PROJECT_REF,
    tables: REQUIRED_TABLES.filter((name) => definitions[name]),
    missingTables,
    missingColumns,
    rpcs: REQUIRED_RPCS.filter((name) => paths[`/rpc/${name}`]),
    missingRpcs,
    notificationsTablePresent: clearAllReady,
  };
  console.log(JSON.stringify(report, null, 2));

  const failures = [];
  if (missingTables.length) {
    failures.push(`missing tables: ${missingTables.join(", ")}`);
  }
  if (missingColumns.length) {
    failures.push(`missing columns: ${missingColumns.join(", ")}`);
  }
  if (missingRpcs.length) {
    failures.push(`missing functions: ${missingRpcs.join(", ")}`);
  }

  if (failures.length) {
    throw new Error(`Production schema verification failed: ${failures.join("; ")}`);
  }

  console.log(
    "Production schema matches the December 27 migrations. Do not reapply those files unless a later check finds them missing.",
  );
  console.log(
    "This API check cannot see notification delete policies. Confirm 20261230_clear_notifications.sql separately before relying on Clear all.",
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
