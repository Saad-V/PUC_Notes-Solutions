import { expect, test as base } from "@playwright/test";

export const test = base.extend<{ isolatedBrowser: void }>({
  isolatedBrowser: [async ({ baseURL: origin, context, page }, use) => {
    // Intercept even the first request of a PDF popup and block real ad, mail, and analytics traffic.
    await context.route("**/*", async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin === origin && url.pathname === "/api/contact" && request.method() !== "GET") {
        await route.abort();
      } else if (url.origin === origin && !url.pathname.startsWith("/_vercel/")) {
        await route.continue();
      } else if (request.resourceType() === "script") {
        await route.fulfill({ contentType: "text/javascript", body: "" });
      } else {
        await route.fulfill({ status: 204 });
      }
    });

    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await context.addInitScript(() => localStorage.setItem("announcement_dismissed_v1", "fixture"));
    await use();
    expect(errors, "uncaught exceptions and browser console errors").toEqual([]);
  }, { auto: true }],
});

export { expect };
