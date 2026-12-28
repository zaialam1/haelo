#!/usr/bin/env node
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { TESTING_MIGRATION_ORDER, TESTING_PROJECT_REF } from "./testing-env.mjs";

const outDir = resolve("supabase/testing");
mkdirSync(outDir, { recursive: true });

const parts = [
  "-- Halo testing setup for project ref " + TESTING_PROJECT_REF,
  "-- Run only in the halo-testing SQL editor.",
  "-- Do not run this against production.",
  "-- No production users, recordings, transcripts, or private data are included.",
  "",
];

for (const filename of TESTING_MIGRATION_ORDER) {
  const sql = readFileSync(resolve("supabase/migrations", filename), "utf8");
  parts.push(`-- >>> BEGIN ${filename}`);
  parts.push(sql.trimEnd());
  parts.push(`-- <<< END ${filename}`);
  parts.push("");
}

const outFile = resolve(outDir, "halo_testing_setup.sql");
writeFileSync(outFile, parts.join("\n") + "\n");
console.log(`Wrote ${outFile}`);
