import { deepStrictEqual, equal } from "node:assert";
import { readdirSync } from "node:fs";
import { test as httpTest } from "@playwright/test";
import { expect, test } from "./fixtures";
import routes from "../baseline/routes.json";
import {
  getResourcesForCategory, getSubjectBySlug, getSupportedCategorySlugs,
} from "../../src/lib/data";

const category = "/2nd-puc-physics/chapter-notes";
const assets = () => readdirSync("out", { recursive: true, encoding: "utf8" }).map((file) => file.replaceAll("\\", "/"));

httpTest("all 696 previously accepted category combinations are served from assets", async ({ baseURL }) => {
  test.setTimeout(240_000);
  const combinations = getSupportedCategorySlugs();
  expect(combinations).toHaveLength(696);
  for (let offset = 0; offset < combinations.length; offset += 12) {
    await Promise.all(combinations.slice(offset, offset + 12).map(async (segments) => {
      const path = "/" + segments.join("/");
      const response = await fetch(new URL(path, baseURL), { redirect: "manual", signal: AbortSignal.timeout(15_000) });
      equal(response.status, 200, path);
      equal(response.headers.get("x-puc-worker"), null, path);
      await response.arrayBuffer();
    }));
  }
});

httpTest("asset-first routing serves HTML, CSS, JS, fonts, RSC, redirects and browser 404s", async ({ request }) => {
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

test("a nested URL survives direct navigation, refresh and browser history", async ({ page }) => {
  const documents: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "document") documents.push(new URL(request.url()).pathname);
  });
  expect((await page.goto(category))?.status()).toBe(200);
  expect((await page.reload())?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Physics Chapter-wise Notes");
  await page.getByRole("link", { name: /Back to Physics resources/ }).click();
  await expect(page).toHaveURL("/2nd-puc-physics");
  await page.goBack();
  await expect(page).toHaveURL(category);
  await page.goForward();
  await expect(page).toHaveURL("/2nd-puc-physics");
  deepStrictEqual(documents, [category, category], "App Router client navigation must not reload documents");
});

test("every populated baseline category renders the expected PDF destinations after a test unlock", async ({ context }) => {
  test.setTimeout(240_000);
  await context.addInitScript(() => localStorage.setItem("pdf_unlock_until", String(Date.now() + 3600000)));
  const categories = routes.sitemap.entries.map(({ loc }) => new URL(loc).pathname)
    .filter((path) => path.split("/").length === 3);
  expect(categories).toHaveLength(180);
  const pages = await Promise.all(Array.from({ length: 4 }, () => context.newPage()));
  const errors: string[] = [];
  for (const page of pages) page.on("pageerror", (error) => errors.push(error.message));
  try {
    await Promise.all(pages.map(async (page, index) => {
      for (let position = index; position < categories.length; position += pages.length) {
        const path = categories[position];
        const [, slug, categorySlug] = path.split("/");
        const subject = getSubjectBySlug(slug)!;
        const expected = getResourcesForCategory(subject.id, categorySlug).map(({ pdfUrl }) => pdfUrl);
        await page.goto(path, { waitUntil: "domcontentloaded" });
        const links = page.getByRole("main").locator('a[target="_blank"]');
        await expect(links, path).toHaveCount(expected.length);
        deepStrictEqual(await links.evaluateAll((items) => items.map((link) => link.getAttribute("href"))), expected, path);
      }
    }));
    deepStrictEqual(errors, [], "Category hydration errors");
  } finally {
    await Promise.all(pages.map((page) => page.close()));
  }
});
