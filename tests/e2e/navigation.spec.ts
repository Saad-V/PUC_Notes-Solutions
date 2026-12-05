import inventory from "../../Inventory/content/resources.json";
import { expect, test } from "./fixtures";

const physics = "/2nd-puc-physics";
const science = "/2nd-puc-science-pcmb-notes-model-papers-question-papers-questionbank-solved-papers-download-pdf";

test("student navigates from home to a Physics chapter PDF", async ({ page, context }) => {
  await context.addInitScript(() => {
    if (!localStorage.getItem("pdf_unlock_until")) {
      localStorage.setItem("pdf_unlock_until", String(Date.now() + 60_000));
    }
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Your Ultimate Resource");
  const main = page.getByRole("main");
  await main.getByRole("link", { name: "2nd PU Notes" }).click();
  await expect(page).toHaveURL("/2ndpuckarnataka");
  await expect(main.getByRole("heading", { name: "Choose Your Stream" })).toBeVisible();
  await main.getByRole("link", { name: /^Science/ }).click();
  await expect(page).toHaveURL(science);
  await main.getByRole("link", { name: /^Physics/ }).click();
  await expect(page).toHaveURL(physics);
  await main.getByRole("link", { name: /Chapter-wise Notes/ }).click();
  await expect(page).toHaveURL(physics + "/chapter-notes");
  await expect(main.getByText("5-Hour Unlimited Pass Active")).toBeVisible();
  const expectedPdf = inventory["2nd-pu-notes-physics"].find(({ resourceType }) => resourceType === "chapter_notes")!;
  const pdf = main.getByRole("link", { name: new RegExp(expectedPdf.linkText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) });
  await expect(pdf).toHaveAttribute("href", expectedPdf.pdfUrl);
  await expect(pdf).toHaveAttribute("target", "_blank");
  await expect(pdf).toBeInViewport();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
    .toBeLessThanOrEqual(0);
  const documentRequest = context.waitForEvent("request", (request) => request.url() === expectedPdf.pdfUrl);
  await pdf.click();
  expect((await documentRequest).isNavigationRequest()).toBe(true);
  await expect(page).toHaveURL(physics + "/chapter-notes");
});

test("KCET question papers keep their direct PDF destinations", async ({ page }) => {
  const response = await page.goto("/kcet-question-papers");
  expect(response?.status()).toBe(200);
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1 })).toContainText("Question Papers");
  const destinations = await main.locator('a[target="_blank"]').evaluateAll((links) =>
    links.map((link) => link.getAttribute("href")),
  );
  expect(destinations).toEqual(inventory["kcet-question-papers"].map(({ pdfUrl }) => pdfUrl));
});
