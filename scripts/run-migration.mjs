import dotenv from "dotenv";
import postgres from "postgres";
import { readFileSync } from "fs";

dotenv.config({ path: ".env.local" });

const sql = postgres(process.env.DATABASE_URL, { prepare: false });

const migration = readFileSync(
  "src/server/db/migrations/0000_illegal_shooting_star.sql",
  "utf-8"
);

// Split on the drizzle statement breakpoints
const statements = migration
  .split("--> statement-breakpoint")
  .map((s) => s.trim())
  .filter(Boolean);

console.log(`Running ${statements.length} statements...`);

for (let i = 0; i < statements.length; i++) {
  try {
    await sql.unsafe(statements[i]);
    console.log(`  [${i + 1}/${statements.length}] OK`);
  } catch (err) {
    // Skip "already exists" errors if re-running
    if (err.code === "42710" || err.code === "42P07") {
      console.log(`  [${i + 1}/${statements.length}] Already exists, skipping`);
    } else {
      console.error(`  [${i + 1}/${statements.length}] ERROR:`, err.message);
      process.exit(1);
    }
  }
}

console.log("Migration complete!");
await sql.end();
