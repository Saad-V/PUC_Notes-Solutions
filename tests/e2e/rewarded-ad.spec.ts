import type { Page } from "@playwright/test";
import inventory from "../../Inventory/content/resources.json";
import { expect, test } from "./fixtures";

const category = "/2nd-puc-physics/chapter-notes";
const fiveHoursMs = 5 * 60 * 60 * 1000;
const key = "pdf_unlock_until";
type AdEvent = "ready" | "grant" | "close" | "empty";

interface MockAdControls {
  emit(event: AdEvent): void;
  requests: string[];
  shown: number;
  destroyed: number;
}

async function installMock(page: Page, unsupported = false) {
  await page.clock.install({ time: new Date("2026-10-01T08:00:00Z") });
  await page.addInitScript((noSlot) => {
    const listeners = new Map<string, ((value: object) => void)[]>();
    const slot = { addService: () => slot, getSlotElementId: () => "mock-slot" };
    const control: MockAdControls = {
      requests: [],
      shown: 0,
      destroyed: 0,
      emit(event) {
        const name = {
          ready: "rewardedSlotReady",
          grant: "rewardedSlotGranted",
          close: "rewardedSlotClosed",
          empty: "slotRenderEnded",
        }[event];
        for (const callback of listeners.get(name) ?? []) {
          callback({
            slot,
            isEmpty: event === "empty",
            payload: { type: "mock-reward", amount: 1 },
            makeRewardedVisible: () => { control.shown += 1; },
          });
        }
      },
    };
    const mock = {
      apiReady: true,
      cmd: { push: (callback: () => void) => callback() },
      defineOutOfPageSlot: (path: string) => {
        control.requests.push(path);
        return noSlot ? null : slot;
      },
      pubads: () => ({
        addEventListener(event: string, callback: (value: object) => void) {
          listeners.set(event, [...(listeners.get(event) ?? []), callback]);
        },
      }),
      enableServices() {},
      display() {},
      destroySlots() {
        control.destroyed += 1;
        return true;
      },
      enums: { OutOfPageFormat: { REWARDED: 1 } },
    };
    Object.assign(window, { googletag: mock, mockAd: control });
  }, unsupported);
}

function emit(page: Page, event: AdEvent) {
  return page.evaluate((event) => (window as unknown as { mockAd: MockAdControls }).mockAd.emit(event), event);
}

function unlockUntil(page: Page) {
  return page.evaluate((key) => localStorage.getItem(key), key);
}

async function startAd(page: Page) {
  await page.getByRole("button", { name: "Watch Short Ad to Unlock (5 Hours)" }).click();
}

test("ready and granted events unlock for five hours, survive reload, then expire", async ({ page }) => {
  await installMock(page);
  await page.goto(category);
  await expect(page.getByText("Unlock Full PDF Access")).toBeVisible();
  await expect(page.getByRole("main").locator('a[target="_blank"]')).toHaveCount(0);
  await startAd(page);
  await expect(page.getByText("Requesting ad...")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { mockAd: MockAdControls }).mockAd.requests))
    .toEqual(["/999999999/rewarded_pdf_unlock"]);
  await emit(page, "ready");
  await expect(page.getByText("Ad Playing — Please Watch to Unlock")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { mockAd: MockAdControls }).mockAd.shown)).toBe(1);
  expect(await unlockUntil(page)).toBeNull();

  await emit(page, "grant");
  await expect(page.getByText("Reward Granted!")).toBeVisible();
  await emit(page, "close");
  await page.clock.runFor(800);
  await expect(page.getByText("5-Hour Unlimited Pass Active")).toBeVisible();
  const destinations = page.getByRole("main").locator('a[target="_blank"]');
  const expectedDestinations = inventory["2nd-pu-notes-physics"]
    .filter(({ resourceType }) => resourceType === "chapter_notes").map(({ pdfUrl }) => pdfUrl);
  await expect(destinations).toHaveCount(expectedDestinations.length);
  expect(await destinations.evaluateAll((links) => links.map((link) => link.getAttribute("href"))))
    .toEqual(expectedDestinations);
  const until = Number(await unlockUntil(page));
  const remaining = until - await page.evaluate(() => Date.now());
  expect(remaining).toBeGreaterThanOrEqual(fiveHoursMs - 2_000);
  expect(remaining).toBeLessThanOrEqual(fiveHoursMs);
  expect(await page.evaluate(() => (window as unknown as { mockAd: MockAdControls }).mockAd.destroyed)).toBe(1);
  await page.reload();
  await expect(page.getByText("5-Hour Unlimited Pass Active")).toBeVisible();
  await page.clock.setSystemTime(until + 1);
  await page.clock.runFor(1_000);
  await expect(page.getByText("Unlock Full PDF Access")).toBeVisible();
});

test("closing early keeps links locked and allows retry", async ({ page }) => {
  await installMock(page);
  await page.goto(category);
  await startAd(page);
  await expect(page.getByText("Requesting ad...")).toBeVisible();
  await emit(page, "ready");
  await emit(page, "close");
  await expect(page.getByText("Ad was closed before completing.", { exact: false })).toBeVisible();
  expect(await unlockUntil(page)).toBeNull();
  await expect(page.getByRole("main").locator('a[target="_blank"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Try Again" }).click();
  await expect(page.getByText("Requesting ad...")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { mockAd: MockAdControls }).mockAd.requests.length)).toBe(2);
});

for (const [state, value] of [["expired", "1"], ["invalid", "invalid-unlock-time"]]) {
  test(`a stored ${state} pass is removed during restoration`, async ({ page }) => {
    await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), { key, value });
    await page.goto(category);
    await expect(page.getByText("Unlock Full PDF Access")).toBeVisible();
    expect(await unlockUntil(page)).toBeNull();
    await expect(page.getByRole("main").locator('a[target="_blank"]')).toHaveCount(0);
  });
}

for (const failure of ["no fill", "unsupported format", "request timeout"] as const) {
  test(`${failure} triggers the five-second fallback`, async ({ page }) => {
    await installMock(page, failure === "unsupported format");
    await page.goto(category);
    await startAd(page);
    if (failure !== "unsupported format") {
      await expect(page.getByText("Requesting ad...")).toBeVisible();
      if (failure === "no fill") await emit(page, "empty");
      else await page.clock.runFor(15_000);
    }
    await expect(page.getByText("Showing Rewarded Sponsor Ad...")).toBeVisible();
    expect(await unlockUntil(page)).toBeNull();
    await page.clock.runFor(5_000);
    await expect(page.getByText("5-Hour Unlimited Pass Active")).toBeVisible();
  });
}
