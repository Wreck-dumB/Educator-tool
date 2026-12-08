/**
 * Dual-role + shift-lock QA (migration 0076). Uses the TEST centre from
 * scripts/create-test-logins.mjs. Reads keys/passwords from .env.local and
 * never prints them. Restores the TEST centre afterwards.
 *
 *  A. TEST Staff is invited as Ruby's parent and accepts with the same login.
 *  B. TEST Parent (Kai's parent) is invited as staff and accepts.
 *  C. Shift lock at the database: Staff off/on shift, 2IC with and without
 *     Responsible Person, Director.
 *
 * Usage: node playwright/qa-dual-role.script.js [outDir]
 */
const { chromium } = require("@playwright/test");
const { createClient } = require("@supabase/supabase-js");
const fs = require("fs");
const path = require("path");

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000";
const outDir = process.argv[2] || path.join(__dirname, "..", "test-results", "qa-dual-role");
fs.mkdirSync(outDir, { recursive: true });
const env = Object.fromEntries(
  fs.readFileSync(path.join(__dirname, "..", ".env.local"), "utf8").split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const email = (r) => `krondor2024+${r}@gmail.com`;
const log = (o) => console.log("RESULT::" + JSON.stringify(o));
const must = (r, w) => { if (r.error) throw new Error(`${w}: ${r.error.message}`); return r.data; };
const sydneyToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" });

async function userId(e) {
  const { data } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  return data.users.find((u) => u.email === e).id;
}

/** What the database itself lets this login read (RLS), no app code involved. */
async function rlsView(role) {
  const c = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  must(await c.auth.signInWithPassword({ email: email(role), password: env.TEST_LOGIN_PASSWORD }), `sign in ${role}`);
  const count = async (t) => (await c.from(t).select("id", { count: "exact", head: true })).count ?? 0;
  const out = {
    children: await count("children"),
    observations: await count("observations"),
    attendance_records: await count("attendance_records"),
    rooms: await count("rooms"),
    policies_ok: !(await c.from("policies").select("id").limit(1)).error,
  };
  await c.auth.signOut();
  return out;
}

async function asUser(browser, role, fn, mobile = false) {
  const ctx = await browser.newContext({ baseURL: BASE_URL, viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 860 } });
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.locator("#email").fill(email(role));
  await page.locator("#password").fill(env.TEST_LOGIN_PASSWORD);
  await page.getByRole("button", { name: /log in/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 });
  await page.waitForLoadState("networkidle");
  try { await fn(page); } finally { await ctx.close(); }
}

async function look(page, url, label) {
  if (url) await page.goto(url, { waitUntil: "networkidle" });
  else await page.waitForLoadState("networkidle");
  const text = await page.locator("body").innerText();
  await page.screenshot({ path: path.join(outDir, `${label}.png`) });
  const h1 = ((await page.locator("h1").first().textContent().catch(() => "")) || "").trim();
  return { label, url: page.url().replace(BASE_URL, ""), h1, text };
}

(async () => {
  const service = must(await admin.from("services").select("id, director_user_id").eq("name", "TEST - SparkPlay Test Centre").single(), "service");
  const director = service.director_user_id;
  const kids = must(await admin.from("children").select("id, first_name").eq("owner_user_id", director), "kids");
  const ruby = kids.find((k) => k.first_name === "Ruby");
  const staffId = await userId(email("staff"));
  const parentId = await userId(email("parent"));
  const twoIcId = await userId(email("2ic"));

  // Start clean: nobody on shift today.
  await admin.from("staff_attendance").delete().eq("owner_user_id", director).eq("date", sydneyToday());

  const childInvite = must(await admin.from("child_invites").insert({ child_id: ruby.id, educator_user_id: director, invited_email: email("staff") }).select("id, token").single(), "child invite");
  const staffInvite = must(await admin.from("staff_invites").insert({ service_id: service.id, invited_role: "staff", invited_email: email("parent"), invited_by: director }).select("id, token").single(), "staff invite");

  const browser = await chromium.launch();
  try {
    // ── A. Staff member accepts a parent invite ─────────────────────────
    await asUser(browser, "staff", async (page) => {
      await page.goto(`/parent/accept-invite/${childInvite.token}`, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: /accept|join/i }).first().click();
      await page.waitForURL((u) => !u.pathname.includes("accept-invite"), { timeout: 20000 }).catch(() => {});
      let r = await look(page, null, "A1-after-accept");
      if (r.url.includes("accept-media-consent")) {
        await page.getByRole("button", { name: /accept|agree|continue/i }).first().click();
        await page.waitForLoadState("networkidle");
        r = await look(page, null, "A1b-after-consent");
      }
      log({ case: "A1 staff accepts parent invite", landed: r.url, h1: r.h1, error: (r.text.match(/[^\n]*(only parent|error|different email)[^\n]*/i) || [""])[0] });
      r = await look(page, "/parent", "A2-family-home");
      log({ case: "A2 family view lists only own child", url: r.url, showsRuby: /Ruby/.test(r.text), showsKai: /\bKai\b/.test(r.text), showsAmara: /Amara/.test(r.text), staffViewButton: /Staff view/.test(r.text) });
      r = await look(page, "/dashboard", "A3-staff-offshift-dashboard");
      log({ case: "A3 staff side off shift", url: r.url, banner: /You're off shift/.test(r.text), familyLink: /Family view/.test(r.text) });
      r = await look(page, "/children", "A4-staff-offshift-children");
      log({ case: "A4 children page off shift", h1: r.h1 });
      r = await look(page, "/parent/diary", "A5-family-diary-offshift");
      log({ case: "A5 family diary still works off shift", url: r.url, h1: r.h1, showsRuby: /Ruby/.test(r.text) });
    });
    log({ case: "A db: link created", linked: !!(await admin.from("parent_child_links").select("id").eq("parent_user_id", staffId).eq("child_id", ruby.id).maybeSingle()).data });
    log({ case: "C1 RLS staff OFF shift", ...(await rlsView("staff")) });

    // Staff signs in for a shift on the kiosk.
    await asUser(browser, "staff", async (page) => {
      await page.goto("/signin", { waitUntil: "networkidle" });
      await page.getByRole("button", { name: /^Staff/ }).first().click();
      await page.getByText("Test Staff", { exact: false }).first().click();
      await page.waitForTimeout(3000);
      const r = await look(page, "/children", "A6-staff-onshift-children");
      log({ case: "A6 children page on shift", h1: r.h1, kids: kids.filter((k) => r.text.includes(k.first_name)).length });
      const p = await look(page, "/parent", "A7-family-home-onshift");
      log({ case: "A7 family view ON shift still only own child", showsRuby: /Ruby/.test(p.text), showsKai: /\bKai\b/.test(p.text), showsAmara: /Amara/.test(p.text) });
    });
    log({ case: "C2 RLS staff ON shift", ...(await rlsView("staff")) });

    // ── B. Parent accepts a staff invite ────────────────────────────────
    await asUser(browser, "parent", async (page) => {
      await page.goto(`/onboarding/accept-invite/${staffInvite.token}`, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: /accept|join/i }).first().click();
      await page.waitForURL((u) => !u.pathname.includes("accept-invite"), { timeout: 20000 }).catch(() => {});
      let r = await look(page, null, "B1-after-accept");
      if (r.url.includes("accept-terms") || r.url.includes("accept-media-consent")) {
        log({ case: "B1 note", gate: r.url });
      }
      log({ case: "B1 parent accepts staff invite", landed: r.url, h1: r.h1 });
      r = await look(page, "/dashboard", "B2-new-staff-dashboard");
      log({ case: "B2 can reach staff side", url: r.url, h1: r.h1, banner: /You're off shift/.test(r.text), familyLink: /Family view/.test(r.text) });
      r = await look(page, "/parent", "B3-family-home");
      log({ case: "B3 family view still works", url: r.url, showsKai: /\bKai\b/.test(r.text), showsRuby: /Ruby/.test(r.text), showsAmara: /Amara/.test(r.text) });
    }, true);
    log({ case: "B db", profileRole: (await admin.from("profiles").select("role").eq("id", parentId).single()).data.role, membership: !!(await admin.from("staff_memberships").select("id").eq("service_id", service.id).eq("user_id", parentId).maybeSingle()).data });

    // ── C. 2IC with / without Responsible Person; Director ─────────────
    await admin.from("staff_memberships").update({ is_responsible_person: false }).eq("service_id", service.id).eq("user_id", twoIcId);
    log({ case: "C3 RLS 2IC not RP, off shift", ...(await rlsView("2ic")) });
    await admin.from("staff_memberships").update({ is_responsible_person: true }).eq("service_id", service.id).eq("user_id", twoIcId);
    log({ case: "C4 RLS 2IC as RP, off shift", ...(await rlsView("2ic")) });
    log({ case: "C5 RLS Director", ...(await rlsView("director")) });

    // Director's Staff page shows the Responsible Person switch.
    await asUser(browser, "director", async (page) => {
      const r = await look(page, "/staff", "C6-director-staff-page");
      log({ case: "C6 RP toggle on Staff page", toggles: await page.getByLabel("Responsible Person").count() });
    });
  } finally {
    await browser.close();
    await admin.from("parent_child_links").delete().eq("parent_user_id", staffId).eq("child_id", ruby.id);
    await admin.from("conversations").delete().eq("parent_user_id", staffId);
    await admin.from("staff_memberships").delete().eq("service_id", service.id).eq("user_id", parentId);
    await admin.from("profiles").update({ role: "parent" }).eq("id", parentId);
    await admin.from("staff_memberships").update({ is_responsible_person: true }).eq("service_id", service.id).eq("user_id", twoIcId);
    await admin.from("staff_attendance").delete().eq("owner_user_id", director).eq("date", sydneyToday());
    await admin.from("child_invites").delete().eq("id", childInvite.id);
    await admin.from("staff_invites").delete().eq("id", staffInvite.id);
    log({ cleanedUp: true });
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
