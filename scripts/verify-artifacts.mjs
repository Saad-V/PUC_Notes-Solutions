import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";

const secret = "puc-private-canary-" + randomUUID();
const env = { ...process.env, RESEND_API_KEY: secret, PUC_SECRET_CANARY: secret };
// Scope the same synthetic private value to the build and both artifact checks.
for (const args of [
  ["scripts/build-static.mjs", "fixture"],
  ["node_modules/wrangler/bin/wrangler.js", "deploy", "--env=", "--dry-run", "--outdir", ".worker-dist"],
  ["scripts/inspect-export.mjs", "out", ".worker-dist"],
]) {
  const result = spawnSync(process.execPath, args, { env, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
