/**
 * Verify Supabase URL/key reachability and Auth settings.
 * Usage: pnpm run verify:supabase
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

function loadEnv() {
  for (const name of [".env.local", ".env"]) {
    const envPath = path.join(root, name);
    if (!fs.existsSync(envPath)) continue;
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
}

loadEnv();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const keyType = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ? "anon JWT"
  : process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ? "publishable"
    : "missing";

console.log("Supabase URL:", url || "(missing)");
console.log("Key type:", keyType);

if (!url || !key) {
  console.error(
    "\nFAIL: Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env",
  );
  process.exit(1);
}

const headers = {
  apikey: key,
  Authorization: `Bearer ${key}`,
};

async function main() {
  // Auth settings
  const settingsRes = await fetch(`${url}/auth/v1/settings`, { headers });
  if (!settingsRes.ok) {
    console.error("\nFAIL: Auth settings request failed:", settingsRes.status);
    console.error(await settingsRes.text());
    process.exit(1);
  }
  const settings = await settingsRes.json();
  console.log("Auth email enabled:", settings.external?.email === true);
  console.log("Mailer autoconfirm:", settings.mailer_autoconfirm);

  if (settings.mailer_autoconfirm === false) {
    console.warn(
      "WARN: Confirm email is ON. Disable it for the prototype:\n  Authentication → Providers → Email → Confirm email → Off",
    );
  }

  // REST reachability (tables may 404/PGRST if schema not applied)
  const studentsRes = await fetch(`${url}/rest/v1/students?select=id&limit=1`, {
    headers: { ...headers, Prefer: "count=exact" },
  });

  if (studentsRes.status === 404 || studentsRes.status === 400) {
    console.warn(
      "WARN: students table not found. Run supabase/setup-all.sql in the SQL Editor.",
    );
  } else if (!studentsRes.ok) {
    console.warn(
      "WARN: students query failed:",
      studentsRes.status,
      await studentsRes.text(),
    );
  } else {
    console.log("students table: OK");
  }

  // Optional login probe via env (never required)
  const email = process.env.VERIFY_ADMIN_EMAIL;
  const password = process.env.VERIFY_ADMIN_PASSWORD;
  if (email && password) {
    const loginRes = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const body = await loginRes.json().catch(() => ({}));
    if (loginRes.ok && body.access_token) {
      console.log("Admin login probe: OK");
    } else {
      console.error(
        "Admin login probe: FAIL",
        body.error_code || body.msg || body.error || loginRes.status,
      );
      console.error(
        "Fix: Authentication → Users — create/reset user with Auto Confirm, disable Confirm email.",
      );
      process.exit(1);
    }
  } else {
    console.log(
      "Skip login probe (set VERIFY_ADMIN_EMAIL and VERIFY_ADMIN_PASSWORD to test credentials).",
    );
  }

  if (keyType !== "anon JWT") {
    console.warn(
      "WARN: Prefer NEXT_PUBLIC_SUPABASE_ANON_KEY (eyJ...) for production.",
    );
  }

  console.log("\nSupabase connectivity: OK");
}

main().catch((err) => {
  console.error("FAIL:", err.message);
  process.exit(1);
});
