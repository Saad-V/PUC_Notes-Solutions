import { lstatSync, readFileSync, readdirSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const controls = new Set(["_headers", "_redirects"]);
const extras = new Set(["404.html", "_puc-offline", ...controls]);
const privateNames = ["RESEND_API_KEY", "CONTACT_EMAIL", "CONTACT_FROM", "CLOUDFLARE_API_TOKEN"];
const publicExtensions = new Set([".svg", ".png", ".ico", ".webp", ".jpg", ".jpeg", ".woff2", ".txt"]);

function walk(root, directory = "") {
  const entries = readdirSync(join(root, directory), { withFileTypes: true });
  const files = [];
  let directories = 0;
  for (const entry of entries) {
    const path = directory ? directory + "/" + entry.name : entry.name;
    if (entry.isDirectory()) {
      const child = walk(root, path);
      directories += 1 + child.directories;
      files.push(...child.files);
    } else if (entry.isFile()) {
      files.push(path);
    } else {
      throw new Error("Non-regular export entry: " + path);
    }
  }
  return { files, directories };
}

/** @param {string} path @param {Set<string>} routes @param {Set<string>} publicFiles */
export function isPublicAsset(path, routes, publicFiles) {
  if (path.split("/").some((segment) => segment.startsWith("."))) return false;
  if (extras.has(path)) return true;
  if (publicFiles.has(path) && (publicExtensions.has(extname(path)) || ["manifest.json", "sw.js"].includes(path))) {
    return true;
  }

  if (path.startsWith("_next/static/")) {
    return /^_next\/static\/(?:chunks\/[\w.-]+\.(?:js|css)|media\/[\w.-]+\.(?:woff2|png|svg|webp)|[\w-]+\/(?:_buildManifest|_clientMiddlewareManifest|_ssgManifest)\.js)$/.test(path);
  }

  if (routes.has("/" + path) && ["icon.png", "robots.txt", "sitemap.xml"].includes(path)) return true;
  if (path === "index.html" || path === "index.txt") return routes.has("/");
  if (path.endsWith(".html") || path.endsWith(".txt")) {
    const route = "/" + path.slice(0, path.lastIndexOf("."));
    if (routes.has(route)) return true;
  }

  // A route's RSC flight files include top-level and segmented payloads.
  const parts = path.split("/");
  const payload = parts.findIndex((part) => part.startsWith("__next."));
  if (payload < 0) return false;
  const route = "/" + parts.slice(0, payload).join("/");
  return routes.has(route) && parts.slice(payload).every((part) => /^[\w.$-]+$/.test(part))
    && parts.at(-1).endsWith(".txt");
}

export function inspectExport(root = "out", workerBundle) {
  if (!lstatSync(root).isDirectory()) throw new Error("Expected a real export directory");
  const manifest = JSON.parse(readFileSync(".next/prerender-manifest.json", "utf8"));
  const routes = new Set(Object.keys(manifest.routes));
  const publicFiles = new Set(walk("public").files);
  const { files, directories } = walk(root);
  const sizes = [];
  const canaries = [process.env.PUC_SECRET_CANARY, process.env.RESEND_API_KEY, process.env.CLOUDFLARE_API_TOKEN]
    .filter((value) => value && value.length >= 8);
  for (const path of files.sort()) {
    if (!isPublicAsset(path, routes, publicFiles)) throw new Error("Unexpected public asset: " + path);
    const body = readFileSync(join(root, path));
    if ([...privateNames, ...canaries].some((marker) => body.includes(marker))) {
      throw new Error("Private configuration appears in an exported file: " + path);
    }
    sizes.push({ path, bytes: body.length });
  }
  if (["_headers", "_redirects", "index.html", "404.html", "sitemap.xml", "_puc-offline"]
    .some((path) => !files.includes(path))) throw new Error("Incomplete static export");
  const largest = sizes.reduce((max, asset) => asset.bytes > max.bytes ? asset : max);
  const uploadable = files.filter((path) => !controls.has(path)).length;
  if (uploadable > 20_000 || largest.bytes > 25 * 1024 * 1024) {
    throw new Error("Cloudflare Free asset limit exceeded");
  }

  if (workerBundle && canaries.length) {
    for (const path of walk(workerBundle).files) {
      const body = readFileSync(join(workerBundle, path));
      if (canaries.some((canary) => body.includes(canary))) throw new Error("Secret canary found in the Worker bundle: " + path);
    }
    console.log("Worker dry-run bundle contains no secret canary");
  }
  return {
    directory: root,
    directoryEntries: files.length + directories,
    directories,
    files: sizes.length,
    wranglerControlFiles: sizes.length - uploadable,
    uploadable,
    bytes: sizes.reduce((total, asset) => total + asset.bytes, 0),
    html: files.filter((path) => path.endsWith(".html")).length,
    largest,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  console.log(JSON.stringify(inspectExport(process.argv[2], process.argv[3]), null, 2));
}
