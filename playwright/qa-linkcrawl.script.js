/**
 * Crawls the app as a role and reports internal links that 404 or crash.
 * Reads the test password from .env.local; never prints it.
 * Usage: node playwright/qa-linkcrawl.script.js [role]
 */
const { chromium } = require("@playwright/test");
const fs = require("fs");
const path = require("path");
const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000";
const role = process.argv[2] || "director";
const env = Object.fromEntries(
  fs.readFileSync(path.join(__dirname, "..", ".env.local"), "utf8").split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);
const pattern = (u) => u.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ":id").replace(/\?.*$/, "");
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ baseURL: BASE_URL });
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.locator("#email").fill(`krondor2024+${role}@gmail.com`);
  await page.locator("#password").fill(env.TEST_LOGIN_PASSWORD);
  await page.getByRole("button", { name: /log in/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 });
  const start = role === "parent" ? "/parent" : "/dashboard";
  const queue = [{ url: start, from: "(start)" }];
  const seenPattern = new Set();
  const problems = [];
  let visited = 0;
  while (queue.length && visited < 400) {
    const { url, from } = queue.shift();
    const pat = pattern(url);
    if (seenPattern.has(pat)) continue;
    seenPattern.add(pat);
    if (/\/(logout|api\/|auth\/)|\.(pdf|csv|png|jpg)$|download|export/.test(url)) continue;
    visited++;
    let status = 0;
    try {
      const resp = await page.goto(url, { waitUntil: "load", timeout: 45000 });
      status = resp ? resp.status() : 0;
    } catch (e) { problems.push({ url, from, error: e.message.slice(0, 120) }); continue; }
    const text = await page.locator("body").innerText().catch(() => "");
    const crash = /Application error|Something went wrong|Unhandled Runtime Error|This page could not be found|404/.test(text.slice(0, 2000));
    if (status >= 400 || crash) problems.push({ url, from, status, snippet: text.slice(0, 160).replace(/\s+/g, " ") });
    const hrefs = await page.$$eval("a[href]", (as) => as.map((a) => a.getAttribute("href")));
    for (const h of hrefs) {
      if (!h || !h.startsWith("/") || h.startsWith("//")) continue;
      const clean = h.split("#")[0];
      if (!seenPattern.has(pattern(clean))) queue.push({ url: clean, from: url });
    }
  }
  console.log(JSON.stringify({ role, visited, problems }, null, 1));
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
