import { expect, test, type APIResponse } from "@playwright/test";
import { DomUtils, parseDocument } from "htmlparser2";

function expectPreview(response: APIResponse, status: number, worker = false) {
  expect(response.status(), response.url()).toBe(status);
  expect(response.headers()["x-robots-tag"], response.url()).toBe("noindex, nofollow");
  expect(response.headers()["x-puc-worker"], response.url()).toBe(worker ? "executed" : undefined);
}

test("preview serves browser assets and RSC payloads directly", async ({ request }) => {
  const home = await request.get("/", { maxRedirects: 0 });
  expectPreview(home, 200);
  expect(home.headers()["content-type"]).toMatch(/^text\/html/);
  const nodes = parseDocument(await home.text()).children;
  const stylesheet = DomUtils.findOne((node) => node.name === "link" && node.attribs.rel === "stylesheet", nodes);
  const script = DomUtils.findOne((node) => node.name === "script" && /^\/_next\/static\//.test(node.attribs.src ?? ""), nodes);
  const font = DomUtils.findOne((node) => node.name === "link" && node.attribs.as === "font", nodes);
  const assets = [
    [stylesheet?.attribs.href, /^text\/css/],
    [script?.attribs.src, /^(application|text)\/javascript/],
    [font?.attribs.href, /^font\/woff2/],
    ["/2nd-puc-physics/chapter-notes/__next._tree.txt", /^text\/plain/],
    ["/sitemap.xml", /^(application|text)\/xml/],
    ["/robots.txt", /^text\/plain/],
    ["/ads.txt", /^text\/plain/],
    ["/sw.js", /^(application|text)\/javascript/],
    ["/offline.html", /^text\/html/],
  ] as const;

  for (const [path, mime] of assets) {
    expect(path).toMatch(/^\/(?!\/)/);
    const response = await request.get(path!, { maxRedirects: 0 });
    expectPreview(response, 200);
    expect(response.headers()["content-type"], path).toMatch(mime);
  }
});

test("preview preserves exact slash redirect status and query values", async ({ request, baseURL }) => {
  for (const path of ["/2nd-puc-physics", "/2nd-puc-physics/chapter-notes"]) {
    const query = "?source=archive&label=term%201&tag=one&tag=two";
    const response = await request.get(path + "/" + query, { maxRedirects: 0 });
    expectPreview(response, 308);
    const location = new URL(response.headers().location, baseURL);
    expect(location.origin).toBe(baseURL);
    expect(location.pathname).toBe(path);
    expect([...location.searchParams]).toEqual([...new URLSearchParams(query)]);
  }
});

test("preview returns asset 404s for missing and private paths", async ({ request }) => {
  const paths = [
    "/migration-baseline-not-a-route", "/_next/static/chunks/puc-preview-missing.js",
    "/puc-preview-missing.ico", "/offline", "/.env", "/.dev.vars", "/.next/BUILD_ID",
    "/server/app/index.html", "/prerender-manifest.json", "/routes-manifest.json",
    "/required-server-files.json", "/wrangler.jsonc", "/worker/index.ts", "/_headers", "/_redirects",
  ];
  for (const path of paths) {
    expectPreview(await request.get(path, { maxRedirects: 0 }), 404);
  }
  const navigation = await request.get(paths[0], { headers: { "sec-fetch-mode": "navigate" }, maxRedirects: 0 });
  expectPreview(navigation, 404);
  expect(navigation.headers()["content-type"]).toMatch(/^text\/html/);
});

test("preview sends API requests to the Worker", async ({ request }) => {
  expectPreview(await request.get("/api/contact", { maxRedirects: 0 }), 405, true);
  expectPreview(await request.get("/api/puc-edge-confirmation", { maxRedirects: 0 }), 404, true);
});
