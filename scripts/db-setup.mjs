/**
 * Apply supabase/setup-all.sql using DATABASE_URL from .env
 * Usage: node scripts/db-setup.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

function loadEnv() {
  const envPath = path.join(root, ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnv();

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl || databaseUrl.includes("YOUR_PASSWORD")) {
  console.error(
    "Set DATABASE_URL in .env first, e.g.\n" +
      "DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@db.lraoroerdfytvujhoubw.supabase.co:5432/postgres",
  );
  process.exit(1);
}

const sql = fs.readFileSync(
  path.join(root, "supabase", "setup-all.sql"),
  "utf8",
);

const { default: pg } = await import("pg");
const client = new pg.Client({ connectionString: databaseUrl });

try {
  await client.connect();
  console.log("Connected. Running setup-all.sql...");
  await client.query(sql);
  console.log("Database setup complete.");
} catch (err) {
  console.error("Setup failed:", err.message);
  process.exit(1);
} finally {
  await client.end();
}
