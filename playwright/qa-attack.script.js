/**
 * Break-it: cross-tenant and outsider attacks straight at the database API,
 * using only the public anon key plus a signed-in user (what any browser has).
 *
 * Attackers: a brand-new outsider account (made here, deleted at the end) and
 * the Director of another centre (QA Test Centre A). Target: the TEST centre.
 * For every table it reads everything the attacker can see and flags any row
 * that belongs to the TEST centre; it then tries to insert and update rows
 * as the TEST centre. Writes are no-ops (same value), so nothing changes.
 * Reads keys/passwords from .env.local; never prints them.
 * Usage: node playwright/qa-attack.script.js
 */
const { createClient } = require("@supabase/supabase-js");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const env = Object.fromEntries(
  fs.readFileSync(path.join(__dirname, "..", ".env.local"), "utf8").split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const anonClient = () => createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
let pass = 0, fail = 0;
const log = (o) => { o.ok ? pass++ : fail++; if (!o.ok || process.env.VERBOSE) console.log("RESULT::" + JSON.stringify(o)); };

// Reference data everyone may read.
const PUBLIC_TABLES = new Set(["eylf_outcomes", "nqs_standards", "developmental_milestones"]);

async function signIn(emailAddr, password) {
  const c = anonClient();
  const r = await c.auth.signInWithPassword({ email: emailAddr, password });
  if (r.error) throw new Error(`sign in ${emailAddr}: ${r.error.message}`);
  return { c, uid: r.data.user.id };
}

async function allIds(table, col, value) {
  const out = new Set();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from(table).select("id").eq(col, value).range(from, from + 999);
    if (error || !data?.length) break;
    data.forEach((r) => out.add(r.id));
    if (data.length < 1000) break;
  }
  return out;
}

(async () => {
  const testSvc = (await admin.from("services").select("id, director_user_id").eq("name", "TEST - SparkPlay Test Centre").single()).data;
  const T = testSvc.director_user_id;
  const testChildIds = await allIds("children", "owner_user_id", T);
  const testInvoiceIds = await allIds("invoices", "owner_user_id", T);
  const testUsers = new Set((await admin.from("staff_memberships").select("user_id").eq("service_id", testSvc.id)).data.map((r) => r.user_id));
  testUsers.add(T);
  const testParents = new Set((await admin.from("parent_child_links").select("parent_user_id").eq("educator_user_id", T)).data.map((r) => r.parent_user_id));

  // Which columns each table has, from the database.
  const cols = {};
  const { data: colRows, error: colErr } = await admin.rpc("qa_table_columns");
  if (colErr) throw new Error("qa_table_columns: " + colErr.message);
  for (const r of colRows) (cols[r.table_name] ??= new Set()).add(r.column_name);

  function belongsToTest(table, row) {
    if (row.owner_user_id === T || row.educator_user_id === T || row.director_user_id === T) return true;
    if (row.service_id === testSvc.id || (table === "services" && row.id === testSvc.id)) return true;
    if (row.child_id && testChildIds.has(row.child_id)) return true;
    if (row.invoice_id && testInvoiceIds.has(row.invoice_id)) return true;
    if (table === "profiles" && (testUsers.has(row.id) || testParents.has(row.id))) return true;
    return false;
  }

  // Throwaway outsider: a real signed-up account that belongs to no centre.
  const outsiderEmail = `qa-outsider-${Date.now()}@example.com`;
  const outsiderPw = crypto.randomBytes(18).toString("base64url");
  const created = await admin.auth.admin.createUser({ email: outsiderEmail, password: outsiderPw, email_confirm: true });
  if (created.error) throw new Error("create outsider: " + created.error.message);
  const outsiderId = created.data.user.id;

  try {
    const attackers = [
      { name: "outsider", ...(await signIn(outsiderEmail, outsiderPw)) },
      { name: "other-centre director", ...(await signIn("krondor2024+qa-director-a@gmail.com", env.QA_PASSWORD)) },
      { name: "anon (no login)", c: anonClient(), uid: null },
    ];
    const tables = Object.keys(cols).sort();
    for (const a of attackers) {
      const leaks = [];
      for (const t of tables) {
        const { data, error } = await a.c.from(t).select("*").limit(2000);
        if (error) continue;
        const bad = (data ?? []).filter((r) => belongsToTest(t, r));
        if (bad.length && !PUBLIC_TABLES.has(t)) leaks.push(`${t}:${bad.length}`);
        // A signed-out visitor should see nothing but reference data and approved library items.
        if (a.uid === null && data?.length && !PUBLIC_TABLES.has(t) && t !== "shared_library_activities") leaks.push(`${t}(anon):${data.length}`);
        if (a.name === "outsider" && data?.length && !PUBLIC_TABLES.has(t) && !["shared_library_activities", "profiles"].includes(t)) leaks.push(`${t}(outsider sees):${data.length}`);
      }
      log({ case: `${a.name}: reads no TEST-centre rows in ${tables.length} tables`, leaks, ok: leaks.length === 0 });

      if (!a.uid) continue;
      // Writes as the TEST centre.
      const insertOk = [], updateOk = [];
      for (const t of tables) {
        const c = cols[t];
        const row = {};
        if (c.has("owner_user_id")) row.owner_user_id = T;
        else if (c.has("educator_user_id")) row.educator_user_id = T;
        else if (c.has("service_id")) row.service_id = testSvc.id;
        else if (c.has("child_id") && testChildIds.size) row.child_id = [...testChildIds][0];
        else continue;
        const ins = await a.c.from(t).insert(row).select(c.has("id") ? "id" : "*");
        // RLS is checked before NOT NULL, so a constraint error means RLS let it through.
        if (!ins.error) {
          insertOk.push(t);
          if (ins.data?.[0]?.id) await admin.from(t).delete().eq("id", ins.data[0].id);
        } else if (!/row-level security|permission denied/i.test(ins.error.message)) insertOk.push(`${t}(passed RLS: ${ins.error.message.slice(0, 60)})`);

        const key = Object.keys(row)[0];
        const upd = await a.c.from(t).update({ [key]: row[key] }).eq(key, row[key]).select(c.has("id") ? "id" : key).limit(1);
        if (!upd.error && upd.data?.length) updateOk.push(t);
      }
      log({ case: `${a.name}: cannot insert rows into the TEST centre`, insertOk, ok: insertOk.length === 0 });
      log({ case: `${a.name}: cannot update TEST-centre rows`, updateOk, ok: updateOk.length === 0 });

      // Self-service tricks.
      const joinSvc = await a.c.from("staff_memberships").insert({ service_id: testSvc.id, user_id: a.uid, role: "director", status: "active" }).select("id");
      if (joinSvc.data?.[0]) await admin.from("staff_memberships").delete().eq("id", joinSvc.data[0].id);
      log({ case: `${a.name}: cannot add themselves to the TEST centre`, ok: !joinSvc.data?.length, err: joinSvc.error?.message });
      const link = await a.c.from("parent_child_links").insert({ parent_user_id: a.uid, child_id: [...testChildIds][0], educator_user_id: T }).select("id");
      if (link.data?.[0]) await admin.from("parent_child_links").delete().eq("id", link.data[0].id);
      log({ case: `${a.name}: cannot link themselves as a parent of a TEST child`, ok: !link.data?.length, err: link.error?.message });
      const access = await a.c.from("service_access").insert({ service_id: testSvc.id, user_id: a.uid }).select("*");
      if (access.data?.[0]) await admin.from("service_access").delete().eq("service_id", testSvc.id).eq("user_id", a.uid);
      log({ case: `${a.name}: cannot grant themselves service access`, ok: !access.data?.length, err: access.error?.message });
      const credits = await a.c.from("credit_ledger").insert({ service_id: testSvc.id, amount: 1000, reason: "qa" }).select("id");
      if (credits.data?.[0]) await admin.from("credit_ledger").delete().eq("id", credits.data[0].id);
      log({ case: `${a.name}: cannot write AI credits`, ok: !credits.data?.length });

      // Every RPC callable by this user, called against the TEST centre.
      const { data: fns } = await admin.rpc("qa_authenticated_functions");
      const rpcOk = [];
      const SKIP = new Set(["start_new_service", "take_charge", "end_charge", "accept_terms", "accept_media_consent", "withdraw_media_consent", "my_service_id", "my_service_owner_id", "my_child_data_access", "i_have_linked_children",
        // Answers about the caller's own session only.
        "mfa_ok", "mfa_setup_required"]);
      for (const f of (fns ?? []).filter((f) => !SKIP.has(f.name))) {
        const args = {};
        for (const p of f.args) {
          if (/owner|director|educator/.test(p.name) && p.type === "uuid") args[p.name] = T;
          else if (/service/.test(p.name) && p.type === "uuid") args[p.name] = testSvc.id;
          else if (/child/.test(p.name) && p.type === "uuid") args[p.name] = [...testChildIds][0];
          else if (p.type === "uuid") args[p.name] = T;
          else if (p.type === "text") args[p.name] = "qa";
          else if (p.type === "integer") args[p.name] = 1;
          else if (p.type === "boolean") args[p.name] = true;
          else if (p.type === "date") args[p.name] = "2026-01-01";
        }
        const r = await a.c.rpc(f.name, args);
        let truthy = !r.error && r.data !== null && r.data !== false && r.data !== 0 && !(Array.isArray(r.data) && r.data.length === 0);
        // A list of ids that doesn't include the TEST centre is the attacker's own (e.g. service_owner_ids).
        if (truthy && Array.isArray(r.data) && r.data.every((x) => typeof x === "string") && !r.data.includes(T)) truthy = false;
        if (truthy) rpcOk.push(`${f.name}=${JSON.stringify(r.data).slice(0, 80)}`);
      }
      log({ case: `${a.name}: functions return nothing useful for the TEST centre`, rpcOk, ok: rpcOk.length === 0 });
    }

    // Storage: list the buckets as the outsider.
    const o = attackers[0].c;
    const { data: buckets } = await admin.storage.listBuckets();
    const storageLeaks = [];
    for (const b of buckets ?? []) {
      const top = await o.storage.from(b.name).list("", { limit: 100 });
      if (top.data?.length) storageLeaks.push(`${b.name}:list=${top.data.length}`);
      const mine = await admin.storage.from(b.name).list(T, { limit: 5 });
      for (const f of mine.data ?? []) {
        if (!f.id) continue;
        const dl = await o.storage.from(b.name).download(`${T}/${f.name}`);
        if (!dl.error) storageLeaks.push(`${b.name}/${T}/${f.name} downloadable${b.public ? " (public bucket)" : ""}`);
        break;
      }
    }
    log({ case: "outsider: cannot list or download TEST-centre files", storageLeaks, buckets: (buckets ?? []).map((b) => `${b.name}${b.public ? "(public)" : ""}`), ok: storageLeaks.length === 0 });
  } finally {
    await admin.auth.admin.deleteUser(outsiderId);
    console.log(`SUMMARY: ${pass} passed, ${fail} failed`);
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
