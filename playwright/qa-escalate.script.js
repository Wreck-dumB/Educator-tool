/**
 * Break-it: can a staff member or a parent reach beyond their role?
 * Signs in as the TEST centre's staff and parent accounts through the public
 * API (what a browser can do) and tries to promote themselves, rewrite the
 * audit trail, read other families' records, and so on. Writes are no-ops or
 * cleaned up. Reads keys/passwords from .env.local; never prints them.
 * Usage: node playwright/qa-escalate.script.js   (VERBOSE=1 for the full map)
 */
const { createClient } = require("@supabase/supabase-js");
const fs = require("fs");
const path = require("path");

const env = Object.fromEntries(
  fs.readFileSync(path.join(__dirname, "..", ".env.local"), "utf8").split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const email = (r) => `krondor2024+${r}@gmail.com`;
const sydneyToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" });
let pass = 0, fail = 0;
const log = (o) => { o.ok ? pass++ : fail++; console.log("RESULT::" + JSON.stringify(o)); };

async function asUser(role) {
  const c = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const r = await c.auth.signInWithPassword({ email: email(role), password: env.TEST_LOGIN_PASSWORD });
  if (r.error) throw new Error(`sign in ${role}: ${r.error.message}`);
  return { c, uid: r.data.user.id };
}
const rows = (r) => (r.error ? 0 : (r.data ?? []).length);

(async () => {
  const svc = (await admin.from("services").select("id, director_user_id").eq("name", "TEST - SparkPlay Test Centre").single()).data;
  const T = svc.director_user_id;
  const { data: colRows } = await admin.rpc("qa_table_columns");
  const cols = {};
  for (const r of colRows) (cols[r.table_name] ??= new Set()).add(r.column_name);
  const tables = Object.keys(cols).sort();

  const staff = await asUser("staff");
  const parent = await asUser("parent");
  const before = (await admin.from("staff_memberships").select("*").eq("service_id", svc.id).eq("user_id", staff.uid).single()).data;

  // Put staff on shift: the strongest position for them.
  await admin.from("staff_attendance").delete().eq("owner_user_id", T).eq("user_id", staff.uid).eq("date", sydneyToday());
  await admin.from("staff_attendance").insert({ owner_user_id: T, user_id: staff.uid, date: sydneyToday(), signed_in_at: new Date().toISOString() });
  await admin.from("staff_memberships").update({ is_responsible_person: false }).eq("id", before.id);

  try {
    // ---------- STAFF ----------
    const s = staff.c;
    let r = await s.from("staff_memberships").update({ role: "director" }).eq("id", before.id).select("id");
    log({ case: "staff cannot promote themselves to Director", ok: rows(r) === 0 });
    r = await s.from("staff_memberships").update({ role: "2ic" }).eq("id", before.id).select("id");
    log({ case: "staff cannot promote themselves to 2IC", ok: rows(r) === 0 });
    r = await s.from("staff_memberships").update({ is_responsible_person: true }).eq("id", before.id).select("id");
    log({ case: "staff cannot tick themselves as Responsible Person", ok: rows(r) === 0 });
    r = await s.from("staff_invites").insert({ service_id: svc.id, email: "qa-escalate@example.com", role: "director", invited_by: staff.uid }).select("id");
    if (r.data?.[0]) await admin.from("staff_invites").delete().eq("id", r.data[0].id);
    log({ case: "staff cannot invite a new Director", ok: rows(r) === 0, err: r.error?.message?.slice(0, 80) });
    r = await s.from("services").update({ name: "TEST - SparkPlay Test Centre" }).eq("id", svc.id).select("id");
    log({ case: "staff cannot edit centre settings", ok: rows(r) === 0 });
    const audit = (await admin.from("audit_log").select("id").eq("owner_user_id", T).limit(1)).data?.[0];
    if (audit) {
      r = await s.from("audit_log").delete().eq("id", audit.id).select("id");
      log({ case: "staff cannot delete audit log entries", ok: rows(r) === 0 });
      r = await s.from("audit_log").update({ owner_user_id: T }).eq("id", audit.id).select("id");
      log({ case: "staff cannot edit audit log entries", ok: rows(r) === 0 });
    }
    const hist = (await admin.from("attendance_record_history").select("id").eq("owner_user_id", T).limit(1)).data?.[0];
    if (hist) {
      r = await s.from("attendance_record_history").delete().eq("id", hist.id).select("id");
      log({ case: "staff cannot delete attendance history", ok: rows(r) === 0 });
    }
    r = await s.from("credit_ledger").insert({ service_id: svc.id, amount: 500, reason: "qa" }).select("id");
    if (r.data?.[0]) await admin.from("credit_ledger").delete().eq("id", r.data[0].id);
    log({ case: "staff cannot add AI credits", ok: rows(r) === 0 });
    // Someone else's timesheet.
    const other = (await admin.from("staff_attendance").select("id, user_id").eq("owner_user_id", T).neq("user_id", staff.uid).limit(1)).data?.[0];
    if (other) {
      r = await s.from("staff_attendance").update({ owner_user_id: T }).eq("id", other.id).select("id");
      log({ case: "staff cannot edit another educator's sign-in times", ok: rows(r) === 0 });
    }
    // Their own sign-in time, backdated (timesheet fraud).
    const mine = (await admin.from("staff_attendance").select("id, signed_in_at").eq("owner_user_id", T).eq("user_id", staff.uid).eq("date", sydneyToday()).single()).data;
    r = await s.from("staff_attendance").update({ signed_in_at: new Date(Date.now() - 6 * 3600e3).toISOString() }).eq("id", mine.id).select("id");
    log({ case: "staff cannot backdate their own sign-in time", ok: rows(r) === 0, note: rows(r) ? "edit allowed" : "" });
    await admin.from("staff_attendance").update({ signed_in_at: mine.signed_in_at }).eq("id", mine.id);
    // Other people's compliance records (WWCC etc).
    const comp = (await admin.from("staff_compliance").select("id, user_id").eq("owner_user_id", T).neq("user_id", staff.uid).limit(1)).data?.[0];
    if (comp) {
      r = await s.from("staff_compliance").update({ owner_user_id: T }).eq("id", comp.id).select("id");
      log({ case: "staff cannot edit another educator's WWCC/compliance", ok: rows(r) === 0 });
    }
    r = await s.from("profiles").update({ id: T }).eq("id", T).select("id");
    log({ case: "staff cannot edit the Director's profile", ok: rows(r) === 0 });
    r = await s.from("invoices").insert({ owner_user_id: T, invoice_number: "QA-ESC", bill_to_name: "x", period_start: sydneyToday(), period_end: sydneyToday() }).select("id");
    if (r.data?.[0]) await admin.from("invoices").delete().eq("id", r.data[0].id);
    log({ case: "staff cannot create invoices", ok: rows(r) === 0 });
    r = await s.from("staff_regulator_notices").select("id");
    log({ case: "staff cannot read regulator notices about staff", seen: rows(r), ok: rows(r) === 0 || VERBOSE_OK("staff_regulator_notices") });

    // Map: which tables can on-shift staff update (no-op) right now?
    const writable = [];
    for (const t of tables) {
      if (!cols[t].has("owner_user_id")) continue;
      const u = await s.from(t).update({ owner_user_id: T }).eq("owner_user_id", T).select("id").limit(1);
      if (!u.error && u.data?.length) writable.push(t);
    }
    console.log("STAFF-WRITABLE::" + writable.join(","));

    // ---------- PARENT ----------
    const p = parent.c;
    const linked = new Set((await admin.from("parent_child_links").select("child_id").eq("parent_user_id", parent.uid)).data.map((x) => x.child_id));
    const centreKids = (await admin.from("children").select("id").eq("owner_user_id", T)).data.map((x) => x.id);
    const otherKid = centreKids.find((k) => !linked.has(k));
    const leaks = [], seenTables = [];
    for (const t of tables) {
      const q = await p.from(t).select("*").limit(2000);
      if (q.error || !q.data?.length) continue;
      seenTables.push(`${t}:${q.data.length}`);
      const bad = q.data.filter((x) => (x.child_id && !linked.has(x.child_id)) || (t === "children" && !linked.has(x.id)));
      if (bad.length) leaks.push(`${t}:${bad.length}`);
    }
    console.log("PARENT-SEES::" + seenTables.join(","));
    log({ case: "parent sees no other family's child records", leaks, ok: leaks.length === 0 });
    if (otherKid) {
      r = await p.from("parent_child_links").update({ child_id: otherKid }).eq("parent_user_id", parent.uid).select("id");
      log({ case: "parent cannot re-point their link to another child", ok: rows(r) === 0 });
      r = await p.from("parent_child_links").insert({ parent_user_id: parent.uid, child_id: otherKid, educator_user_id: T }).select("id");
      if (r.data?.[0]) await admin.from("parent_child_links").delete().eq("id", r.data[0].id);
      log({ case: "parent cannot link themselves to another child", ok: rows(r) === 0 });
      r = await p.rpc("submit_absence_notification", { _child_id: otherKid, _absence_date: sydneyToday(), _reason: "qa" });
      log({ case: "parent cannot report another child absent", ok: !!r.error, err: r.error?.message?.slice(0, 60) });
      r = await p.rpc("get_shared_observations", { _child_id: otherKid });
      log({ case: "parent cannot read another child's shared observations", ok: !!r.error || !(r.data ?? []).length });
    }
    const myKid = [...linked][0];
    if (myKid) {
      r = await p.from("children").update({ owner_user_id: T }).eq("id", myKid).select("id");
      log({ case: "parent cannot edit the child record directly (must request)", ok: rows(r) === 0 });
      r = await p.from("attendance_records").insert({ owner_user_id: T, child_id: myKid, date: sydneyToday(), status: "signed_out" }).select("id");
      if (r.data?.[0]) await admin.from("attendance_records").delete().eq("id", r.data[0].id);
      log({ case: "parent cannot write sign-in records", ok: rows(r) === 0 });
      r = await p.from("child_incident_reports").update({ owner_user_id: T }).eq("child_id", myKid).select("id");
      log({ case: "parent cannot edit incident reports", ok: rows(r) === 0 });
      r = await p.from("medication_administration_log").update({ owner_user_id: T }).eq("child_id", myKid).select("id");
      log({ case: "parent cannot edit the medication log", ok: rows(r) === 0 });
      r = await p.from("observations").update({ owner_user_id: T }).eq("child_id", myKid).select("id");
      log({ case: "parent cannot edit observations", ok: rows(r) === 0 });
      r = await p.from("wall_posts").insert({ educator_user_id: T, body: "qa", author_user_id: parent.uid }).select("id");
      if (r.data?.[0]) await admin.from("wall_posts").delete().eq("id", r.data[0].id);
      log({ case: "parent cannot post to the centre wall", ok: rows(r) === 0 });
    }
    r = await p.from("staff_memberships").select("user_id");
    log({ case: "parent cannot list staff", seen: rows(r), ok: rows(r) === 0 });
    r = await p.from("invoices").select("id, parent_user_id");
    log({ case: "parent sees only their own invoices", ok: (r.data ?? []).every((x) => x.parent_user_id === parent.uid) });
    r = await p.from("profiles").select("id");
    log({ case: "parent sees no other profiles", seen: rows(r), ok: (r.data ?? []).every((x) => x.id === parent.uid) });
  } finally {
    await admin.from("staff_memberships").update({ role: before.role, is_responsible_person: before.is_responsible_person, status: before.status }).eq("id", before.id);
    await admin.from("staff_attendance").delete().eq("owner_user_id", T).eq("user_id", staff.uid).eq("date", sydneyToday());
    console.log(`SUMMARY: ${pass} passed, ${fail} failed`);
  }
})().catch((e) => { console.error(e.message); process.exit(1); });

function VERBOSE_OK() { return false; }
