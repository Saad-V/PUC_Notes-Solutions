import { expect, test } from "@playwright/test";
import { getSupportedCategorySlugs } from "../../src/lib/data";

test("all 696 supported category combinations serve asset HTML", async ({ request }, testInfo) => {
  test.setTimeout(240_000);
  const preview = testInfo.project.name === "cloudflare-preview";
  const combinations = getSupportedCategorySlugs();
  expect(combinations).toHaveLength(696);
  for (let offset = 0; offset < combinations.length; offset += 12) {
    await Promise.all(combinations.slice(offset, offset + 12).map(async (segments) => {
      const path = "/" + segments.join("/");
      const response = await request.get(path, { maxRedirects: 0, maxRetries: 1, timeout: 20_000 });
      try {
        const headers = response.headers();
        expect(response.status(), path).toBe(200);
        expect(headers["content-type"], path).toMatch(/^text\/html\b/);
        expect(headers["x-puc-worker"], path).toBeUndefined();
        if (preview) expect(headers["x-robots-tag"], path).toBe("noindex, nofollow");
      } finally {
        await response.dispose();
      }
    }));
  }
});
