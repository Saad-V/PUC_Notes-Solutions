import { expect, test } from "@playwright/test";

test("preview prevents indexing for both assets and API responses", async ({ request }) => {
  const home = await request.get("/");
  expect(home.status()).toBe(200);
  expect(home.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  expect(home.headers()["x-puc-worker"]).toBeUndefined();
  const api = await request.get("/api/contact");
  expect(api.status()).toBe(405);
  expect(api.headers()["x-puc-worker"]).toBe("executed");
  expect(api.headers()["x-robots-tag"]).toBe("noindex, nofollow");
});
