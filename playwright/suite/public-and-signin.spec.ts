import { test, expect } from "@playwright/test";
import { emailFor } from "./env";
import { expectPageWorks } from "./helpers";

test.use({ storageState: { cookies: [], origins: [] } });

// Public pages must open without signing in (they were once login-gated by
// mistake and nobody noticed: see NEXT.md 2026-08-26).
const PUBLIC_PAGES = ["/", "/tour", "/faq", "/about", "/privacy", "/terms", "/demo", "/login", "/signup", "/forgot-password"];
for (const p of PUBLIC_PAGES) {
  test(`public ${p} opens signed out`, async ({ page }) => {
    await expectPageWorks(page, p, { signInPage: /^\/(login|signup|forgot-password)$/.test(p) });
  });
}

// Staff and family pages must send a signed-out visitor to sign in.
const PRIVATE_PAGES = ["/dashboard", "/children", "/attendance", "/messages", "/incident-reports", "/invoices", "/parent", "/parent/messages", "/security"];
for (const p of PRIVATE_PAGES) {
  test(`private ${p} needs sign-in`, async ({ page }) => {
    await page.goto(p);
    await expect(page).toHaveURL(/\/login/);
  });
}

test("wrong password is refused with a message", async ({ page }) => {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(emailFor("director"));
  await page.locator('input[name="password"]').fill("definitely-not-the-password-1");
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(/\/login.*error=/, { timeout: 30_000 });
  await expect(page).toHaveURL(/\/login/);
});
