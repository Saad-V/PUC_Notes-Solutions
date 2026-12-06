import { describe, expect, it } from "vitest";
import { isPublicAsset } from "../../scripts/inspect-export.mjs";

const routes = new Set(["/", "/robots.txt", "/sitemap.xml", "/2nd-puc-physics/chapter-notes"]);
const publicFiles = new Set(["ads.txt", "manifest.json", "sw.js", "icons/icon.png", "config.json", ".env"]);

describe("static export public asset allowlist", () => {
  it("allows browser bundles and known public output", () => {
    for (const path of [
      "index.html", "index.txt", "_headers", "_redirects", "_puc-offline", "404.html",
      "robots.txt", "sitemap.xml", "ads.txt", "manifest.json", "sw.js", "icons/icon.png",
      "_next/static/chunks/a.123.js", "_next/static/chunks/a.123.css",
      "_next/static/media/a.123.woff2", "_next/static/build-id/_buildManifest.js",
      "2nd-puc-physics/chapter-notes.html", "2nd-puc-physics/chapter-notes.txt",
      "2nd-puc-physics/chapter-notes/__next.$c$slug/__PAGE__.txt",
    ]) expect(isPublicAsset(path, routes, publicFiles), path).toBe(true);
  });

  it("rejects untracked routes, server output, credentials and arbitrary configuration", () => {
    for (const path of [
      "missing.html", "missing/__next._tree.txt", "_next/static/chunks/a.js.map",
      "server/app/index.html", "_next/server/app/index.html", ".next/BUILD_ID",
      "_next/static/media/.env", "prerender-manifest.json", "routes-manifest.json",
      "required-server-files.json", "wrangler.jsonc", "worker/index.ts", "config.json",
      ".env", ".dev.vars",
    ]) expect(isPublicAsset(path, routes, publicFiles), path).toBe(false);
  });
});
