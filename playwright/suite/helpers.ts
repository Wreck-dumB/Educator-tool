import { expect, type Page } from "@playwright/test";

/** Words our error pages use (src/app/error.tsx, (app)/error.tsx, global-error). */
const CRASH_TEXT = /This page hit a problem|Something went wrong|Application error|Internal Server Error|Unhandled Runtime Error/i;

/**
 * Open a page and check it really loaded: no server error, no crash screen,
 * no uncaught browser error, not bounced to sign-in.
 */
export async function expectPageWorks(page: Page, path: string, opts: { signInPage?: boolean } = {}) {
  const pageErrors: string[] = [];
  const onError = (e: Error) => pageErrors.push(e.message);
  page.on("pageerror", onError);
  try {
    const res = await page.goto(path, { waitUntil: "domcontentloaded", timeout: 45_000 });
    await page.waitForLoadState("load").catch(() => {});
    expect(res, `${path}: no response`).not.toBeNull();
    expect(res!.status(), `${path}: server error`).toBeLessThan(500);
    if (!opts.signInPage) expect(new URL(page.url()).pathname, `${path}: sent to sign-in`).not.toMatch(/^\/(login|mfa)/);
    const crash = await page.getByText(CRASH_TEXT).first().isVisible().catch(() => false);
    expect(crash, `${path}: shows an error screen`).toBe(false);
    await expect(page.locator("h1").first(), `${path}: no page heading`).toBeVisible({ timeout: 15_000 });
    expect(pageErrors, `${path}: browser errors`).toEqual([]);
  } finally {
    page.off("pageerror", onError);
  }
}
