import { deepStrictEqual } from "node:assert";
import { readFile } from "node:fs/promises";
import { test } from "@playwright/test";
import { baselineFile, captureBaseline } from "../baseline/capture.mjs";

test("production build preserves routes, sitemap, statuses and rendered metadata", async ({ baseURL }) => {
  test.setTimeout(120_000);
  const expected = JSON.parse(await readFile(baselineFile, "utf8")) as Awaited<ReturnType<typeof captureBaseline>>;
  const actual = await captureBaseline(baseURL!);
  deepStrictEqual(actual.legacyPaths, expected.legacyPaths, "Legacy paths");
  deepStrictEqual(actual.registeredPaths, expected.registeredPaths, "Registered paths");
  deepStrictEqual(actual.categoryPaths, expected.categoryPaths, "Linked category paths");
  deepStrictEqual(actual.sitemap, expected.sitemap, "Sitemap");
  deepStrictEqual(actual.probes, expected.probes, "HTTP probes");
  deepStrictEqual(actual.pages.map(({ path }) => path), expected.pages.map(({ path }) => path), "Crawled pages");
  for (const [index, page] of actual.pages.entries()) {
    deepStrictEqual(page, expected.pages[index], page.path);
  }
});
