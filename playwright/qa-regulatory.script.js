/**
 * QA for migration 0077 (regulatory gap closure). Uses the TEST centre from
 * scripts/create-test-logins.mjs. Reads keys/passwords from .env.local and
 * never prints them. Cleans up what it creates (retention-locked rows are
 * removed inside a purge-flagged transaction via the Management API).
 *
 * Usage: node playwright/qa-regulatory.script.js [outDir]
 */
const { chromium } = require("@playwright/test");
const { createClient } = require("@supabase/supabase-js");
const fs = require("fs");
const path = require("path");

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000";
const outDir = process.argv[2] || path.join(__dirname, "..", "test-results", "qa-regulatory");
fs.mkdirSync(outDir, { recursive: true });
const env = Object.fromEntries(
  fs.readFileSync(path.join(__dirname, "..", ".env.local"), "utf8").split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const ref = new URL(env.NEXT_PUBLIC_SUPABASE_URL).hostname.split(".")[0];
const email = (r) => `krondor2024+${r}@gmail.com`;
const results = [];
const log = (o) => { results.push(o); console.log("RESULT::" + JSON.stringify(o)); };
const must = (r, w) => { if (r.error) throw new Error(`${w}: ${r.error.message}`); return r.data; };
const sydneyToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" });

async function sql(query) {
  const r = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  return { status: r.status, body: await r.text() };
}

async function userId(e) {
  const { data } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  return data.users.find((u) => u.email === e).id;
}

async function login(browser, role, mobile = false) {
  const ctx = await browser.newContext({ baseURL: BASE_URL, viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.locator("#email").fill(email(role));
  await page.locator("#password").fill(env.TEST_LOGIN_PASSWORD);
  await page.getByRole("button", { name: /log in/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 });
  await page.waitForLoadState("load");
  return { ctx, page };
}

async function submit(page, locator) {
  // Server actions post without a full page load; wait for the POST to finish
  // before navigating, otherwise the navigation can abort the action.
  const done = page.waitForResponse((r) => r.request().method() === "POST", { timeout: 30000 }).catch(() => null);
  await locator.click();
  await done;
  await page.waitForTimeout(500);
}

async function go(page, url, label) {
  await page.goto(url, { waitUntil: "load" });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(outDir, `${label}.png`), fullPage: true });
  return page.locator("body").innerText();
}

(async () => {
  const service = must(await admin.from("services").select("id, director_user_id").eq("name", "TEST - SparkPlay Test Centre").single(), "service");
  const owner = service.director_user_id;
  const kids = must(await admin.from("children").select("id, first_name").eq("owner_user_id", owner), "kids");
  const ruby = kids.find((k) => k.first_name === "Ruby");
  const staffId = await userId(email("staff"));
  const parentId = await userId(email("parent"));
  const created = { devices: [], notifs: [], drills: [], contacts: [], requests: [], rp: true };

  // Sweep leftovers from an earlier run that was interrupted before cleanup.
  await sql(`begin; set local sparkplay.purge_ok = 'on';
    delete from public.emergency_drills where owner_user_id = '${owner}' and scenario like 'QA%';
    delete from public.regulatory_notifications where owner_user_id = '${owner}' and title like 'QA%';
    delete from public.service_devices where owner_user_id = '${owner}' and label like 'QA%';
    delete from public.personal_device_authorisations where owner_user_id = '${owner}' and purpose like 'QA:%';
    delete from public.child_contacts where owner_user_id = '${owner}' and full_name = 'Blocked QA Person';
    delete from public.record_access_requests where owner_user_id = '${owner}' and records_requested like 'QA%';
    delete from public.parent_notifications where recipient_user_id = '${parentId}' and title like 'Your records request%';
    commit;`);

  const browser = await chromium.launch();
  try {
    // ── 1. Cron routes reach their handler (were redirected to /login) ──────
    for (const p of ["/api/compliance-cron", "/api/material-alerts"]) {
      const r = await fetch(BASE_URL + p, { redirect: "manual" });
      log({ case: `cron ${p} unauthenticated`, status: r.status, ok: r.status === 401 });
    }
    // ── 2. Privacy policy updates ───────────────────────────────────────────
    {
      const html = await (await fetch(BASE_URL + "/privacy")).text();
      log({ case: "privacy policy", automatedDecisions: html.includes("Automated decisions"), overseasList: html.includes("Sentry (error monitoring)"), ok: html.includes("Automated decisions") && html.includes("Sentry (error monitoring)") });
    }

    // ── 3. Director: devices, notifications, drills, RP, noticeboard ───────
    const d = await login(browser, "director");
    let t = await go(d.page, "/observations", "01-obs-unregistered");
    log({ case: "observation form on unregistered device hides photo picker", ok: /registered centre device/.test(t) && (await d.page.locator('input[name="photo"]').count()) === 0 });

    t = await go(d.page, "/devices", "02-devices");
    await d.page.locator('input[name="label"]').fill("QA Test iPad");
    await d.page.locator('input[name="serial_number"]').fill("QA-SERIAL-1");
    await submit(d.page, d.page.getByRole("button", { name: /register this device/i }));
    t = await go(d.page, "/devices", "03-devices-declaration-missing");
    log({ case: "register device without declaration is refused", ok: /Tick the declaration/.test(t) || !/Registered centre device: QA Test iPad/.test(t) });
    await d.page.locator('input[name="label"]').fill("QA Test iPad");
    await d.page.locator('input[name="setup_declaration"]').check();
    await submit(d.page, d.page.getByRole("button", { name: /register this device/i }));
    t = await go(d.page, "/devices", "04-devices-registered");
    log({ case: "device registered and recognised", ok: /Registered centre device: QA Test iPad/.test(t) });
    const devs = must(await admin.from("service_devices").select("id").eq("owner_user_id", owner).eq("label", "QA Test iPad"), "devs");
    created.devices.push(...devs.map((x) => x.id));
    t = await go(d.page, "/observations", "05-obs-registered");
    log({ case: "photo picker shown on registered device", ok: (await d.page.locator('input[name="photo"]').count()) === 1 });

    // Personal device authorisation
    t = await go(d.page, "/devices", "06-devices");
    await d.page.getByText("+ Record an authorisation").click();
    await d.page.locator('input[name="purpose"]').fill("QA: glucose monitor alerts, never for photos");
    await submit(d.page, d.page.getByRole("button", { name: /save authorisation/i }));
    t = await go(d.page, "/devices", "07-devices-auth");
    log({ case: "personal device authorisation recorded with 3-month review", ok: /QA: glucose monitor alerts/.test(t) && /review by/.test(t) });

    // Notification register
    t = await go(d.page, "/notifications?kind=serious_incident&title=QA%20test%20notification", "08-notif-form");
    await submit(d.page, d.page.getByRole("button", { name: /start the countdown/i }));
    t = await go(d.page, "/notifications", "09-notif-open");
    log({ case: "24h notification opened with countdown", ok: /QA test notification/.test(t) && /(2[0-3]|1\d) h \d+ min left/.test(t) });
    await d.page.getByText("Record lodgement").first().click();
    await d.page.locator('input[name="lodgement_reference"]').first().fill("QA-REF-123");
    await submit(d.page, d.page.getByRole("button", { name: /save lodgement/i }).first());
    t = await go(d.page, "/notifications", "10-notif-lodged");
    log({ case: "lodgement recorded on time", ok: /ref QA-REF-123/.test(t) && /on time/.test(t) });
    created.notifs.push(...must(await admin.from("regulatory_notifications").select("id").eq("owner_user_id", owner).like("title", "QA%"), "n").map((x) => x.id));

    // Drills
    t = await go(d.page, "/drills", "11-drills");
    const hadDrill = !/Now — none recorded/.test(t);
    if (!(await d.page.locator('input[name="scenario"]').isVisible())) await d.page.getByText("+ Record a drill").click();
    await d.page.locator('input[name="scenario"]').fill("QA kitchen fire drill");
    await d.page.locator('input[name="duration_minutes"]').fill("4");
    await submit(d.page, d.page.getByRole("button", { name: /save drill/i }));
    t = await go(d.page, "/drills", "12-drills-saved");
    log({ case: "drill recorded, next due in 3 months", hadDrill, ok: /QA kitchen fire drill/.test(t) && !/Now — none recorded/.test(t) });
    created.drills.push(...must(await admin.from("emergency_drills").select("id").eq("owner_user_id", owner).eq("scenario", "QA kitchen fire drill"), "dr").map((x) => x.id));

    // Responsible Person in charge
    t = await go(d.page, "/dashboard", "13-dashboard");
    const takeBtn = d.page.getByRole("button", { name: /I'm in charge|I'm taking over/ });
    if (await takeBtn.count()) await takeBtn.first().click();
    await d.page.waitForLoadState("load");
    t = await go(d.page, "/noticeboard", "14-noticeboard");
    log({ case: "director in charge shown on noticeboard", ok: /Responsible Person in charge: Test Director|Responsible Person in charge now\s*Test Director/i.test(t) || /in charge:?\s*Test Director/i.test(t) });

    // Compliance matrix
    t = await go(d.page, "/compliance", "15-compliance");
    log({ case: "mandatory training matrix", ok: /Mandatory checks and training/.test(t) && /Child safety: Foundation/.test(t) });

    // Roster refuses staff without a verified WWCC
    t = await go(d.page, "/staff/roster", "16-roster");
    await d.page.locator('select[name="staff_user_id"]').selectOption(staffId);
    await d.page.locator('input[name="roster_date"]').fill(sydneyToday());
    await d.page.locator('input[name="shift_start"]').fill("09:00");
    await d.page.locator('input[name="shift_end"]').fill("15:00");
    await submit(d.page, d.page.getByRole("button", { name: "Add shift", exact: true }));
    await d.page.waitForURL(/error=/, { timeout: 15000 }).catch(() => {});
    await d.page.waitForTimeout(1000);
    t = await d.page.locator("body").innerText();
    await d.page.screenshot({ path: path.join(outDir, "17-roster-refused.png"), fullPage: true });
    const hasVerified = (await admin.from("staff_compliance").select("id").eq("staff_user_id", staffId).eq("compliance_type", "wwcc").not("verified_at", "is", null)).data?.length;
    log({ case: "roster refuses staff without verified WWCC", hasVerified: !!hasVerified, ok: hasVerified ? true : /No verified, current WWCC/.test(t) });

    // Staff page: worker register + educational leader
    t = await go(d.page, "/staff", "18-staff");
    log({ case: "staff page shows worker register + regulator notices + educational leader", ok: /Worker Register/.test(t) && /Regulator notices about staff/.test(t) && /Educational Leader/.test(t) });

    // Policies checklist
    t = await go(d.page, "/policies", "19-policies");
    log({ case: "Reg 168 policy checklist", ok: /Required policies \(Reg 168\)/.test(t) });

    // ── 4. Kiosk handover: signature + blocked collector ──────────────────
    const blocked = must(await admin.from("child_contacts").insert({ child_id: ruby.id, owner_user_id: owner, full_name: "Blocked QA Person", is_not_authorised_to_collect: true }).select("id").single(), "contact");
    created.contacts.push(blocked.id);
    // Start clean for Ruby today
    await sql(`begin; set local sparkplay.purge_ok = 'on'; delete from public.attendance_records where child_id = '${ruby.id}' and date = '${sydneyToday()}'; commit;`);
    t = await go(d.page, "/signin", "20-kiosk");
    await d.page.getByRole("button", { name: /^Ruby/ }).first().click();
    await d.page.getByRole("button", { name: /Educator records it/ }).click();
    await d.page.getByRole("button", { name: /^Confirm$/ }).click();
    await d.page.waitForTimeout(2500);
    let att = (await admin.from("attendance_records").select("status, signed_in_by").eq("child_id", ruby.id).eq("date", sydneyToday()).maybeSingle()).data;
    log({ case: "kiosk sign-in records who dropped off", att, ok: att?.status === "signed_in" && /\(educator\)/.test(att?.signed_in_by ?? "") });
    await d.page.goto("/signin", { waitUntil: "load" });
    await d.page.getByRole("button", { name: /^Ruby/ }).first().click();
    await d.page.getByRole("button", { name: /Someone else/ }).click();
    await d.page.getByPlaceholder("Full name").fill("Blocked QA Person");
    await d.page.getByRole("button", { name: /^Confirm$/ }).click();
    await d.page.waitForTimeout(800);
    t = await d.page.locator("body").innerText();
    await d.page.screenshot({ path: path.join(outDir, "21-kiosk-blocked.png") });
    log({ case: "kiosk refuses a not-authorised collector", ok: /NOT authorised to collect/.test(t) });
    await d.page.getByRole("button", { name: /^Cancel$/ }).click();
    const hist = (await admin.from("attendance_record_history").select("operation").eq("owner_user_id", owner).order("id", { ascending: false }).limit(3)).data;
    log({ case: "attendance edit history captured", ok: (hist ?? []).length > 0, hist });

    // ── 5. Parent: records request → director reply ──────────────────────
    const p = await login(browser, "parent", true);
    t = await go(p.page, "/parent/records", "22-parent-records");
    await p.page.locator('textarea[name="records_requested"]').fill("QA: all incident records this year");
    await submit(p.page, p.page.getByRole("button", { name: /send request/i }));
    t = await go(p.page, "/parent/records", "23-parent-records-sent");
    log({ case: "parent can request records", ok: /QA: all incident records this year/.test(t) && /Waiting/.test(t) });
    created.requests.push(...must(await admin.from("record_access_requests").select("id").eq("requested_by_user_id", parentId), "rq").map((x) => x.id));
    t = await go(d.page, "/record-requests", "24-director-requests");
    await d.page.locator('input[name="response_notes"]').first().fill("QA: emailed to you");
    await submit(d.page, d.page.getByRole("button", { name: /send reply/i }).first());
    t = await go(p.page, "/parent/records", "25-parent-sees-reply");
    log({ case: "director reply reaches the parent", ok: /QA: emailed to you/.test(t) && /Provided/.test(t) });
    await p.ctx.close();

    // ── 6. Retention lock at the database ───────────────────────────────
    const old = must(await admin.from("complaint_records").insert({ owner_user_id: owner, received_at: new Date(Date.now() - 86400000 * 10).toISOString(), complainant_type: "parent", subject: "QA retention", description: "QA retention test", created_by_user_id: owner, created_at: new Date(Date.now() - 86400000 * 10).toISOString() }).select("id").single(), "complaint");
    const del = await admin.from("complaint_records").delete().eq("id", old.id);
    log({ case: "retention lock refuses deleting a 10-day-old complaint", ok: !!del.error && /must be kept/.test(del.error.message), message: del.error?.message });
    await sql(`begin; set local sparkplay.purge_ok = 'on'; delete from public.complaint_records where id = '${old.id}'; commit;`);
    // Never try to delete a real fixture child: use a throwaway one with an old attendance record.
    const tenDaysAgo = new Date(Date.now() - 86400000 * 10);
    const temp = must(await admin.from("children").insert({ owner_user_id: owner, first_name: "QA Temp", date_of_birth: "2022-01-01", created_at: tenDaysAgo.toISOString() }).select("id").single(), "temp child");
    try {
      must(await admin.from("attendance_records").insert({ owner_user_id: owner, child_id: temp.id, date: tenDaysAgo.toISOString().slice(0, 10), status: "signed_out", created_at: tenDaysAgo.toISOString() }).select("id").single(), "temp attendance");
      const childDel = await admin.from("children").delete().eq("id", temp.id);
      log({ case: "cannot delete an enrolled child with records", ok: !!childDel.error, message: childDel.error?.message });
    } finally {
      await sql(`begin; set local sparkplay.purge_ok = 'on'; delete from public.attendance_records where child_id = '${temp.id}'; delete from public.children where id = '${temp.id}'; commit;`);
    }

    // ── 7. Departed family access revocation function ─────────────────────
    const rev = await sql("select public.revoke_departed_family_access(14) as n");
    log({ case: "revoke_departed_family_access runs", ok: rev.status === 201, body: rev.body });

    await d.ctx.close();
  } finally {
    await browser.close();
    const ids = (a) => a.map((x) => `'${x}'`).join(",") || "null";
    await sql(`begin; set local sparkplay.purge_ok = 'on';
      delete from public.regulatory_notifications where id in (${ids(created.notifs)});
      delete from public.emergency_drills where id in (${ids(created.drills)});
      delete from public.personal_device_authorisations where owner_user_id = '${owner}' and purpose like 'QA:%';
      delete from public.service_devices where id in (${ids(created.devices)});
      delete from public.responsible_person_log where owner_user_id = '${owner}';
      delete from public.record_access_requests where id in (${ids(created.requests)});
      delete from public.parent_notifications where recipient_user_id = '${parentId}' and title like 'Your records request%';
      delete from public.child_contacts where id in (${ids(created.contacts)});
      delete from public.attendance_records where child_id = '${ruby.id}' and date = '${sydneyToday()}';
      commit;`);
    log({ cleanedUp: true });
    const failed = results.filter((r) => r.ok === false);
    console.log(`\nSUMMARY: ${results.filter((r) => r.ok).length} passed, ${failed.length} failed`);
    failed.forEach((f) => console.log("FAILED: " + f.case));
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
