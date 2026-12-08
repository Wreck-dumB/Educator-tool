/**
 * Visits every reachable page as a role and reports load time, console
 * errors and axe accessibility violations (WCAG 2 A/AA). Read-only: only
 * follows GET links. Reads the test password from .env.local; never prints it.
 * Usage: node playwright/qa-sweep.script.js <role> [outFile]
 */
const { chromium } = require("@playwright/test");
const fs = require("fs");
const path = require("path");
const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000";
const role = process.argv[2] || "director";
const outFile = process.argv[3] || path.join(__dirname, "..", "test-results", `sweep-${role}.json`);
const env = Object.fromEntries(
  fs.readFileSync(path.join(__dirname, "..", ".env.local"), "utf8").split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);
const axeSource = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const pattern = (u) => u.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ":id").replace(/\?.*$/, "");

(async () => {
  const browser = await chromium.launch();
  const mobile = role === "parent";
  const ctx = await browser.newContext({ baseURL: BASE_URL, viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  let consoleBuf = [];
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") consoleBuf.push(`${m.type()}: ${m.text().slice(0, 200)}`); });
  page.on("pageerror", (e) => consoleBuf.push(`pageerror: ${e.message.slice(0, 200)}`));
  await page.goto("/login");
  await page.locator("#email").fill(`krondor2024+${role}@gmail.com`);
  await page.locator("#password").fill(env.TEST_LOGIN_PASSWORD);
  await page.getByRole("button", { name: /log in/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 });
  const queue = [role === "parent" ? "/parent" : "/dashboard"];
  const seen = new Set();
  const pages = [];
  while (queue.length && pages.length < 200) {
    const url = queue.shift();
    const pat = pattern(url);
    if (seen.has(pat)) continue;
    seen.add(pat);
    if (/\/(logout|api\/|auth\/)|\.(pdf|csv|png|jpg)$|download|export|print/.test(url)) continue;
    consoleBuf = [];
    const t0 = Date.now();
    let status = 0;
    try {
      const r = await page.goto(url, { waitUntil: "load", timeout: 60000 });
      status = r ? r.status() : 0;
    } catch (e) { pages.push({ url: pat, error: e.message.slice(0, 120) }); continue; }
    const loadMs = Date.now() - t0;
    await page.waitForTimeout(400);
    let violations = [];
    try {
      await page.addScriptTag({ content: axeSource });
      const res = await page.evaluate(async () => await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] } }));
      violations = res.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, sample: v.nodes[0]?.target?.join(" ").slice(0, 120), html: v.nodes[0]?.html?.slice(0, 160) }));
    } catch (e) { violations = [{ id: "axe-failed", n: 0, sample: e.message.slice(0, 100) }]; }
    pages.push({ url: pat, status, loadMs, console: [...new Set(consoleBuf)], violations });
    const hrefs = await page.$$eval("a[href]", (as) => as.map((a) => a.getAttribute("href")));
    for (const h of hrefs) {
      if (h && h.startsWith("/") && !h.startsWith("//")) { const c = h.split("#")[0]; if (!seen.has(pattern(c))) queue.push(c); }
    }
  }
  fs.writeFileSync(outFile, JSON.stringify(pages, null, 1));
  const byRule = {};
  for (const p of pages) for (const v of p.violations || []) { byRule[v.id] ??= { impact: v.impact, pages: 0, nodes: 0, example: `${p.url} ${v.sample}` }; byRule[v.id].pages++; byRule[v.id].nodes += v.n; }
  const slow = pages.filter((p) => p.loadMs > 2500).sort((a, b) => b.loadMs - a.loadMs).slice(0, 12).map((p) => `${p.loadMs}ms ${p.url}`);
  const cons = pages.filter((p) => p.console?.length).map((p) => `${p.url}: ${p.console.join(" | ")}`);
  console.log(JSON.stringify({ role, pages: pages.length, medianMs: pages.map((p) => p.loadMs).filter(Boolean).sort((a, b) => a - b)[Math.floor(pages.length / 2)], slow, byRule, console: cons.slice(0, 40), errors: pages.filter((p) => p.error || p.status >= 400) }, null, 1));
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
