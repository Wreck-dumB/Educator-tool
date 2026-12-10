/**
 * Kiosk lock: a locked sign-in screen must not open anything else, and
 * unlocking needs the password. Logs in as the test director, staff and
 * parent; creates no data.
 * Usage: PLAYWRIGHT_BASE_URL=https://sparkplay-lyart.vercel.app node playwright/qa-kiosk.script.js
 */
const { chromium } = require("@playwright/test");
const fs = require("fs"); const path = require("path");
const BASE_URL = process.env.PLAYWRIGHT_BASE_URL;
const env = Object.fromEntries(fs.readFileSync(path.join(__dirname, "..", ".env.local"), "utf8").split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]));
let pass = 0, fail = 0; const ok = (c, m) => { (c ? pass++ : fail++); console.log((c ? "PASS " : "FAIL ") + m); };
(async () => {
  const b = await chromium.launch();
  for (const role of ["director", "staff"]) {
    const ctx = await b.newContext({ baseURL: BASE_URL });
    const page = await ctx.newPage();
    await page.goto("/login");
    await page.locator("#email").fill(`krondor2024+${role}@gmail.com`);
    await page.locator("#password").fill(env.TEST_LOGIN_PASSWORD);
    await page.getByRole("button", { name: /log in/i }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 });
    await page.goto("/signin");
    if (role === "staff") ok(await page.getByText("Children appear once you're signed in for a shift").isVisible(), `${role}: off-shift board explains why it's empty`);
    ok(await page.getByRole("link", { name: "Back to app" }).isVisible(), `${role}: unlocked board has Back to app`);
    await page.getByRole("button", { name: /Lock as kiosk/ }).click();
    await page.getByRole("link", { name: /Staff unlock/ }).waitFor({ timeout: 30000 });
    ok(await page.getByRole("link", { name: /Staff unlock/ }).isVisible(), `${role}: locked board shows only Staff unlock`);
    ok(!(await page.getByRole("link", { name: "Back to app" }).count()), `${role}: no Back to app link when locked`);
    for (const p of ["/dashboard", "/children", "/staff", "/incidents/new", "/settings", "/parent", "/fees", "/audit", "/"]) {
      await page.goto(p); ok(new URL(page.url()).pathname === "/signin", `${role}: typing ${p} lands on /signin`);
    }
    const api = await page.request.get("/api/demo"); ok(api.status() === 403, `${role}: API blocked (${api.status()})`);
    await page.goto("/login"); ok(new URL(page.url()).pathname === "/signin", `${role}: /login while logged in goes back to board`);
    await page.goto("/signin/unlock");
    await page.locator("#kiosk-password").fill("wrong-password-123");
    await page.getByRole("button", { name: "Unlock" }).click();
    ok(await page.getByText("That password isn't right.").isVisible({ timeout: 15000 }).catch(() => false) || await page.getByText("That password isn't right.").waitFor({ timeout: 15000 }).then(() => true, () => false), `${role}: wrong password refused`);
    await page.goto("/children"); ok(new URL(page.url()).pathname === "/signin", `${role}: still locked after wrong password`);
    // Session gone (expired / logged out) but device still locked
    if (role === "director") {
      const c2 = await b.newContext({ baseURL: BASE_URL });
      await c2.addCookies((await ctx.cookies()).filter((c) => c.name === "sp_kiosk"));
      const p2 = await c2.newPage(); await p2.goto("/children");
      ok(new URL(p2.url()).pathname === "/login", "logged-out locked device: /children goes to /login");
      await p2.goto("/tour"); ok(new URL(p2.url()).pathname === "/login", "logged-out locked device: public pages blocked too");
      await c2.close();
    }
    await page.goto("/signin/unlock");
    await page.locator("#kiosk-password").fill(env.TEST_LOGIN_PASSWORD);
    await page.getByRole("button", { name: "Unlock" }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/signin"), { timeout: 30000 }).catch(() => {});
    ok(new URL(page.url()).pathname === "/dashboard", `${role}: right password unlocks to dashboard`);
    await page.goto("/children"); ok(new URL(page.url()).pathname === "/children", `${role}: app reachable after unlock`);
    ok(!(await ctx.cookies()).some((c) => c.name === "sp_kiosk"), `${role}: lock cookie removed`);
    await ctx.close();
  }
  // Parent can't lock anything (no staff membership): signin redirects them away
  const ctx = await b.newContext({ baseURL: BASE_URL }); const page = await ctx.newPage();
  await page.goto("/login"); await page.locator("#email").fill("krondor2024+parent@gmail.com"); await page.locator("#password").fill(env.TEST_LOGIN_PASSWORD);
  await page.getByRole("button", { name: /log in/i }).click(); await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 });
  await page.goto("/signin"); ok(!new URL(page.url()).pathname.startsWith("/signin"), `parent: can't open the kiosk board (${new URL(page.url()).pathname})`);
  await ctx.close();
  await b.close(); console.log(`\n${pass} passed, ${fail} failed`);
})();
