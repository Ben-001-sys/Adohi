import { defineConfig, devices } from "@playwright/test";
import { resolveChromiumExecutable } from "./e2e/helpers/chromium";

// Full Chromium is enough; chrome-headless-shell is optional and may be geo-blocked.
process.env.PLAYWRIGHT_CHROMIUM_USE_HEADLESS_SHELL = "0";

const port = process.env.ADOHI_PORT ?? "3010";
const baseURL = process.env.ADOHI_BASE_URL ?? `http://127.0.0.1:${port}`;
const chromiumPath = resolveChromiumExecutable();
if (!process.env.NEXT_PUBLIC_ADOHI_DATA_MODE) {
  process.env.NEXT_PUBLIC_ADOHI_DATA_MODE = "fixtures";
}

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  outputDir: "test-results",
  snapshotDir: "./e2e/screenshots/baselines",
  snapshotPathTemplate: "{snapshotDir}/{arg}{ext}",
  expect: {
    toHaveScreenshot: {
      // Fonts and subpixel AA differ across machines; catch layout shifts, not noise.
      maxDiffPixelRatio: 0.03,
      animations: "disabled",
    },
  },
  use: {
    baseURL,
    browserName: "chromium",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "off",
    colorScheme: "light",
    locale: "en-US",
    timezoneId: "Africa/Accra",
    reducedMotion: "reduce",
    serviceWorkers: "block",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 800 },
        launchOptions: {
          ...(chromiumPath ? { executablePath: chromiumPath } : {}),
          args: ["--no-sandbox", "--disable-dev-shm-usage"],
        },
      },
    },
  ],
  webServer: {
    command: `npm run dev -- --port ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      ...process.env,
      NEXT_PUBLIC_ADOHI_DATA_MODE: process.env.NEXT_PUBLIC_ADOHI_DATA_MODE ?? "fixtures",
    },
  },
});
