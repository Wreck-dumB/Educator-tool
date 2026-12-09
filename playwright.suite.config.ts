import { defineConfig, devices } from "@playwright/test";

/**
 * Pre-deploy suite: `npm run test:suite` (local server on :3000) or
 * `npm run test:suite:live` (the live site). Also runs in GitHub Actions
 * after each production deploy and every morning (.github/workflows/suite.yml).
 * Read-only apart from one harmless rename-to-same-name; spends no AI
 * credits and sends no emails.
 */
export default defineConfig({
  testDir: "./playwright/suite",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 1,
  workers: process.env.CI ? 3 : 4,
  timeout: 90_000,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }], ["list"]] : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL:
      process.env.PLAYWRIGHT_BASE_URL ??
      (process.env.npm_lifecycle_event === "test:suite:live" ? "https://sparkplay-lyart.vercel.app" : "http://localhost:3000"),
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    ...devices["Desktop Chrome"],
  },
  projects: [
    { name: "login", testMatch: /login\.setup\.ts/ },
    { name: "suite", testMatch: /\.spec\.ts/, dependencies: ["login"] },
  ],
});
