import { test as setup, expect } from "@playwright/test";
import fs from "fs";
import path from "path";
import { ROLES, authFile, emailFor, env } from "./env";

// Sign in once per test login and keep the session for the other tests.
for (const role of ROLES) {
  setup(`sign in as ${role}`, async ({ page }) => {
    fs.mkdirSync(path.dirname(authFile(role)), { recursive: true });
    await page.goto("/login");
    await page.locator('input[name="email"]').fill(emailFor(role));
    await page.locator('input[name="password"]').fill(env("TEST_LOGIN_PASSWORD"));
    await Promise.all([
      page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 45_000 }),
      page.locator('button[type="submit"]').click(),
    ]);
    // A second sign-in step (two-step login) would stop here; the test
    // logins don't use it.
    expect(page.url(), "still on a sign-in page").not.toMatch(/\/(login|mfa)/);
    await page.context().storageState({ path: authFile(role) });
  });
}
