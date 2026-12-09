/**
 * Save-failure QA: a save the database refuses must say so on screen
 * ("Not saved." banner from src/components/layout/ActionFailedBanner.tsx),
 * never look like it worked.
 *
 * Logs in as the TEST centre Director, points the room-rename form at a room
 * id that doesn't exist (the database changes 0 rows), submits, and checks the
 * banner appears and can be dismissed. Changes no real data.
 *
 * Usage: node playwright/qa-save-errors.script.js
 * Env: PLAYWRIGHT_BASE_URL (default http://localhost:3000)
 */
const { chromium } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000";
const env = Object.fromEntries(
  fs.readFileSync(path.join(__dirname, "..", ".env.local"), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);
let pass = 0, fail = 0;
const check = (name, ok, extra = "") => { ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"} ${name}${extra ? " :: " + extra : ""}`); };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(`${BASE_URL}/login`);
  await page.fill('input[name="email"]', "krondor2024+director@gmail.com");
  await page.fill('input[name="password"]', env.TEST_LOGIN_PASSWORD);
  await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 45000 }), page.click('button[type="submit"]')]);
  check("logged in", !page.url().includes("/login"), page.url());

  await page.goto(`${BASE_URL}/rooms`, { waitUntil: "networkidle" });
  check("no banner before saving", (await page.locator("text=Not saved.").count()) === 0);
  const form = page.locator('form:has(input[name="name"]):has(input[name="id"])').first();
  check("rename form present", (await form.count()) === 1);
  await form.locator('input[name="id"]').evaluate((el) => { el.value = "00000000-0000-4000-8000-000000000000"; });
  await form.locator('input[name="name"]').fill("QA ghost room");
  await Promise.all([
    page.waitForURL((u) => u.searchParams.has("failed"), { timeout: 30000 }).catch(() => {}),
    form.locator('button[type="submit"]').click(),
  ]);
  const banner = page.getByRole("alert").filter({ hasText: "Not saved." });
  await banner.waitFor({ timeout: 15000 }).catch(() => {});
  check("refused save shows banner", (await banner.count()) === 1, (await banner.innerText().catch(() => "")).slice(0, 140));
  check("stayed on /rooms", new URL(page.url()).pathname === "/rooms", page.url());
  await banner.getByRole("button", { name: "Dismiss" }).click().catch(() => {});
  await page.waitForTimeout(1500);
  check("dismiss clears banner + param", (await banner.count()) === 0 && !page.url().includes("failed="), page.url());

  // A normal save still works with no banner (rename a real room to its own name).
  await page.goto(`${BASE_URL}/rooms`, { waitUntil: "networkidle" });
  const f2 = page.locator('form:has(input[name="name"]):has(input[name="id"])').first();
  const name = await f2.locator('input[name="name"]').inputValue();
  await f2.locator('input[name="name"]').fill(name);
  const [resp] = await Promise.all([page.waitForResponse((r) => r.request().method() === "POST", { timeout: 30000 }).catch(() => null), f2.locator('button[type="submit"]').click()]);
  await page.waitForTimeout(2000);
  check("good save: no banner", resp !== null && (await page.locator("text=Not saved.").count()) === 0, page.url());

  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
