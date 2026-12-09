import { test, expect, devices, type Page } from "@playwright/test";
import { ALL_NAV_ITEMS, canSeeNavItem, type NavRole } from "../../src/components/layout/navConfig";
import { authFile, type Role } from "./env";

/**
 * Phones and tablets (educators use tablets on the floor, parents use
 * phones). Every page at phone size, the daily-care pages at tablet size:
 *  - the page never scrolls sideways;
 *  - nothing tappable is smaller than 24px (WCAG 2.5.8), apart from links
 *    inside sentences (allowed by WCAG) and slider tracks;
 *  - the "Add to Home Screen" card doesn't block taps around it.
 * Full scan with screenshots: playwright/qa-mobile-scan.script.mjs.
 */

// Screen size, touch and user agent only (the presets also pick a browser engine, which can't change per group).
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- dropped on purpose
const sizeOnly = ({ defaultBrowserType: _engine, ...rest }: (typeof devices)[string]) => rest;
const phone = sizeOnly(devices["iPhone 13"]);
const tablet = sizeOnly(devices["iPad (gen 7)"]);

const PARENT_PAGES = ["/parent", "/parent/our-day", "/parent/my-child", "/parent/messages", "/parent/absences", "/parent/casual-days", "/parent/permission-slips", "/parent/enrolment", "/parent/wall", "/parent/records"];
const DAILY = ["/dashboard", "/attendance", "/onsite", "/sleep", "/nappy", "/food", "/medication-log", "/incident-reports", "/observations", "/handover", "/visitor-log", "/messages"];

const staffPages = (role: NavRole) =>
  [...new Set(ALL_NAV_ITEMS.filter((i) => canSeeNavItem(i, role)).map((i) => i.href))].filter((p) => p !== "/signin");

async function checkTouchLayout(page: Page, path: string) {
  await page.goto(path, { waitUntil: "load", timeout: 45_000 });
  expect(new URL(page.url()).pathname, `${path}: sent to sign-in`).not.toMatch(/^\/(login|mfa)/);
  const r = await page.evaluate(() => {
    const vw = window.innerWidth;
    const seen = (el: Element) => {
      const b = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return b.width > 0 && b.height > 0 && b.right > 0 && b.left < vw && s.visibility !== "hidden" && s.display !== "none" && !el.closest("[inert]");
    };
    const tiny: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>("a, button, input:not([type=hidden]), select, textarea, summary")) {
      if (!seen(el)) continue;
      const t = (el as HTMLInputElement).type;
      if (t === "checkbox" || t === "radio" || t === "range") continue;
      if (el.tagName === "A" && getComputedStyle(el).display === "inline") continue; // link in a sentence
      const b = el.getBoundingClientRect();
      if (b.width < 24 || b.height < 24) {
        const label = (el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 30);
        tiny.push(`${el.tagName.toLowerCase()} "${label}" ${Math.round(b.width)}x${Math.round(b.height)}`);
      }
    }
    return { sideways: document.documentElement.scrollWidth - vw, tiny };
  });
  expect(r.sideways, `${path}: page scrolls sideways by ${r.sideways}px`).toBeLessThanOrEqual(1);
  expect(r.tiny, `${path}: tap targets under 24px`).toEqual([]);
}

for (const role of ["director", "2ic", "staff"] as const) {
  test.describe(`phone, ${role}`, () => {
    test.use({ ...phone, storageState: authFile(role) });
    for (const p of staffPages(role)) test(`phone ${role} ${p}`, async ({ page }) => checkTouchLayout(page, p));
  });
}

test.describe("phone, parent", () => {
  test.use({ ...phone, storageState: authFile("parent") });
  for (const p of PARENT_PAGES) test(`phone parent ${p}`, async ({ page }) => checkTouchLayout(page, p));
});

for (const role of ["director", "staff"] as Role[]) {
  test.describe(`tablet, ${role}`, () => {
    test.use({ ...tablet, storageState: authFile(role) });
    for (const p of DAILY) test(`tablet ${role} ${p}`, async ({ page }) => checkTouchLayout(page, p));
  });
}

test.describe("Add to Home Screen card", () => {
  test.use({ ...tablet, storageState: authFile("staff") });
  test("doesn't block taps beside it", async ({ page }) => {
    await page.goto("/dashboard");
    const card = page.getByText("Add to Home Screen", { exact: true }).first();
    // It appears a moment after the page loads (iPad user agent -> the iOS hint).
    await expect(card).toBeVisible({ timeout: 10_000 });
    const box = (await card.boundingBox())!;
    // A point level with the card but outside it, near the left edge.
    const hit = await page.evaluate(([y]) => {
      const el = document.elementFromPoint(8, y);
      return el?.closest(".fixed") ? "blocked by the card's strip" : "ok";
    }, [box.y + box.height / 2]);
    expect(hit).toBe("ok");
  });
});
