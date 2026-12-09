/**
 * Busy-centre timing: signs in to a centre and opens every menu page (staff)
 * or family page (parent), recording how long the server took to answer, how
 * long until the page was usable, page size, and any error. Read-only.
 *
 * Usage: node playwright/qa-busy-timing.script.mjs <busy|test> <director|2ic|staff|parent> [runs]
 *   busy = the load-test centre (scripts/seed-busy-centre.mjs), test = the small TEST centre
 * Env: PLAYWRIGHT_BASE_URL (default https://sparkplay-lyart.vercel.app)
 * Prints one RESULT::{json} per page (median of [runs], default 2, after one warm-up).
 */
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.PLAYWRIGHT_BASE_URL || "https://sparkplay-lyart.vercel.app";
const [which = "busy", role = "director", runsArg = "2"] = process.argv.slice(2);
const runs = Number(runsArg);
const env = Object.fromEntries(
  fs.readFileSync(path.join(here, "..", ".env.local"), "utf8").split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);
const email = which === "busy"
  ? `busy-${role === "staff" ? "staff1" : role}@drsparkplay-loadtest.internal`
  : `${env.TEST_LOGIN_EMAIL_BASE}+${role}@gmail.com`;

const navSrc = fs.readFileSync(path.join(here, "..", "src/components/layout/navConfig.ts"), "utf8");
const items = [...navSrc.matchAll(/\{ href: "([^"]+)"[^}]*\}/g)].map((m) => ({ href: m[1], manager: /manager: true/.test(m[0]), director: /director: true/.test(m[0]) }));
const canSee = (i) => role === "director" || (!i.director && (role === "2ic" || !i.manager));
const PARENT = ["/parent", "/parent/our-day", "/parent/my-child", "/parent/observations", "/parent/diary", "/parent/messages", "/parent/absences", "/parent/records", "/parent/wall"];
const pages = role === "parent" ? PARENT : [...new Set(items.filter(canSee).map((i) => i.href))].filter((p) => p !== "/signin");

const browser = await chromium.launch();
const ctx = await browser.newContext();
const page = await ctx.newPage();
await page.goto(BASE + "/login");
await page.fill('input[name="email"]', email);
await page.fill('input[name="password"]', env.TEST_LOGIN_PASSWORD);
await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 60000 }), page.click('button[type="submit"]')]);

const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
for (const p of pages) {
  const samples = [];
  let status = 0, errs = [], bytes = 0, finalPath = "";
  for (let i = 0; i <= runs; i++) {
    errs = [];
    const onErr = (e) => errs.push(e.message.slice(0, 120));
    page.on("pageerror", onErr);
    try {
      const res = await page.goto(BASE + p, { waitUntil: "load", timeout: 90000 });
      status = res?.status() ?? 0;
      finalPath = new URL(page.url()).pathname;
      const t = await page.evaluate(() => {
        const n = performance.getEntriesByType("navigation")[0];
        return { server: n.responseStart - n.requestStart, load: n.loadEventEnd - n.startTime, bytes: n.transferSize || n.encodedBodySize };
      });
      bytes = t.bytes;
      if (i > 0) samples.push(t); // first visit warms the server
    } catch (e) {
      errs.push(String(e.message).slice(0, 160));
    }
    page.off("pageerror", onErr);
  }
  const crash = await page.getByText(/This page hit a problem|Something went wrong/).first().isVisible().catch(() => false);
  console.log("RESULT::" + JSON.stringify({
    which, role, page: p, status, finalPath, crash,
    serverMs: samples.length ? Math.round(median(samples.map((s) => s.server))) : null,
    loadMs: samples.length ? Math.round(median(samples.map((s) => s.load))) : null,
    kb: Math.round(bytes / 1024), errors: errs,
  }));
}
await browser.close();
