// Set CASEY_PASSWORD in the shell if Casey's password was changed.
// Checks Casey (sample parent in Dan's Trial Centre) can log in and sees Finn, incl. pages with his blank details.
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
  await page.locator("#password").fill(process.env.CASEY_PASSWORD || env.TEST_LOGIN_PASSWORD);
  await page.getByRole("button", { name: /log in/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 });
  for (const url of ["/parent", "/parent/my-child", "/parent/enrolment", "/parent/our-day", "/parent/diary"]) {
    const res = await page.goto(url, { waitUntil: "load" });
    const text = await page.locator("body").innerText();
    const broken = /something went wrong|application error/i.test(text);
    console.log(url, "status", res.status(), "| Finn:", text.includes("Finn"), "| Riley:", text.includes("Riley"), broken ? "| ERROR PAGE" : "");
    await page.screenshot({ path: path.join(__dirname, "..", "test-results", "trial", url.replaceAll("/", "_") + ".png"), fullPage: true });
  }
  await browser.close();
})();
