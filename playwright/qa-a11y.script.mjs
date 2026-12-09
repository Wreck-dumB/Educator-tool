/**
 * Accessibility scan: runs axe-core (WCAG 2.1 A/AA rules) on every menu page
 * for a role, plus public pages, and prints a summary grouped by rule.
 * Read-only. Uses the busy load-test centre (more data on screen) for staff
 * roles and the TEST parent for the family pages.
 *
 * Usage: node playwright/qa-a11y.script.mjs <director|staff|parent|public> [out.json]
 * Env: PLAYWRIGHT_BASE_URL (default https://sparkplay-lyart.vercel.app)
 */
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const BASE = process.env.PLAYWRIGHT_BASE_URL || "https://sparkplay-lyart.vercel.app";
const [role = "director", outFile] = process.argv.slice(2);
const env = Object.fromEntries(
  fs.readFileSync(path.join(here, "..", ".env.local"), "utf8").split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);

const navSrc = fs.readFileSync(path.join(here, "..", "src/components/layout/navConfig.ts"), "utf8");
const items = [...navSrc.matchAll(/\{ href: "([^"]+)"[^}]*\}/g)].map((m) => ({ href: m[1], manager: /manager: true/.test(m[0]), director: /director: true/.test(m[0]) }));
const PARENT = ["/parent", "/parent/our-day", "/parent/my-child", "/parent/observations", "/parent/diary", "/parent/messages", "/parent/absences", "/parent/records", "/parent/wall"];
const PUBLIC = ["/", "/tour", "/faq", "/about", "/privacy", "/terms", "/demo", "/login", "/signup", "/forgot-password"];
const pages = role === "parent" ? PARENT : role === "public" ? PUBLIC
  : [...new Set(items.filter((i) => role === "director" || (!i.director && !i.manager)).map((i) => i.href))].filter((p) => p !== "/signin");

const browser = await chromium.launch();
const page = await (await browser.newContext()).newPage();
if (role !== "public") {
  const email = role === "parent" ? `${env.TEST_LOGIN_EMAIL_BASE}+parent@gmail.com` : `busy-${role === "staff" ? "staff1" : role}@drsparkplay-loadtest.internal`;
  await page.goto(BASE + "/login");
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', env.TEST_LOGIN_PASSWORD);
  await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 60000 }), page.click('button[type="submit"]')]);
}

const all = [];
for (const p of pages) {
  try {
    await page.goto(BASE + p, { waitUntil: "load", timeout: 90000 });
    await page.addScriptTag({ content: AXE });
    const res = await page.evaluate(async () =>
      (await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] }, resultTypes: ["violations"] })).violations
        .map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 6).map((n) => ({ target: n.target.join(" "), html: n.html.slice(0, 160), summary: (n.failureSummary || "").slice(0, 200) })), count: v.nodes.length })));
    for (const v of res) all.push({ page: p, ...v });
  } catch (e) {
    all.push({ page: p, id: "SCAN-ERROR", impact: "n/a", help: String(e.message).slice(0, 160), nodes: [], count: 1 });
  }
}
await browser.close();
if (outFile) fs.writeFileSync(outFile, JSON.stringify(all, null, 1));
const byRule = new Map();
for (const v of all) {
  const r = byRule.get(v.id) ?? { impact: v.impact, help: v.help, pages: [], nodes: 0 };
  r.pages.push(v.page); r.nodes += v.count; byRule.set(v.id, r);
}
console.log(`${role}: ${pages.length} pages, ${byRule.size} rules broken`);
for (const [id, r] of [...byRule].sort((a, b) => b[1].nodes - a[1].nodes))
  console.log(`  [${r.impact}] ${id} (${r.nodes} elements on ${r.pages.length} pages): ${r.help}\n      ${r.pages.slice(0, 8).join(" ")}${r.pages.length > 8 ? " …" : ""}`);
