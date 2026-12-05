import { spawnSync } from "node:child_process";

// The existing contact route requires a nonempty key during build.
// This fixture is deliberately unusable for delivery.
const result = spawnSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], {
  stdio: "inherit",
  env: {
    ...process.env,
    RESEND_API_KEY: "re_baseline_fixture_only",
    NEXT_PUBLIC_GAM_NETWORK_CODE: "999999999",
    NEXT_PUBLIC_ADSENSE_CLIENT_ID: "",
    NEXT_PUBLIC_ENABLE_TEST_ADS: "false",
    BUILD_DATE: "",
    NEXT_TELEMETRY_DISABLED: "1",
  },
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
