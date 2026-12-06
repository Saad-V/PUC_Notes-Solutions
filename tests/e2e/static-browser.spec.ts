import { deepStrictEqual } from "node:assert";
import { getResourcesForCategory, getSubjectBySlug } from "../../src/lib/data";
import routes from "../baseline/routes.json";
import { expect, test } from "./fixtures";

const category = "/2nd-puc-physics/chapter-notes";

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
