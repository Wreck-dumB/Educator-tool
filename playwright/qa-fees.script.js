/**
 * QA: family fees are private to the Director, 2IC and Responsible Persons.
 * Checks the database (signed in as each role) and the /invoices page.
 * Reads keys/passwords from .env.local; never prints them. Cleans up.
 * Usage: node playwright/qa-fees.script.js
 */
const { chromium } = require("@playwright/test");
const { createClient } = require("@supabase/supabase-js");
const fs = require("fs");
const path = require("path");

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000";
const outDir = path.join(__dirname, "..", "test-results", "qa-fees");
fs.mkdirSync(outDir, { recursive: true });
const env = Object.fromEntries(
  fs.readFileSync(path.join(__dirname, "..", ".env.local"), "utf8").split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const email = (r) => `krondor2024+${r}@gmail.com`;
const must = (r, w) => { if (r.error) throw new Error(`${w}: ${r.error.message}`); return r.data; };
const sydneyToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" });
let pass = 0, fail = 0;
const log = (o) => { o.ok ? pass++ : fail++; console.log("RESULT::" + JSON.stringify(o)); };

async function asUser(role) {
  const c = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  must(await c.auth.signInWithPassword({ email: email(role), password: env.TEST_LOGIN_PASSWORD }), `sign in ${role}`);
  return c;
}
async function sees(role, invoiceId) {
  const c = await asUser(role);
  const inv = (await c.from("invoices").select("id").eq("id", invoiceId)).data?.length ?? 0;
  const items = (await c.from("invoice_line_items").select("id").eq("invoice_id", invoiceId)).data?.length ?? 0;
  return { inv, items };
}
async function pageText(browser, role, url) {
  const ctx = await browser.newContext({ baseURL: BASE_URL });
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.locator("#email").fill(email(role));
  await page.locator("#password").fill(env.TEST_LOGIN_PASSWORD);
  await page.getByRole("button", { name: /log in/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 });
  await page.goto(url, { waitUntil: "load" });
  await page.waitForTimeout(800);
  const text = await page.locator("main").innerText();
  const menu = await page.locator('aside:visible nav[aria-label="Main menu"] a').evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  // The menu only lists open groups; search it so every allowed tool shows.
  await page.locator("aside:visible input[type=\"search\"]").fill("invoice");
  const menuSearch = await page.locator('aside:visible nav[aria-label="Main menu"] a').evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  await page.screenshot({ path: path.join(outDir, `${role}-${url.replace(/\W/g, "_")}.png`) });
  await ctx.close();
  return { text, menu: [...menu, ...menuSearch] };
}

(async () => {
  const service = must(await admin.from("services").select("id, director_user_id").eq("name", "TEST - SparkPlay Test Centre").single(), "service");
  const owner = service.director_user_id;
  const { data: users } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  const id = (r) => users.users.find((u) => u.email === email(r)).id;
  const staffId = id("staff");
  const kid = must(await admin.from("children").select("id").eq("owner_user_id", owner).limit(1).single(), "child");
  const inv = must(await admin.from("invoices").insert({
    owner_user_id: owner, invoice_number: "QA-FEE-1", bill_to_name: "QA Family", child_id: kid.id,
    period_start: sydneyToday(), period_end: sydneyToday(),
  }).select("id").single(), "invoice");
  must(await admin.from("invoice_line_items").insert({ invoice_id: inv.id, description: "QA day fee", quantity: 1, unit_price_cents: 12345 }), "line");
  const membership = must(await admin.from("staff_memberships").select("is_responsible_person").eq("service_id", service.id).eq("user_id", staffId).single(), "membership");
  const browser = await chromium.launch();
  try {
    // Staff ON shift (the strongest case): still no fees.
    await admin.from("staff_attendance").delete().eq("owner_user_id", owner).eq("user_id", staffId).eq("date", sydneyToday());
    must(await admin.from("staff_attendance").insert({ owner_user_id: owner, user_id: staffId, date: sydneyToday(), signed_in_at: new Date().toISOString() }), "shift");
    await admin.from("staff_memberships").update({ is_responsible_person: false }).eq("service_id", service.id).eq("user_id", staffId);

    let r = await sees("staff", inv.id);
    log({ case: "staff on shift cannot read invoices or line items", ...r, ok: r.inv === 0 && r.items === 0 });
    r = await sees("director", inv.id);
    log({ case: "director reads invoices and line items", ...r, ok: r.inv === 1 && r.items === 1 });
    r = await sees("2ic", inv.id);
    log({ case: "2IC reads invoices and line items", ...r, ok: r.inv === 1 && r.items === 1 });
    r = await sees("parent", inv.id);
    log({ case: "parent cannot read centre invoices", ...r, ok: r.inv === 0 && r.items === 0 });

    let p = await pageText(browser, "staff", "/invoices");
    log({ case: "staff /invoices page explains fees are private", ok: /private/i.test(p.text) && !/QA-FEE-1/.test(p.text) && !/123\.45/.test(p.text) });
    log({ case: "staff menu has no Invoices link", ok: !p.menu.includes("/invoices") });
    p = await pageText(browser, "staff", `/invoices/${inv.id}`);
    log({ case: "staff cannot open one invoice by address", ok: !/123\.45/.test(p.text) && !/QA Family/.test(p.text) });

    // Same staff member ticked as Responsible Person: can view.
    await admin.from("staff_memberships").update({ is_responsible_person: true }).eq("service_id", service.id).eq("user_id", staffId);
    r = await sees("staff", inv.id);
    log({ case: "Responsible Person (staff role) reads invoices", ...r, ok: r.inv === 1 && r.items === 1 });
    const c = await asUser("staff");
    const upd = await c.from("invoices").update({ notes: "QA edit" }).eq("id", inv.id).select("id");
    log({ case: "Responsible Person still cannot edit invoices", ok: (upd.data ?? []).length === 0 });
    p = await pageText(browser, "staff", "/invoices");
    log({ case: "Responsible Person sees the invoice list", ok: /QA-FEE-1/.test(p.text) });
    log({ case: "Responsible Person menu shows Invoices", ok: p.menu.includes("/invoices") });
    log({ case: "Responsible Person gets no create button", ok: !/New invoice|Create invoice|\+ Add invoice/i.test(p.text) });

    p = await pageText(browser, "director", "/invoices");
    log({ case: "director sees the invoice list", ok: /QA-FEE-1/.test(p.text) });
  } finally {
    await admin.from("staff_memberships").update({ is_responsible_person: membership.is_responsible_person }).eq("service_id", service.id).eq("user_id", staffId);
    await admin.from("staff_attendance").delete().eq("owner_user_id", owner).eq("user_id", staffId).eq("date", sydneyToday());
    await admin.from("invoice_line_items").delete().eq("invoice_id", inv.id);
    await admin.from("invoices").delete().eq("id", inv.id);
    await browser.close();
    console.log(`SUMMARY: ${pass} passed, ${fail} failed`);
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
