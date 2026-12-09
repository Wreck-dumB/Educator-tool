import { test, expect } from "@playwright/test";
import { authFile } from "./env";

/**
 * A save the database refuses must say so ("Not saved." banner), never look
 * like it worked. Points the room-rename form at a room that doesn't exist,
 * so nothing real changes. (Same check as playwright/qa-save-errors.script.js.)
 */
test.use({ storageState: authFile("director") });

test("refused save shows the Not saved banner, and it can be dismissed", async ({ page }) => {
  await page.goto("/rooms");
  const form = page.locator("form").filter({ has: page.locator('input[name="id"]') }).filter({ has: page.locator('input[name="name"]') }).first();
  await expect(form, "a room rename form").toBeVisible();
  await form.locator('input[name="id"]').evaluate((el: HTMLInputElement) => (el.value = "00000000-0000-0000-0000-000000000000"));
  await Promise.all([page.waitForURL((u) => u.searchParams.has("failed"), { timeout: 30_000 }), form.locator('button[type="submit"]').click()]);

  const banner = page.getByRole("alert").filter({ hasText: "Not saved." });
  await expect(banner).toBeVisible();
  await expect(page).toHaveURL(/\/rooms/);
  // The button only works once the page's scripts have loaded; retry until then.
  await expect(async () => {
    await banner.getByRole("button", { name: "Dismiss" }).click({ timeout: 2_000 });
    await expect(banner).toHaveCount(0, { timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  await expect(page).not.toHaveURL(/failed=/);
});
