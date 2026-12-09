import { test, expect } from "@playwright/test";
import { authFile } from "./env";

// A parent who types a staff address is sent back to the family app.
test.describe("parent can't open staff pages", () => {
  test.use({ storageState: authFile("parent") });
  for (const p of ["/dashboard", "/children", "/invoices", "/incident-reports", "/staff", "/messages"]) {
    test(`parent ${p} -> family app`, async ({ page }) => {
      await page.goto(p);
      await expect(page).toHaveURL(/\/parent(\/|$|\?)/);
    });
  }
});

// Director-only tools: Staff are sent away from them.
test.describe("staff can't open Director-only tools", () => {
  test.use({ storageState: authFile("staff") });
  for (const p of ["/audit"]) {
    test(`staff ${p} -> sent away`, async ({ page }) => {
      await page.goto(p);
      await expect(page).not.toHaveURL(new RegExp(`${p}(\\?|$)`));
    });
  }
  test("staff see billing read-only", async ({ page }) => {
    await page.goto("/billing");
    await expect(page.getByText(/Only your centre.s Director can choose a plan/)).toBeVisible();
  });
});
