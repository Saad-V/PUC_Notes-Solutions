import { readdirSync } from "node:fs";
import { expect, test } from "@playwright/test";

const category = "/2nd-puc-physics/chapter-notes";
const assets = () => readdirSync("out", { recursive: true, encoding: "utf8" }).map((file) => file.replaceAll("\\", "/"));

test("asset-first routing serves HTML, CSS, JS, fonts, RSC, redirects and browser 404s", async ({ request }) => {
  const files = assets();
  const byExtension = (extension: string) => "/" + files.find((file) => file.startsWith("_next/static/") && file.endsWith(extension));
  const rsc = files.find((file) => file.startsWith("2nd-puc-physics/chapter-notes") && file.endsWith(".txt"));
  expect(rsc).toBeDefined();
  const resources = [
    [category, /text\/html/],
    [byExtension(".css"), /text\/css/],
    [byExtension(".js"), /javascript/],
    [byExtension(".woff2"), /font\/woff2/],
    ["/" + rsc, /text\/plain/],
  ] as const;
  for (const [url, contentType] of resources) {
    const response = await request.get(url);
    expect(response.status(), url).toBe(200);
    expect(response.headers()["content-type"], url).toMatch(contentType);
    expect(response.headers()["x-puc-worker"], url).toBeUndefined();
  }

  for (const path of ["/2nd-puc-physics", category]) {
    const response = await request.get(path + "/?from=search%20results&n=2", { maxRedirects: 0 });
    const location = new URL(response.headers()["location"], response.url());
    expect(response.status(), path).toBe(308);
    expect(location.pathname).toBe(path);
    expect(location.searchParams.get("from")).toBe("search results");
    expect(location.searchParams.get("n")).toBe("2");
    expect(response.headers()["x-puc-worker"]).toBeUndefined();
  }

  const missingPage = await request.get("/migration-baseline-not-a-route", { headers: { "Sec-Fetch-Mode": "navigate" } });
  expect(missingPage.status()).toBe(404);
  expect(missingPage.headers()["x-puc-worker"]).toBeUndefined();
  const missingAsset = await request.get("/_next/static/missing-file.js");
  expect(missingAsset.status()).toBe(404);
  expect(missingAsset.headers()["x-puc-worker"]).toBeUndefined();

  const offlinePage = await request.get("/offline.html", { maxRedirects: 0 });
  expect(offlinePage.status()).toBe(200);
  expect(offlinePage.headers()["x-puc-worker"]).toBeUndefined();
  const unusedOfflineAlias = await request.get("/offline", { headers: { "Sec-Fetch-Mode": "navigate" } });
  expect(unusedOfflineAlias.status()).toBe(404);
  const unmatchedAsset = await request.get("/migration-baseline-missing.ico");
  expect(unmatchedAsset.status()).toBe(404);
  expect(unmatchedAsset.headers()["x-puc-worker"]).toBeUndefined();

  const api = await request.get("/api/contact");
  expect(api.status()).toBe(405);
  expect(api.headers()["x-puc-worker"]).toBe("executed");
});
