#!/usr/bin/env node
/**
 * Apply Halo migrations to halo-testing only.
 * Refuses production credentials and production database URLs.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import pg from "pg";
import {
  TESTING_MIGRATION_ORDER,
  TESTING_PROJECT_REF,
  loadTestingEnv,
} from "./testing-env.mjs";

async function main() {
  const testing = loadTestingEnv({ requireDbUrl: true });
  const dbUrl = testing.HALO_TESTING_DB_URL.trim();

  console.log(`Applying Halo migrations to halo-testing (${TESTING_PROJECT_REF})`);

  const client = new pg.Client({
    connectionString: dbUrl,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();

  try {
    const identity = await client.query(
      "select current_user as db_user, current_database() as database_name",
    );
    console.log(
      `Connected to halo-testing database ${identity.rows[0].database_name} as ${identity.rows[0].db_user}.`,
    );

    for (const filename of TESTING_MIGRATION_ORDER) {
      const filePath = resolve("supabase/migrations", filename);
      if (!existsSync(filePath)) {
        throw new Error(`Missing migration file: ${filename}`);
      }
      console.log(`\n==> ${filename}`);
      const sql = readFileSync(filePath, "utf8");
      await client.query(sql);
    }
  } finally {
    await client.end();
  }

  console.log("\nAll halo-testing migrations applied.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
