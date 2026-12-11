import { test, expect } from "@playwright/test";
import { PRINTABLE_LIBRARY, type SheetEntry } from "../../src/lib/printables/catalogue";
import { CLIPART_ITEMS } from "../../src/lib/clipart";
import { authFile } from "./env";

/**
 * Craft templates in the ready-to-print library (src/lib/printables/crafts.ts):
 * every one opens, draws, prints on ONE A4 page, and every picture it uses
 * exists and loads. Also: names print on crowns, and the picture outlines
 * need a login.
 *
 * A4 with the app's 1.5 cm print margins leaves 18 × 26.7 cm = 680 × 1009 px.
 */
const CRAFTS = PRINTABLE_LIBRARY.filter((e): e is SheetEntry => e.source === "sheet" && e.spec.kind === "craft");
const PAGE_W = 680, PAGE_H = 1009;

function picturesOf(e: SheetEntry): string[] {
  if (e.spec.kind !== "craft") return [];
  const c = e.spec.craft as { pictures?: string[]; faces?: (string | number)[]; front?: string };
  return [...(c.pictures ?? []), ...(c.faces ?? []).filter((f): f is string => typeof f === "string" && f !== ""), ...(c.front ? [c.front] : [])];
}

test("craft templates: every picture they use is in the picture library", () => {
  expect(CRAFTS.length).toBeGreaterThan(90);
  const have = new Set(CLIPART_ITEMS.map((i) => i.id));
  const missing = CRAFTS.flatMap((e) => picturesOf(e).filter((id) => !have.has(id)).map((id) => `${e.id}: ${id}`));
  expect(missing).toEqual([]);
});

test("craft templates: picture outlines need a login", async ({ request }) => {
  const res = await request.get("/api/clipart/outline/koala", { maxRedirects: 0 });
  expect(res.status(), "logged-out request should be sent to login").not.toBe(200);
});

test.describe("craft templates print on one page", () => {
  test.use({ storageState: authFile("director"), viewport: { width: PAGE_W, height: 800 } });

  for (const e of CRAFTS) {
    test(e.id, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (err) => errors.push(err.message));
      const res = await page.goto(`/worksheet/ready/${e.id}`, { waitUntil: "load", timeout: 45_000 });
      expect(res!.status()).toBeLessThan(400);
      await page.emulateMedia({ media: "print" });
      await expect(page.locator("svg[aria-label]").first()).toBeVisible();
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      expect(height, `${e.id} is ${height}px tall: more than one A4 page`).toBeLessThanOrEqual(PAGE_H);
      const hrefs = await page.$$eval("svg image", (els) => [...new Set(els.map((el) => el.getAttribute("href") ?? ""))]);
      expect(hrefs.length).toBe(new Set(picturesOf(e)).size);
      for (const h of hrefs) {
        const r = await page.request.get(h);
        expect(r.status(), `${h} did not load`).toBe(200);
        expect(r.headers()["content-type"]).toContain("image/png");
      }
      expect(errors).toEqual([]);
    });
  }

  test("picture chooser: swap a puppet, keep it in the link, reset", async ({ page }) => {
    await page.goto("/worksheet/ready/craft-stick-puppets-farm");
    const picker = page.getByTestId("picture-picker");
    await picker.getByRole("button", { name: /Puppet 2:/ }).click();
    await picker.getByLabel("Search pictures").fill("koala");
    await picker.getByRole("button", { name: "Koala", exact: true }).click();
    await expect(page.locator('svg image[href="/api/clipart/outline/koala"]')).toHaveCount(1);
    await expect(page.locator('svg image[href="/api/clipart/outline/pig"]')).toHaveCount(0);
    await expect(page).toHaveURL(/pic=cow%2Ckoala%2Csheep%2Cchicken|pic=cow,koala,sheep,chicken/);
    await page.reload();
    await expect(page.locator('svg image[href="/api/clipart/outline/koala"]')).toHaveCount(1);
    await expect(page.locator("svg text", { hasText: "Koala" })).toHaveCount(1);
    await picker.getByRole("button", { name: /Original pictures/ }).click();
    await expect(page.locator('svg image[href="/api/clipart/outline/pig"]')).toHaveCount(1);
    await expect(page).not.toHaveURL(/pic=/);
  });

  test("picture chooser: blank cube sides, bad picture names ignored, dice has none", async ({ page }) => {
    await page.goto("/worksheet/ready/craft-cube-blank?pic=koala,-,not-a-picture,-,-,bus");
    await expect(page.locator("svg image")).toHaveCount(2);
    await page.goto("/worksheet/ready/craft-card-birthday?pic=balloons");
    await expect(page.locator('svg image[href="/api/clipart/outline/balloons"]')).toHaveCount(1);
    await page.goto("/worksheet/ready/craft-cube-dice");
    await expect(page.getByTestId("picture-picker")).toHaveCount(0);
  });

  test("a name typed in prints on the crown band", async ({ page }) => {
    await page.goto("/worksheet/ready/craft-crown-name?name=Matilda&name=Kai");
    await expect(page.locator("svg text", { hasText: "Matilda" })).toHaveCount(1);
    await expect(page.locator("svg text", { hasText: "Kai" })).toHaveCount(1);
  });
});
