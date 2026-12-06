import { deepStrictEqual } from "node:assert";
import { readFile } from "node:fs/promises";
import { test } from "@playwright/test";
import { baselineFile, captureBaseline, semanticFile } from "../baseline/capture.mjs";

// The static Next.js 404 document renders the existing root layout immediately.
const static404 = {
  h1: ["404"],
  internalLinks: [
    "/", "/10thkseebresources", "/1stpuckarnataka", "/2ndpuckarnataka",
    "/about", "/contact", "/kcet", "/privacy-policy", "/terms-conditions",
  ],
};

test("production build preserves routes, sitemap, statuses and rendered metadata", async ({ baseURL }) => {
  test.setTimeout(process.env.PUC_PREVIEW_URL ? 300_000 : 120_000);
  const preview = Boolean(process.env.PUC_PREVIEW_URL) || process.env.PUC_PREVIEW_LOCAL === "1";
  const { routes: actual, semantics } = await captureBaseline(baseURL!, { preview });
  if (preview) {
    for (const page of [...semantics.pages, ...semantics.probes]) {
      deepStrictEqual(page.xRobotsTag, "noindex, nofollow", page.path + " preview indexing protection");
      // The preview-only HTTP header is additive to the original page robots directives.
      page.xRobotsTag = null;
    }
  }
  const expected = JSON.parse(await readFile(baselineFile, "utf8")) as typeof actual;
  const expectedSemantics = JSON.parse(await readFile(semanticFile, "utf8")) as typeof semantics;
  deepStrictEqual(actual.legacyPaths, expected.legacyPaths, "Legacy paths");
  deepStrictEqual(actual.registeredPaths, expected.registeredPaths, "Registered paths");
  deepStrictEqual(actual.categoryPaths, expected.categoryPaths, "Linked category paths");
  deepStrictEqual(actual.sitemap, expected.sitemap, "Sitemap");
  deepStrictEqual(actual.probes, expected.probes, "HTTP probes");
  deepStrictEqual(actual.pages.map(({ path }) => path), expected.pages.map(({ path }) => path), "Crawled pages");
  for (const [index, page] of actual.pages.entries()) {
    deepStrictEqual(page, expected.pages[index], page.path);
    deepStrictEqual(semantics.pages[index], expectedSemantics.pages[index], page.path + " rendered semantics");
  }
  deepStrictEqual(semantics.robotsTxt, expectedSemantics.robotsTxt, "robots.txt directives");
  const missingPaths = new Set(expected.probes.filter(({ status }) => status === 404).map(({ path }) => path));
  const expectedProbes = expectedSemantics.probes.map((probe) =>
    missingPaths.has(probe.path) ? { ...probe, ...static404 } : probe,
  );
  deepStrictEqual(semantics.probes, expectedProbes, "Probe headings and metadata");
});
