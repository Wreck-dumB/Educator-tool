/**
 * Role QA: logs in as the TEST centre's Staff, 2IC, Director and Parent
 * (created by scripts/create-test-logins.mjs) and checks what each can see
 * and do. Reads TEST_LOGIN_PASSWORD from .env.local; never prints it.
 *
 * Usage: node playwright/qa-roles.script.js <staff|2ic|director|parent> [outDir]
 * Prints one RESULT::{json} line per check.
 */
const { chromium } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000";
const role = process.argv[2];
const outDir = process.argv[3] || path.join(__dirname, "..", "test-results", "qa-roles");
fs.mkdirSync(outDir, { recursive: true });

const env = Object.fromEntries(
  fs.readFileSync(path.join(__dirname, "..", ".env.local"), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);
const PASSWORD = env.TEST_LOGIN_PASSWORD;
const EMAIL = `krondor2024+${role}@gmail.com`;

const log = (o) => console.log("RESULT::" + JSON.stringify(o));

const MANAGER_PAGES = ["/occupancy", "/waiting-list", "/forms", "/nqs", "/import", "/staff", "/compliance", "/invoices", "/ccs-estimator", "/settings/sparkplay-learning", "/billing", "/settings"];
const STAFF_PAGES = ["/dashboard", "/attendance", "/signin", "/children", "/observations", "/sleep", "/nappy", "/food", "/follow-ups", "/handover", "/messages", "/generate", "/worksheets/ready", "/library", "/day-plan", "/digest", "/medication-log", "/incident-reports"];
const PARENT_PAGES = ["/parent", "/parent/our-day", "/parent/requests", "/parent/my-child", "/parent/messages", "/parent/diary", "/parent/observations", "/parent/absences", "/parent/casual-days", "/parent/permission-slips", "/parent/enrolment", "/parent/file", "/parent/wall", "/parent/behaviour-support"];

async function visit(page, url, shot) {
  const errors = [];
  const onConsole = (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 160)); };
  page.on("console", onConsole);
  let status = null;
  try {
    const res = await page.goto(url, { waitUntil: "networkidle", timeout: 45000 });
    status = res ? res.status() : null;
  } catch (e) {
    errors.push("NAV: " + e.message.slice(0, 120));
  }
  const final = page.url().replace(BASE_URL, "");
  const h1 = (await page.locator("h1").first().textContent({ timeout: 2000 }).catch(() => "")) || "";
  const text = (await page.locator("body").innerText().catch(() => "")) || "";
  const crash = /Something went wrong|Application error|Unhandled Runtime Error|could not be found/i.test(text);
  const restricted = (text.match(/[^.\n]*(only (the )?(director|manager|2ic)|not allowed|don't have (access|permission)|sign in for your shift)[^.\n]*/i) || [""])[0].trim().slice(0, 160);
  if (shot) await page.screenshot({ path: path.join(outDir, `${role}-${shot}.png`), fullPage: false });
  page.off("console", onConsole);
  log({ url, status, final, h1: h1.trim().slice(0, 80), crash, restricted, errors: errors.filter((e) => !/favicon|Download the React DevTools/.test(e)).slice(0, 3) });
  return text;
}

async function api(page, method, url, body) {
  const r = await page.evaluate(async ({ method, url, body }) => {
    const res = await fetch(url, { method, headers: body ? { "content-type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined, redirect: "manual" });
    let t = "";
    try { t = (await res.text()).slice(0, 160); } catch {}
    return { status: res.status, type: res.type, body: t };
  }, { method, url, body });
  log({ api: `${method} ${url}`, ...r });
}

(async () => {
  if (!PASSWORD) { console.error("TEST_LOGIN_PASSWORD missing"); process.exit(1); }
  const browser = await chromium.launch();
  const mobile = role === "parent";
  const context = await browser.newContext({ baseURL: BASE_URL, viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 860 }, isMobile: mobile, hasTouch: mobile });
  const page = await context.newPage();

  await page.goto("/login");
  await page.locator("#email").fill(EMAIL);
  await page.locator("#password").fill(PASSWORD);
  await page.getByRole("button", { name: /log in/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 }).catch(() => {});
  log({ login: role, landed: page.url().replace(BASE_URL, "") });
  if (page.url().includes("/login")) {
    await page.screenshot({ path: path.join(outDir, `${role}-login-failed.png`) });
    process.exit(2);
  }

  if (role !== "parent") {
    await visit(page, "/dashboard", "dashboard");
    const menu = await page.locator("nav a, aside a").allInnerTexts().catch(() => []);
    log({ menuHasManagerItems: ["Occupancy", "Waiting List", "Staff", "Compliance Tracker", "Invoices", "Billing", "Service Settings"].filter((l) => menu.some((m) => m.trim() === l)) });
    for (const u of STAFF_PAGES) await visit(page, u, u === "/children" ? "children" : null);
    for (const u of MANAGER_PAGES) await visit(page, u, u.replace(/\//g, "_").slice(1));
    await api(page, "POST", "/api/billing/portal");
    await api(page, "POST", "/api/billing/checkout", { kind: "plan", plan: "starter" });
    await api(page, "GET", "/api/data-export");
    // Home-learning draft before signing in for a shift (staff/2IC need a shift).
    const kidId = await page.evaluate(async () => {
      const html = await (await fetch("/children")).text();
      return (html.match(/\/children\/([0-9a-f-]{36})/) || [])[1] || null;
    });
    if (kidId) await api(page, "POST", "/api/home-learning/draft", { childId: kidId });
    else log({ note: "children list locked (off shift)" });

    if (role === "staff") {
      // Sign in for a shift on the kiosk, then the lock should lift.
      await page.goto("/signin", { waitUntil: "networkidle" });
      await page.getByRole("button", { name: /^Staff/ }).first().click();
      await page.getByText("Test Staff", { exact: false }).first().click();
      await page.waitForTimeout(3000);
      const onShiftKid = await page.evaluate(async () => {
        const html = await (await fetch("/children")).text();
        return (html.match(/\/children\/([0-9a-f-]{36})/) || [])[1] || null;
      });
      log({ onShiftChildrenVisible: !!onShiftKid });
      await visit(page, "/children", "children-onshift");
      if (onShiftKid) {
        await visit(page, `/children/${onShiftKid}`, "child-profile-onshift");
        await api(page, "POST", "/api/home-learning/draft", { childId: onShiftKid });
      }
    }
  } else {
    const home = await visit(page, "/parent", "home");
    log({ homeHasIdeaCard: /Dinosaur Block Kingdom/.test(home), homeHasSparkPlayAtHome: /SparkPlay at Home/i.test(home) });
    for (const u of PARENT_PAGES.slice(1)) await visit(page, u, u.split("/").pop());
    // SparkPlay at Home card: Save for later.
    await page.goto("/parent", { waitUntil: "networkidle" });
    const save = page.getByRole("button", { name: /save for later/i }).first();
    if (await save.count()) {
      await save.click();
      await page.waitForTimeout(2500);
      await page.reload({ waitUntil: "networkidle" });
      const t = await page.locator("body").innerText();
      log({ savedIdea: true, afterReload: (t.match(/[^\n]*(saved|Saved)[^\n]*/) || [""])[0].slice(0, 120) });
      await page.screenshot({ path: path.join(outDir, `parent-after-save.png`) });
    } else log({ savedIdea: false, note: "no Save for later button" });
    // Bottom tab bar on phones.
    const tabs = await page.locator("nav").last().innerText().catch(() => "");
    log({ bottomNav: tabs.replace(/\s+/g, " ").slice(0, 120) });
    // Parent must not reach educator screens or APIs.
    for (const u of ["/dashboard", "/children", "/attendance", "/billing", "/owner"]) await visit(page, u, null);
    await api(page, "POST", "/api/generate", { mode: "materials" });
    await api(page, "GET", "/api/data-export");
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
