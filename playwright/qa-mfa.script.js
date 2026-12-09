/**
 * QA: two-step login (authenticator codes).
 * Generates real TOTP codes from the factor's secret, so no phone is needed.
 * Uses the TEST centre's Director / Staff / Parent accounts; turns the
 * Director requirement on for the TEST centre while it runs, and removes
 * every factor it made at the end. Reads passwords from .env.local; never
 * prints them.
 * Usage: node playwright/qa-mfa.script.js   (PLAYWRIGHT_BASE_URL for production)
 */
const { chromium } = require("@playwright/test");
const { createClient } = require("@supabase/supabase-js");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000";
const outDir = path.join(__dirname, "..", "test-results", "qa-mfa");
fs.mkdirSync(outDir, { recursive: true });
const env = Object.fromEntries(
  fs.readFileSync(path.join(__dirname, "..", ".env.local"), "utf8").split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const email = (r) => `krondor2024+${r}@gmail.com`;
let pass = 0, fail = 0;
const log = (o) => { o.ok ? pass++ : fail++; console.log("RESULT::" + JSON.stringify(o)); };

// ── RFC 6238 TOTP ────────────────────────────────────────────────────────────
function base32(s) {
  const alpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const ch of s.replace(/=+$/, "").toUpperCase()) bits += alpha.indexOf(ch).toString(2).padStart(5, "0");
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}
function totp(secret, step = Math.floor(Date.now() / 30000)) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac("sha1", base32(secret)).update(msg).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, "0");
}
// A code may only be used once: wait for a fresh 30-second window per secret.
const lastStep = new Map();
async function freshCode(secret) {
  for (;;) {
    const step = Math.floor(Date.now() / 30000);
    if (lastStep.get(secret) !== step) { lastStep.set(secret, step); return totp(secret, step); }
    await new Promise((r) => setTimeout(r, 1000));
  }
}

async function signIn(role) {
  const c = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const r = await c.auth.signInWithPassword({ email: email(role), password: env.TEST_LOGIN_PASSWORD });
  if (r.error) throw new Error(`sign in ${role}: ${r.error.message}`);
  return { c, uid: r.data.user.id };
}
async function clearFactors(uid) {
  const { data } = await admin.auth.admin.mfa.listFactors({ userId: uid });
  for (const f of data?.factors ?? []) await admin.auth.admin.mfa.deleteFactor({ id: f.id, userId: uid });
}
async function enrol(c) {
  const e = await c.auth.mfa.enroll({ factorType: "totp", friendlyName: `qa-${Date.now()}` });
  if (e.error) throw new Error("enroll: " + e.error.message);
  const v = await c.auth.mfa.challengeAndVerify({ factorId: e.data.id, code: await freshCode(e.data.totp.secret) });
  if (v.error) throw new Error("verify: " + v.error.message);
  return e.data.totp.secret;
}
async function browserLogin(browser, role) {
  const ctx = await browser.newContext({ baseURL: BASE_URL });
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.accept());
  await page.goto("/login");
  await page.locator("#email").fill(email(role));
  await page.locator("#password").fill(env.TEST_LOGIN_PASSWORD);
  await page.getByRole("button", { name: /log in/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 });
  await page.waitForLoadState("load");
  return { ctx, page };
}

(async () => {
  const svc = (await admin.from("services").select("id, director_user_id, require_director_mfa").eq("name", "TEST - SparkPlay Test Centre").single()).data;
  const director = await signIn("director");
  const staff = await signIn("staff");
  const parent = await signIn("parent");
  for (const u of [director, staff, parent]) await clearFactors(u.uid);
  const browser = await chromium.launch();
  try {
    // ── Database gate ──────────────────────────────────────────────────────
    const secret = await enrol(director.c);
    const pwOnly = await signIn("director");
    const aal = (await pwOnly.c.auth.mfa.getAuthenticatorAssuranceLevel()).data;
    log({ case: "password-only session is aal1 once a factor exists", aal, ok: aal.currentLevel === "aal1" && aal.nextLevel === "aal2" });
    let kids = await pwOnly.c.from("children").select("id");
    let profile = await pwOnly.c.from("profiles").select("id");
    let files = await pwOnly.c.storage.from("observation-photos").list(svc.director_user_id, { limit: 5 });
    log({ case: "database refuses data to a password-only session", children: kids.data?.length, profiles: profile.data?.length, files: files.data?.length ?? 0, ok: (kids.data ?? []).length === 0 && (profile.data ?? []).length === 0 && (files.data ?? []).length === 0 });
    const write = await pwOnly.c.from("rooms").insert({ owner_user_id: svc.director_user_id, name: "QA MFA room" }).select("id");
    log({ case: "database refuses writes to a password-only session", ok: !(write.data ?? []).length });
    const [factor] = (await pwOnly.c.auth.mfa.listFactors()).data.totp;
    const bad = await pwOnly.c.auth.mfa.challengeAndVerify({ factorId: factor.id, code: "000000" });
    log({ case: "a wrong code is rejected", ok: !!bad.error });
    const good = await pwOnly.c.auth.mfa.challengeAndVerify({ factorId: factor.id, code: await freshCode(secret) });
    kids = await pwOnly.c.from("children").select("id");
    log({ case: "after the code, the data is there", err: good.error?.message, children: kids.data?.length, ok: !good.error && (kids.data ?? []).length > 0 });

    // ── Browser: login asks for the code ────────────────────────────────────
    let { ctx, page } = await browserLogin(browser, "director");
    log({ case: "login with password goes to the code page", url: new URL(page.url()).pathname, ok: new URL(page.url()).pathname === "/mfa" });
    await page.goto("/children");
    log({ case: "pages redirect to the code page until it's entered", url: page.url().replace(BASE_URL, ""), ok: page.url().includes("/mfa?next=%2Fchildren") });
    const api = await page.request.get("/api/data-export");
    log({ case: "API refuses a password-only session", status: api.status(), ok: api.status() === 401 });
    await page.locator("#mfa-code").fill("123456");
    await page.getByRole("button", { name: /continue/i }).click();
    const alert = page.locator("p[role=alert]");
    await alert.waitFor({ timeout: 15000 });
    log({ case: "wrong code shows an error", text: (await alert.innerText()).slice(0, 60), ok: /didn't work|Too many/i.test(await alert.innerText()) });
    await page.locator("#mfa-code").fill(await freshCode(secret));
    await page.getByRole("button", { name: /continue/i }).click();
    await page.waitForURL((u) => u.pathname === "/children", { timeout: 30000 });
    log({ case: "right code continues to the page asked for", url: new URL(page.url()).pathname, ok: new URL(page.url()).pathname === "/children" });
    log({ case: "children list shows after the code", ok: (await page.locator("main").innerText()).length > 50 });
    await page.goto("/security");
    log({ case: "security page says it's on", ok: /Status:\s*On/.test(await page.locator("main").innerText()) });
    await page.screenshot({ path: path.join(outDir, "security-on.png") });

    // ── Director can reset a staff member's two-step login ──────────────────
    await enrol(staff.c);
    await page.goto("/staff");
    await page.getByText(/Two-step login (on|off)/).first().waitFor({ timeout: 30000 }).catch(() => {});
    const staffText = await page.locator("main").innerText();
    log({ case: "Staff page shows who has two-step login on", ok: /Two-step login on/.test(staffText) && /Two-step login off/.test(staffText) });
    const resetBtn = page.getByRole("button", { name: /Reset two-step login/ });
    log({ case: "Director gets a reset button only for the staff member", count: await resetBtn.count(), ok: (await resetBtn.count()) === 1 });
    await resetBtn.first().click();
    await page.waitForURL(/reset=1/, { timeout: 30000 });
    const left = (await admin.auth.admin.mfa.listFactors({ userId: staff.uid })).data.factors.length;
    log({ case: "reset removes the staff member's authenticator", left, ok: left === 0 });
    const audit = await admin.from("audit_log").select("id").eq("action", "reset_two_step_login").eq("target_id", staff.uid).limit(1);
    log({ case: "reset is written to the audit log", ok: (audit.data ?? []).length === 1 });
    await ctx.close();

    // Staff can't reset anyone.
    ({ ctx, page } = await browserLogin(browser, "staff"));
    await page.goto("/staff");
    await page.locator("main h1").first().waitFor({ timeout: 30000 }).catch(() => {});
    log({ case: "staff see no reset buttons", ok: (await page.getByRole("button", { name: /Reset two-step login/ }).count()) === 0 });
    await ctx.close();

    // ── Directors must set it up ───────────────────────────────────────────
    await clearFactors(director.uid);
    await admin.from("services").update({ require_director_mfa: true }).eq("id", svc.id);
    ({ ctx, page } = await browserLogin(browser, "director"));
    await page.goto("/children");
    log({ case: "Director without it is sent to set it up", url: page.url().replace(BASE_URL, ""), ok: page.url().includes("/security?required=1") });
    await page.getByRole("button", { name: /Set up two-step login/ }).click();
    await page.locator('img[alt^="QR code"]').waitFor({ timeout: 30000 });
    await page.locator("summary", { hasText: "Can't scan" }).click();
    const key = (await page.locator("code").innerText()).trim();
    await page.screenshot({ path: path.join(outDir, "setup-qr.png") });
    log({ case: "setup shows a QR code and a typed key", ok: (await page.locator('img[alt^="QR code"]').count()) === 1 && key.length >= 16 });
    await page.locator("#setup-code").fill(await freshCode(key));
    await page.getByRole("button", { name: /Turn on/ }).click();
    await page.waitForURL((u) => u.pathname === "/dashboard", { timeout: 30000 });
    log({ case: "after setup the Director lands on the dashboard", url: new URL(page.url()).pathname, ok: new URL(page.url()).pathname === "/dashboard" });
    await page.goto("/security");
    await page.getByText(/Status:/).waitFor({ timeout: 30000 });
    const sec = await page.locator("main").innerText();
    log({ case: "required Director can't turn it off", ok: /can.t be turned off/i.test(sec) && !(await page.getByRole("button", { name: /Turn off/ }).count()) });
    await ctx.close();

    // ── Parents: optional, page reachable ──────────────────────────────────
    ({ ctx, page } = await browserLogin(browser, "parent"));
    await page.waitForURL((u) => u.pathname.startsWith("/parent"), { timeout: 30000 }).catch(() => {});
    log({ case: "parent not forced to set it up", url: new URL(page.url()).pathname, ok: new URL(page.url()).pathname.startsWith("/parent") });
    await page.goto("/security");
    await page.getByText(/Status:/).waitFor({ timeout: 30000 });
    const ptext = await page.locator("main").innerText();
    log({ case: "parent can open two-step login settings", ok: /Status:\s*Off/.test(ptext) && (await page.getByRole("button", { name: /Set up two-step login/ }).count()) === 1 });
    await page.screenshot({ path: path.join(outDir, "parent-security.png") });
    await ctx.close();
  } finally {
    for (const u of [director, staff, parent]) await clearFactors(u.uid);
    await admin.from("services").update({ require_director_mfa: svc.require_director_mfa }).eq("id", svc.id);
    await admin.from("rooms").delete().eq("name", "QA MFA room");
    await browser.close();
    console.log(`SUMMARY: ${pass} passed, ${fail} failed`);
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
