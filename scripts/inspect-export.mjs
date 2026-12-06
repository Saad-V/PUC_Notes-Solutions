import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2] ?? "out";
const paths = readdirSync(root, { recursive: true, encoding: "utf8" })
  .filter((path) => statSync(join(root, path)).isFile()).sort();
const sizes = paths.map((path) => ({ path, bytes: statSync(join(root, path)).size }));
const largest = sizes.reduce((max, asset) => asset.bytes > max.bytes ? asset : max);
if (paths.length > 20_000 || largest.bytes > 25 * 1024 * 1024) throw new Error("Cloudflare Free asset limit exceeded");

const privateNames = ["RESEND_API_KEY", "CONTACT_EMAIL", "CONTACT_FROM", "CLOUDFLARE_API_TOKEN"];
const canary = process.env.PUC_SECRET_CANARY;
const textAsset = /\.(?:js|mjs|html|json|txt|xml|css|map)$/;
for (const file of paths.filter((path) => textAsset.test(path))) {
  const body = readFileSync(join(root, file), "utf8");
  if (privateNames.some((name) => body.includes(name)) || (canary && body.includes(canary))) {
    throw new Error("Private configuration appears in an exported file: " + file);
  }
}
console.log(JSON.stringify({
  directory: root,
  files: sizes.length,
  bytes: sizes.reduce((total, asset) => total + asset.bytes, 0),
  html: paths.filter((path) => path.endsWith(".html")).length,
  largest,
}, null, 2));

const workerBundle = process.argv[3];
if (workerBundle && canary) {
  for (const file of readdirSync(workerBundle, { recursive: true, encoding: "utf8" }).filter((path) => textAsset.test(path))) {
    if (readFileSync(join(workerBundle, file), "utf8").includes(canary)) {
      throw new Error("Secret canary found in the Worker bundle: " + file);
    }
  }
  console.log("Worker dry-run bundle contains no secret canary");
}
