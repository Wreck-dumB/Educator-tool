// Checks Casey (sample parent in Dan's Trial Centre) can log in and sees Riley.
const { chromium } = require("@playwright/test");
const fs = require("fs"), path = require("path");
const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || "https://sparkplay-lyart.vercel.app";
const env = Object.fromEntries(fs.readFileSync(path.join(__dirname, "..", ".env.local"), "utf8").split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l))
  .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]));
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ baseURL: BASE_URL, viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.locator("#email").fill("krondor2024+casey@gmail.com");
  await page.locator("#password").fill(env.TEST_LOGIN_PASSWORD);
  await page.getByRole("button", { name: /log in/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 });
  await page.goto("/parent", { waitUntil: "load" });
  const text = await page.locator("body").innerText();
  console.log("URL", page.url());
  console.log("sees Riley:", text.includes("Riley"), "| sees centre:", text.includes("Trial Centre"));
  console.log(text.slice(0, 600));
  await page.screenshot({ path: path.join(__dirname, "..", "test-results", "trial", "casey-parent.png"), fullPage: false });
  await browser.close();
})();
