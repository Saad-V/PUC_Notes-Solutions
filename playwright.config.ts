import { defineConfig, devices } from "@playwright/test";

const previewUrl = process.env.PUC_PREVIEW_URL;
const localPreview = process.env.PUC_PREVIEW_LOCAL === "1";
const port = Number(process.env.PUC_TEST_PORT ?? 4317);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("Invalid local test port");
const origin = previewUrl ? new URL(previewUrl).origin : "http://127.0.0.1:" + port;
if (previewUrl && (!origin.startsWith("https://") || !new URL(origin).hostname.endsWith(".workers.dev"))) {
  throw new Error("PUC_PREVIEW_URL must identify the isolated Cloudflare workers.dev preview");
}

const preview = Boolean(previewUrl || localPreview);
// Chromium serves the preview directly. Other hosts have no forwarding proxy.
const previewProxy = {
  server: "http://127.0.0.1:9",
  bypass: new URL(origin).hostname,
};

export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: previewUrl ? "test-results/preview-remote" : localPreview ? "test-results/preview" : "test-results/fixture",
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: { baseURL: origin, serviceWorkers: "block", trace: "retain-on-failure" },
  workers: preview ? 2 : undefined,
  projects: preview ? [
    { name: "cloudflare-preview", testMatch: ["seo.spec.mts", "preview.spec.ts", "category-routes.spec.ts"] },
    {
      name: "preview-chromium",
      testMatch: "static-browser.spec.ts",
      use: { ...devices["Desktop Chrome"], proxy: previewProxy },
    },
    {
      name: "preview-pwa",
      testMatch: "network.spec.ts",
      use: { ...devices["Desktop Chrome"], proxy: previewProxy, serviceWorkers: "allow" },
    },
  ] : [
    { name: "desktop", testIgnore: ["network.spec.ts", "preview.spec.ts"], use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", testMatch: "navigation.spec.ts", use: { ...devices["Pixel 7"] } },
    { name: "network", testMatch: "network.spec.ts", use: { ...devices["Desktop Chrome"], serviceWorkers: "allow" } },
  ],
  webServer: previewUrl ? undefined : {
    command: localPreview
      ? "npm run start -- --env preview --port " + port
      : "npm run start -- --port " + port + " --var PUC_TRACE_ROUTING:1",
    url: origin,
    reuseExistingServer: false,
  },
});
