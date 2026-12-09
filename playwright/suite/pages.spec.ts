import { test } from "@playwright/test";
import { ALL_NAV_ITEMS, canSeeNavItem, type NavRole } from "../../src/components/layout/navConfig";
import { authFile } from "./env";
import { expectPageWorks } from "./helpers";

/**
 * Every page in the staff menu, opened as Director, 2IC and Staff (each sees
 * only what their menu shows), plus every family page as the Parent. Catches
 * crashes, server errors and pages that bounce a person who should get in.
 *
 * The menu list comes straight from navConfig.ts, so new pages are covered
 * automatically.
 */

// Pages that are not normal pages: the kiosk takes over the screen.
const SKIP = new Set(["/signin"]);

const PARENT_PAGES = [
  "/parent",
  "/parent/our-day",
  "/parent/my-child",
  "/parent/observations",
  "/parent/diary",
  "/parent/messages",
  "/parent/requests",
  "/parent/absences",
  "/parent/casual-days",
  "/parent/permission-slips",
  "/parent/enrolment",
  "/parent/file",
  "/parent/wall",
  "/parent/behaviour-support",
  "/parent/records",
];

for (const role of ["director", "2ic", "staff"] as const) {
  const pages = [...new Set(ALL_NAV_ITEMS.filter((i) => canSeeNavItem(i, role as NavRole)).map((i) => i.href))].filter(
    (p) => !SKIP.has(p),
  );
  test.describe(`${role}: every menu page opens`, () => {
    test.use({ storageState: authFile(role) });
    for (const p of pages) {
      test(`${role} ${p}`, async ({ page }) => {
        await expectPageWorks(page, p);
      });
    }
  });
}

test.describe("parent: every family page opens", () => {
  test.use({ storageState: authFile("parent") });
  for (const p of PARENT_PAGES) {
    test(`parent ${p}`, async ({ page }) => {
      await expectPageWorks(page, p);
    });
  }
});
