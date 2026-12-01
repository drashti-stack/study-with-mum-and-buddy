import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { spawn } from "node:child_process";
import { resolveDatabaseEnv } from "../src/server/database-url.mjs";

function loadEnvFile() {
  try {
    const text = readFileSync(resolve(".env"), "utf8");
    for (const line of text.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (process.env[key] === undefined) process.env[key] = value;
    }
  } catch {
    // Production builds receive variables from the host, not from a file.
  }
}

loadEnvFile();

const { pooled, direct, source } = resolveDatabaseEnv();

if (!pooled || !direct) {
  console.error(
    "Missing the database URL. On Vercel, set STORAGE_POSTGRES_PRISMA_URL and STORAGE_POSTGRES_URL_NON_POOLING from the Supabase connection screen.",
  );
  process.exit(1);
}

let host = "unknown";
try {
  host = new URL(direct).host;
} catch {
  host = "unreadable";
}

console.log(`Prisma migrate is using ${host} from ${source}.`);

const child = spawn(resolve("node_modules/.bin/prisma"), process.argv.slice(2), {
  stdio: "inherit",
  env: {
    ...process.env,
    DATABASE_URL: pooled,
    DIRECT_URL: direct,
  },
});

child.on("error", (error) => {
  console.error(error.message);
  process.exit(1);
});

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 1);
});
