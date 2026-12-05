import { deepStrictEqual } from "node:assert";
import { readFile } from "node:fs/promises";
import { test } from "@playwright/test";
import { baselineFile, captureBaseline, semanticFile } from "../baseline/capture.mjs";

test("production build preserves routes, sitemap, statuses and rendered metadata", async ({ baseURL }) => {
  test.setTimeout(120_000);
  const { routes: actual, semantics } = await captureBaseline(baseURL!);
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
  deepStrictEqual(semantics.probes, expectedSemantics.probes, "Probe headings and metadata");
});
