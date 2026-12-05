import { defineConfig, devices } from "@playwright/test";

const origin = "http://127.0.0.1:4317";

export default defineConfig({
  testDir: "./tests/e2e",
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: {
    baseURL: origin,
    serviceWorkers: "block",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    {
      name: "mobile",
      testMatch: "navigation.spec.ts",
      use: { ...devices["Pixel 7"] },
    },
  ],
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 4317",
    url: origin,
    reuseExistingServer: false,
    env: { RESEND_API_KEY: "re_baseline_fixture_only" },
  },
});
