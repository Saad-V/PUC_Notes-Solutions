import { spawnSync } from "node:child_process";
import { readdirSync, renameSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { inspectExport } from "./inspect-export.mjs";

const mode = process.argv[2] ?? "production";
if (!["production", "fixture", "preview"].includes(mode)) throw new Error("Unknown static build mode");
const production = mode === "production";
const result = spawnSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], {
  stdio: "inherit",
  env: {
    ...process.env,
    PUC_BUILD_MODE: mode,
    NEXT_PUBLIC_DISABLE_ANALYTICS: production ? "false" : "true",
    NEXT_PUBLIC_ADSENSE_CLIENT_ID: production ? (process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID ?? "") : "",
    NEXT_PUBLIC_ENABLE_TEST_ADS: "false",
    NEXT_PUBLIC_GAM_NETWORK_CODE: mode === "fixture" ? "999999999"
      : production && process.env.PUC_ENABLE_REWARDED_ADS === "1" ? (process.env.NEXT_PUBLIC_GAM_NETWORK_CODE ?? "") : "",
    BUILD_DATE: production ? (process.env.BUILD_DATE ?? "") : "",
    NEXT_TELEMETRY_DISABLED: "1",
  },
});
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);

const directory = resolve(mode === "preview" ? "out-preview" : "out");
const paths = readdirSync(directory, { recursive: true, encoding: "utf8" })
  .map((file) => file.replaceAll("\\", "/"))
  .filter((file) => file.endsWith(".html") && !file.startsWith("_") && !["404.html", "index.html", "offline.html"].includes(file))
  .map((file) => "/" + file.slice(0, -".html".length)).sort();
if (paths.length > 2000) throw new Error("Static redirect limit exceeded");
if (paths.length < 700) throw new Error("Export is missing the legacy route inventory");

// Cloudflare HTML handling uses 307 for slash normalization unless a route overrides it.
// Keep the original public offline URL, without making /offline an HTML alias.
renameSync(resolve(directory, "offline.html"), resolve(directory, "_puc-offline"));
const redirects = ["/offline.html /_puc-offline 200", ...paths.map((route) => route + "/ " + route + " 308")];
writeFileSync(resolve(directory, "_redirects"), redirects.join("\n") + "\n");
const headers = [
  "/sw.js\n  Content-Type: application/javascript",
  "/offline.html\n  Content-Type: text/html; charset=utf-8",
  "/_puc-offline\n  Content-Type: text/html; charset=utf-8",
];
if (mode === "preview") headers.push("/*\n  X-Robots-Tag: noindex, nofollow");
writeFileSync(resolve(directory, "_headers"), headers.join("\n\n") + "\n");
console.log("Prepared " + paths.length + " permanent slash redirects in " + directory);

console.log(JSON.stringify(inspectExport(directory), null, 2));
