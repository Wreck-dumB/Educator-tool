/**
 * Form QA: opens every staff (or family) page, fills each form with clearly
 * marked test data ("QA-AUTO") and submits it, then records what happened:
 * a "Not saved." banner, an error message, a crash, a server error, or a
 * clean save. It skips anything that costs money or reaches real people
 * (AI generation, emails/invites/notices, billing, exports) and anything
 * destructive (delete, revoke, sign out, close...).
 *
 * Test data is removed afterwards by playwright/qa-forms-cleanup.mjs.
 *
 * Usage: node playwright/qa-forms.script.js <director|staff|parent> [onlyPath]
 * Env: PLAYWRIGHT_BASE_URL (default http://localhost:3000), QA_DEVICE (e.g. "iPad (gen 7)")
 * Prints one RESULT::{json} line per form.
 */
const { chromium, devices } = require("@playwright/test");
const fs = require("fs");
const path = require("path");

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000";
const role = process.argv[2] || "director";
const only = process.argv[3];
const env = Object.fromEntries(
  fs.readFileSync(path.join(__dirname, "..", ".env.local"), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);
const log = (o) => console.log("RESULT::" + JSON.stringify(o));

const navSrc = fs.readFileSync(path.join(__dirname, "..", "src", "components", "layout", "navConfig.ts"), "utf8");
const STAFF_PAGES = [...new Set([...navSrc.matchAll(/href: "(\/[^"]*)"/g)].map((m) => m[1]))]
  .filter((p) => !["/signin", "/billing", "/import", "/white-noise", "/search"].includes(p));
const PARENT_PAGES = ["/parent", "/parent/messages", "/parent/our-day", "/parent/requests", "/parent/my-child", "/parent/messages", "/parent/diary", "/parent/absences", "/parent/casual-days", "/parent/permission-slips", "/parent/enrolment", "/parent/file", "/parent/wall", "/parent/behaviour-support", "/parent/records"];

// Buttons we never press: costly, outward-facing or destructive.
const SKIP_BUTTON = /delete|remove|revoke|archive|log ?out|undo|reject|close|withdraw|reset|turn off|disable|cancel|sign(ed)? ?out|clear|generat|\bai\b|suggest|draft|write (it|for)|invite|e-?mail|notify|broadcast|export|download|print|import|upload|pay\b|checkout|subscri|billing|portal|buy|top.?up|translate|share|publish|purge|deactivat|end (enrol|shift)|discard|unlink|leave centre|refund|regenerate|rewrite|create with|expand|personalis|review with|search|filter|go\b|view|show|next|prev|back|today|refresh|dismiss|strateg|questions|ideas|play idea|wording|surprise/i;

function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Sydney" }).format(new Date());
}

async function fillForm(form) {
  return form.evaluate((f, today) => {
    const filled = [];
    const setVal = (el, v) => {
      const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : el.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, "value").set.call(el, v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    };
    const radiosDone = new Set();
    for (const el of f.querySelectorAll("input, textarea, select")) {
      if (el.disabled || el.readOnly) continue;
      const t = (el.getAttribute("type") || el.tagName).toLowerCase();
      const n = (el.name || el.id || "").toLowerCase();
      if (["hidden", "submit", "button", "image", "reset"].includes(t)) continue;
      if (t === "file") { if (el.required) return { skip: "needs a file" }; continue; }
      if (t === "password") return { skip: "password form" };
      if (t === "checkbox") { if (el.required && !el.checked) { el.click(); filled.push(n); } continue; }
      if (t === "radio") { if (radiosDone.has(el.name)) continue; radiosDone.add(el.name); const g = f.querySelectorAll(`input[type=radio][name="${CSS.escape(el.name)}"]`); if (![...g].some((r) => r.checked)) { g[0].click(); filled.push(n); } continue; }
      if (el.tagName === "SELECT") { if (!el.value) { const o = [...el.options].find((o) => o.value && !o.disabled); if (o) { setVal(el, o.value); filled.push(n); } } continue; }
      if (el.value) continue;
      // Never mark anything as ended, left, revoked or expired on fixtures.
      if (/end(ed)?_?(at|on|date)?$|ended|left|depart|revok|expir|removed|cease/.test(n) && !el.required) continue;
      let v;
      if (t === "date") v = today;
      else if (t === "time") v = "10:30";
      else if (t === "datetime-local") v = today + "T10:30";
      else if (t === "month") v = today.slice(0, 7);
      else if (t === "number" || t === "range") v = el.min && Number(el.min) > 0 ? el.min : "1";
      else if (t === "email" || /email/.test(n)) v = "qa-auto@example.com";
      else if (t === "tel" || /phone|mobile/.test(n)) v = "0400000000";
      else if (t === "url" || /url|link|website/.test(n)) v = "https://example.com";
      else if (/postcode/.test(n)) v = "2000";
      else if (t === "color") continue;
      else if (el.tagName === "TEXTAREA") v = "QA-AUTO test note";
      else v = "QA-AUTO " + (n.replace(/[^a-z]/g, " ").trim().slice(0, 20) || "text");
      if (el.maxLength > 0 && v.length > el.maxLength) v = v.slice(0, el.maxLength);
      if (el.pattern) { try { if (!new RegExp("^(?:" + el.pattern + ")$").test(v)) { if (el.required) return { skip: "pattern " + el.pattern }; continue; } } catch {} }
      setVal(el, v);
      filled.push(n);
    }
    return { filled };
  }, today());
}

async function expand(page) {
  await page.evaluate(() => {
    document.querySelectorAll("main details").forEach((d) => { d.open = true; });
    for (const b of document.querySelectorAll("main button")) {
      if (b.closest("form")) continue;
      if (/^\s*(\+|➕)?\s*(new|add|log|record|create)\b/i.test(b.innerText || "") && !/ai|generat/i.test(b.innerText)) b.click();
    }
  });
  await page.waitForTimeout(400);
}

async function formInfo(page) {
  await expand(page);
  return page.$$eval("main form", (forms) =>
    forms.map((f, i) => {
      const btn = f.querySelector('button[type=submit], button:not([type]), input[type=submit]');
      const label = btn ? (btn.innerText || btn.value || btn.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 60) : "";
      const fields = f.querySelectorAll("input:not([type=hidden]), textarea, select").length;
      return { i, label, fields, method: (f.getAttribute("method") || "").toLowerCase() };
    }),
  );
}

(async () => {
  const browser = await chromium.launch();
  // QA_DEVICE="iPad (gen 7)" or "iPhone 13" runs the same forms at that screen size, with touch.
  const ctx = await browser.newContext(process.env.QA_DEVICE ? { ...devices[process.env.QA_DEVICE], defaultBrowserType: undefined } : {});
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  const consoleErrors = [];
  page.on("console", (m) => { if (m.type() === "error" && !/favicon|insights|DevTools/.test(m.text())) consoleErrors.push(m.text().slice(0, 200)); });
  page.on("dialog", (d) => d.accept().catch(() => {}));

  await page.goto(`${BASE_URL}/login`);
  await page.fill('input[name="email"]', `krondor2024+${role}@gmail.com`);
  await page.fill('input[name="password"]', env.TEST_LOGIN_PASSWORD);
  await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 45000 }), page.click('button[type="submit"]')]);

  if (role === "staff" || role === "2ic") {
    // Staff only see children's data while signed in for a shift (kiosk).
    await page.goto(`${BASE_URL}/signin`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /^Staff/ }).first().click();
    // The tile is a toggle: only tap it when it offers to sign in.
    const tile = page.getByRole("button").filter({ hasText: role === "staff" ? "Test Staff" : "Test 2IC" }).first();
    const tileText = (await tile.innerText().catch(() => "")) || "";
    if (/sign in/i.test(tileText)) await tile.click().catch(() => {});
    await page.waitForTimeout(3000);
  }

  const pages = only ? [only] : role === "parent" ? PARENT_PAGES.slice() : STAFF_PAGES.slice();
  const seenPattern = new Set(pages);
  for (let pi = 0; pi < pages.length; pi++) {
    const p = pages[pi];
    let infos;
    try {
      await page.goto(BASE_URL + p, { waitUntil: "networkidle", timeout: 45000 });
      infos = await formInfo(page);
      if (!only) {
        const hrefs = await page.$$eval("main a[href]", (as) => as.map((a) => a.getAttribute("href")));
        for (const h of hrefs) {
          if (!h || !h.startsWith("/") || /print|export|download|\.pdf|\/worksheet\/|\/signin/.test(h)) continue;
          const isAdd = /[?&](add|new)=1\b/.test(h) || /\/new$/.test(h);
          const isDetail = /\/[0-9a-f]{8}-[0-9a-f-]{27}(\/[a-z-]+)?$/.test(h.split("?")[0]);
          if (!isAdd && !isDetail) continue;
          const pattern = h.split("?")[0].replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ":id") + (isAdd ? "?add" : "");
          if (seenPattern.has(pattern)) continue;
          seenPattern.add(pattern);
          pages.push(h);
        }
      }
    } catch (e) { log({ page: p, form: -1, outcome: "page-load-error", detail: e.message.slice(0, 150) }); continue; }
    const tried = new Set();
    for (const info of infos.slice(0, 12)) {
      if (info.method === "get" || !info.label || info.fields === 0 && !/sign in|absent|save|add|record|log|mark|confirm|acknowledge|done|witness/i.test(info.label)) continue;
      if (SKIP_BUTTON.test(info.label)) continue;
      const key = info.label + "|" + info.fields;
      if (tried.has(key)) continue; // same form repeated per row: test once
      tried.add(key);
      consoleErrors.length = 0;
      try {
        await page.goto(BASE_URL + p, { waitUntil: "networkidle", timeout: 45000 });
        await expand(page);
        const sameLabelBefore = infos.filter((x) => x.i < info.i && x.label === info.label).length;
        const form = page.locator("main form").filter({ has: page.locator('button, input[type=submit]').filter({ hasText: info.label }) }).nth(sameLabelBefore);
        if ((await form.count()) === 0) { log({ page: p, form: info.i, label: info.label, outcome: "form-not-found-after-reload" }); continue; }
        const fill = await fillForm(form);
        if (fill.skip) { log({ page: p, form: info.i, label: info.label, outcome: "skipped", detail: fill.skip }); continue; }
        const btn = form.locator('button[type=submit], button:not([type]), input[type=submit]').first();
        const invalid = await form.evaluate((f) => { const bad = [...f.querySelectorAll("input,textarea,select")].filter((e) => !e.checkValidity()); return bad.map((e) => `${e.name || e.id}: ${e.validationMessage}`).slice(0, 3); });
        if (invalid.length) { log({ page: p, form: info.i, label: info.label, outcome: "invalid-after-fill", detail: invalid.join("; ") }); continue; }
        const respP = page.waitForResponse((r) => r.request().method() === "POST" && r.url().startsWith(BASE_URL), { timeout: 30000 }).catch(() => null);
        await btn.click();
        const resp = await respP;
        await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
        await page.waitForTimeout(800);
        const url = new URL(page.url());
        const body = (await page.locator("body").innerText().catch(() => "")) || "";
        const alerts = (await page.getByRole("alert").allInnerTexts().catch(() => [])).map((t) => t.trim()).filter(Boolean);
        const crash = /Something went wrong|Application error|Unhandled Runtime Error|This page couldn.t load/i.test(body);
        let outcome = "ok";
        if (!resp) outcome = "no-request";
        else if (resp.status() >= 500) outcome = "server-error";
        if (url.searchParams.get("failed")) outcome = "not-saved";
        else if (url.searchParams.get("error")) outcome = "error-param";
        else if (alerts.some((a) => /error|not saved|couldn|failed|invalid|must|required|please/i.test(a))) outcome = outcome === "ok" ? "alert" : outcome;
        if (crash) outcome = "crash";
        log({ page: p, form: info.i, label: info.label, outcome, status: resp && resp.status(), url: url.pathname + url.search.slice(0, 160), alerts: alerts.slice(0, 2).map((a) => a.slice(0, 200)), console: consoleErrors.slice(0, 2) });
      } catch (e) {
        log({ page: p, form: info.i, label: info.label, outcome: "exception", detail: e.message.slice(0, 200) });
      }
    }
  }
  await browser.close();
})();
