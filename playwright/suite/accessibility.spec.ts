import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { ALL_NAV_ITEMS, canSeeNavItem } from "../../src/components/layout/navConfig";
import { authFile } from "./env";

/**
 * Accessibility (WCAG 2.1 A/AA, axe-core): every Director page (a superset
 * of what other staff see), every family page and the public pages. Fails on
 * problems a screen reader or low-vision user would hit: fields with no name,
 * unreadable contrast, keyboard traps. The logo wordmark is exempt (WCAG
 * 1.4.3 excludes logotypes). Full report: playwright/qa-a11y.script.mjs.
 */

const AXE = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const PARENT_PAGES = ["/parent", "/parent/our-day", "/parent/my-child", "/parent/observations", "/parent/diary", "/parent/messages", "/parent/absences", "/parent/records", "/parent/wall"];
const PUBLIC_PAGES = ["/", "/tour", "/faq", "/about", "/privacy", "/terms", "/demo", "/login", "/signup", "/forgot-password"];
const DIRECTOR_PAGES = [...new Set(ALL_NAV_ITEMS.filter((i) => canSeeNavItem(i, "director")).map((i) => i.href))].filter((p) => p !== "/signin");

async function expectAccessible(page: Page, path: string) {
  await page.goto(path, { waitUntil: "load", timeout: 45_000 });
  await page.addScriptTag({ content: AXE });
  const problems = await page.evaluate(async () => {
    // @ts-expect-error axe is added to the page above
    const r = await axe.run({ exclude: [["[data-wordmark]"]] }, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
      resultTypes: ["violations"],
    });
    return (r.violations as { id: string; impact: string; nodes: { html: string }[] }[])
      .filter((v) => v.impact === "critical" || v.impact === "serious")
      .map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 100)).join(" | ")}`);
  });
  expect(problems, `${path} accessibility`).toEqual([]);
}

test.describe("accessibility, public pages", () => {
  for (const p of PUBLIC_PAGES) test(`a11y ${p}`, async ({ page }) => expectAccessible(page, p));
});

test.describe("accessibility, Director", () => {
  test.use({ storageState: authFile("director") });
  for (const p of DIRECTOR_PAGES) test(`a11y director ${p}`, async ({ page }) => expectAccessible(page, p));
});

test.describe("accessibility, Parent", () => {
  test.use({ storageState: authFile("parent") });
  for (const p of PARENT_PAGES) test(`a11y parent ${p}`, async ({ page }) => expectAccessible(page, p));
});
