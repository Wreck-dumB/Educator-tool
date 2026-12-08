/**
 * QA for the staff navigation: grouped menu, Ctrl+K palette, page trail,
 * mobile top bar / drawer / bottom bar, role filtering. Reads the test
 * password from .env.local; never prints it.
 */
const { chromium } = require("@playwright/test");
const fs = require("fs");
const path = require("path");
const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000";
const outDir = path.join(__dirname, "..", "test-results", "qa-nav");
fs.mkdirSync(outDir, { recursive: true });
const env = Object.fromEntries(
  fs.readFileSync(path.join(__dirname, "..", ".env.local"), "utf8").split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);
let pass = 0, fail = 0;
const log = (o) => { o.ok ? pass++ : fail++; console.log("RESULT::" + JSON.stringify(o)); };

async function login(browser, role, mobile) {
  const ctx = await browser.newContext({ baseURL: BASE_URL, viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.locator("#email").fill(`krondor2024+${role}@gmail.com`);
  await page.locator("#password").fill(env.TEST_LOGIN_PASSWORD);
  await page.getByRole("button", { name: /log in/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 });
  await page.waitForLoadState("load");
  return { ctx, page };
}
const menuLinks = (page) => page.locator('aside:visible nav[aria-label="Main menu"] a').evaluateAll((as) => as.map((a) => a.getAttribute("href")));

(async () => {
  const browser = await chromium.launch();
  try {
    // Desktop director
    const d = await login(browser, "director", false);
    await d.page.goto("/dashboard", { waitUntil: "load" });
    await d.page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("sparkplay:nav-groups")).forEach((k) => localStorage.removeItem(k)));
    await d.page.reload({ waitUntil: "load" });
    await d.page.waitForTimeout(800);
    await d.page.screenshot({ path: path.join(outDir, "01-desktop-dashboard.png") });
    let links = await menuLinks(d.page);
    log({ case: "menu starts compact (Today + Front Desk open)", count: links.length, ok: links.includes("/signin") && links.includes("/digest") && !links.includes("/auslan") });

    await d.page.getByRole("button", { name: /Safety & Incidents/ }).click();
    links = await menuLinks(d.page);
    log({ case: "group expands on click", ok: links.includes("/drills") });

    await d.page.locator('aside:visible input[type="search"]').fill("wwcc");
    links = await menuLinks(d.page);
    log({ case: "menu search uses keywords", links, ok: links.includes("/compliance") });
    await d.page.locator('aside:visible input[type="search"]').fill("");

    await d.page.locator("main").click({ position: { x: 5, y: 5 } }).catch(() => {});
    await d.page.keyboard.press("Control+k");
    await d.page.getByRole("dialog", { name: "Go to a tool" }).waitFor({ timeout: 5000 });
    await d.page.keyboard.type("fire drill");
    await d.page.waitForTimeout(300);
    await d.page.screenshot({ path: path.join(outDir, "02-palette.png") });
    const first = await d.page.locator('#command-results [role="option"]').first().innerText();
    log({ case: "Ctrl+K palette finds drills by keyword", first, ok: /Emergency Drills/.test(first) });
    await d.page.keyboard.press("Enter");
    await d.page.waitForURL(/\/drills/, { timeout: 20000 });
    await d.page.waitForLoadState("load");
    const trail = await d.page.locator('nav[aria-label="Breadcrumb"]').innerText();
    log({ case: "page trail shows group and tool", trail, ok: /Safety & Incidents/.test(trail) && /Emergency Drills/.test(trail) });
    const current = await d.page.locator('aside:visible [aria-current="page"]').first().innerText();
    log({ case: "current page highlighted in menu", current, ok: /Emergency Drills/.test(current) });

    await d.page.keyboard.press("Control+k");
    await d.page.waitForTimeout(300);
    const recent = await d.page.locator("#command-results").innerText();
    log({ case: "palette lists recently opened", ok: /Emergency Drills/.test(recent) });
    await d.page.keyboard.press("Escape");

    // Deep page trail links back
    await d.page.goto("/children", { waitUntil: "load" });
    const childHref = await d.page.locator('main a[href^="/children/"]').first().getAttribute("href").catch(() => null);
    if (childHref) {
      await d.page.goto(childHref, { waitUntil: "load" });
      const back = d.page.locator('nav[aria-label="Breadcrumb"] a', { hasText: "Children" });
      log({ case: "detail page trail links back to list", ok: (await back.count()) === 1 });
    }
    // Sidebar stays put while the page scrolls
    await d.page.goto("/policies", { waitUntil: "load" });
    log({ case: "browser tab title names the page", title: await d.page.title(), ok: /^Policies · DR\. SparkPlay/.test(await d.page.title()) });
    await d.page.mouse.wheel(0, 3000);
    await d.page.waitForTimeout(300);
    const top = await d.page.locator("aside:visible").first().evaluate((el) => el.getBoundingClientRect().top);
    log({ case: "desktop sidebar is sticky", top, ok: Math.abs(top) < 2 });
    await d.ctx.close();

    // Mobile staff
    const m = await login(browser, "staff", true);
    await m.page.goto("/dashboard", { waitUntil: "load" });
    await m.page.waitForTimeout(800);
    await m.page.screenshot({ path: path.join(outDir, "03-mobile-dashboard.png") });
    const bottom = await m.page.locator('nav[aria-label="Quick menu"]').innerText();
    log({ case: "mobile bottom quick bar", ok: /Home/.test(bottom) && /Roll call/.test(bottom) && /Menu/.test(bottom) });
    await m.page.locator('nav[aria-label="Quick menu"] button', { hasText: "Menu" }).click();
    await m.page.waitForTimeout(400);
    await m.page.screenshot({ path: path.join(outDir, "04-mobile-drawer.png") });
    const closeVisible = await m.page.getByRole("button", { name: "Close menu" }).isVisible();
    log({ case: "mobile drawer leaves the close button reachable", ok: closeVisible });
    const logout = m.page.locator("aside:visible").getByRole("button", { name: "Log out" });
    const box = await logout.boundingBox();
    const bar = await m.page.locator('nav[aria-label="Quick menu"]').boundingBox();
    log({ case: "Log out in the drawer isn't hidden under the bottom bar", ok: !!box && !!bar && box.y + box.height <= bar.y + 1 });
    const staffLinks = await m.page.locator('aside:visible nav[aria-label="Main menu"] a').evaluateAll((as) => as.map((a) => a.getAttribute("href")));
    await m.page.keyboard.press("Escape");
    await m.page.waitForTimeout(300);
    log({ case: "Escape closes the drawer", ok: !(await m.page.getByRole("button", { name: "Close menu" }).isVisible()) });
    await m.page.getByRole("button", { name: "Find a tool" }).click();
    await m.page.keyboard.type("audit");
    const staffPalette = await m.page.locator("#command-results").innerText();
    log({ case: "staff never offered Director-only audit log", ok: !/Audit Log/.test(staffPalette) && !staffLinks.includes("/audit") });
    await m.ctx.close();

    // 2IC: billing and audit hidden, staff tools shown
    const t = await login(browser, "2ic", false);
    await t.page.goto("/dashboard", { waitUntil: "load" });
    await t.page.locator('aside:visible input[type="search"]').fill("a");
    const twoLinks = await menuLinks(t.page);
    log({ case: "2IC sees manager tools but not Director-only ones", ok: twoLinks.includes("/compliance") && !twoLinks.includes("/billing") && !twoLinks.includes("/audit") });
    await t.ctx.close();
  } finally {
    await browser.close();
    console.log(`SUMMARY: ${pass} passed, ${fail} failed`);
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
