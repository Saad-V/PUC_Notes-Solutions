import { expect, test } from "@playwright/test";

test("real browser cache and service worker handle direct, repeat and offline navigation", async ({ page, context, baseURL }) => {
  const offlinePath = "/2nd-puc-physics/chapter-notes";
  const thirdParty: string[] = [];
  context.on("request", (request) => {
    if (new URL(request.url()).origin !== baseURL) thirdParty.push(request.url());
  });
  const first = await page.goto(offlinePath, { waitUntil: "networkidle" });
  expect(first?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Physics Chapter-wise Notes");
  const serviceWorker = await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.scriptURL);
  expect(serviceWorker).toBe(new URL("/sw.js", baseURL).href);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  const repeat = await page.goto(offlinePath, { waitUntil: "networkidle" });
  expect(repeat?.fromServiceWorker()).toBe(true);
  await context.setOffline(true);
  try {
    await page.goto(offlinePath);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("You're Offline");
  } finally {
    await context.setOffline(false);
  }
  expect(thirdParty).toEqual([]);
});
