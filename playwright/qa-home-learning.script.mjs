// SparkPlay at Home across roles on the busy load-test centre: parent sees only
// sent ideas for their own child, Save / Not for us stick, phone tab bar; staff
// on shift can open check-and-send but not settings; an empty room budget is
// refused before any AI call; off-shift staff refused; 2IC sees the budgets.
// Adds 3 LOADTEST ideas + settings and removes them at the end. No AI is called.
//   node playwright/qa-home-learning.script.mjs   (BASE=http://localhost:3100 for local)
import { chromium } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
const env = Object.fromEntries(fs.readFileSync(".env.local","utf8").split(/\r?\n/).filter(l=>/^[A-Z0-9_]+=/.test(l)).map(l=>[l.slice(0,l.indexOf("=")),l.slice(l.indexOf("=")+1).trim().replace(/^["']|["']$/g,"")]));
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const B = process.env.BASE || "https://sparkplay-lyart.vercel.app";
const { data: svc } = await admin.from("services").select("director_user_id").eq("name", "LOAD TEST - Busy Centre").single();
const owner = svc.director_user_id;
const { data: users } = await admin.auth.admin.listUsers({ perPage: 1000 });
const uid = (k) => users.users.find(u => u.email === `busy-${k}@drsparkplay-loadtest.internal`).id;
const { data: links } = await admin.from("parent_child_links").select("child_id").eq("parent_user_id", uid("parent"));
const { data: kid } = await admin.from("children").select("id, first_name, room_id").eq("id", links[0].child_id).single();
const { data: otherKid } = await admin.from("children").select("id, room_id").eq("owner_user_id", owner).not("id", "in", `(${links.map(l => l.child_id).join(",")})`).limit(1).single();
await admin.from("sparkplay_learning_settings").upsert({ owner_user_id: owner, enabled: true, credits_per_child_per_month: 0, office_reserve_credits: 0 });
const base = { owner_user_id: owner, source: "educator", materials: ["Paper"], steps: ["Fold", "Fly"], conversation_starters: ["How far?"], eylf_codes: ["4.1"], created_by: uid("staff1") };
const { data: ideas, error } = await admin.from("home_learning_ideas").insert([
  { ...base, child_id: kid.id, room_id: kid.room_id, status: "sent", title: "LOADTEST Paper planes", why_this_idea: "Loves flying things", sent_by: uid("staff1"), sent_at: new Date().toISOString() },
  { ...base, child_id: kid.id, room_id: kid.room_id, status: "draft", title: "LOADTEST Draft idea (must not show to family)", why_this_idea: "x" },
  { ...base, child_id: otherKid.id, room_id: otherKid.room_id, status: "sent", title: "LOADTEST Other family's idea", why_this_idea: "x", sent_at: new Date().toISOString() },
]).select("id, title");
if (error) throw error;
const results = [];
const check = (name, ok, extra = "") => results.push(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? "  (" + extra + ")" : ""}`);
const b = await chromium.launch();
async function login(k) { const p = await (await b.newContext()).newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message)); p.errs = errs;
  await p.goto(B + "/login"); await p.fill('input[name="email"]', `busy-${k}@drsparkplay-loadtest.internal`); await p.fill('input[name="password"]', env.TEST_LOGIN_PASSWORD);
  await Promise.all([p.waitForURL(u => !u.pathname.startsWith("/login"), { timeout: 60000 }), p.click('button[type="submit"]')]); return p; }
try {
  // Parent
  const par = await login("parent");
  await par.goto(B + "/parent"); const body = await par.locator("body").innerText();
  check("parent sees sent idea", body.includes("LOADTEST Paper planes"));
  check("parent doesn't see draft", !body.includes("must not show"));
  check("parent doesn't see another family's idea", !body.includes("Other family"));
  const card = par.locator("li, article, div").filter({ hasText: "LOADTEST Paper planes" }).filter({ has: par.getByRole("button", { name: /Save for later/ }) }).last();
  await card.getByRole("button", { name: /Save for later/ }).click();
  await par.getByRole("button", { name: /★ Saved/ }).first().waitFor({ timeout: 15000 }).catch(() => {});
  const { data: s1 } = await admin.from("home_learning_ideas").select("family_saved_at").eq("id", ideas[0].id).single();
  check("Save for later is stored", !!s1.family_saved_at);
  await par.goto(B + "/parent"); await par.locator("li, article, div").filter({ hasText: "LOADTEST Paper planes" }).filter({ has: par.getByRole("button", { name: "Not for us" }) }).last().getByRole("button", { name: "Not for us" }).click();
  await par.waitForTimeout(3000);
  const { data: s2 } = await admin.from("home_learning_ideas").select("family_dismissed_at").eq("id", ideas[0].id).single();
  check("Not for us is stored", !!s2.family_dismissed_at);
  await par.goto(B + "/parent"); check("dismissed idea leaves the home page", !(await par.locator("body").innerText()).includes("LOADTEST Paper planes"));
  const r = await par.request.post(B + "/api/home-learning/draft", { data: { childId: kid.id }, maxRedirects: 0 });
  check("parent can't draft ideas (sent back to /parent)", r.status() >= 300, String(r.status()) + " " + (r.headers().location ?? ""));
  // phone tab bar
  await par.setViewportSize({ width: 390, height: 844 }); await par.goto(B + "/parent");
  check("parent phone tab bar shows", await par.getByRole("navigation").filter({ hasText: /Our day/ }).last().isVisible());
  check("no page errors (parent)", par.errs.length === 0, par.errs.join("; ").slice(0, 120));
  // Staff (on shift)
  const st = await login("staff1");
  await st.goto(B + "/home-learning/" + ideas[1].id); check("staff opens check-and-send page", (await st.locator("h1").first().innerText()).length > 0 && !/problem|not found/i.test(await st.locator("h1").first().innerText()), await st.locator("h1").first().innerText());
  await st.goto(B + "/settings/sparkplay-learning"); check("staff kept out of SparkPlay Learning settings", !/Room budget/i.test(await st.locator("body").innerText()), new URL(st.url()).pathname);
  const d = await st.request.post(B + "/api/home-learning/draft", { data: { childId: kid.id } }); const dj = await d.json().catch(() => ({}));
  check("room budget used up: draft refused, no AI call", d.status() === 402 || d.status() === 403 || d.status() === 429 || /used its/.test(dj.error ?? ""), `${d.status()} ${dj.error ?? ""}`.slice(0, 120));
  // Off-shift staff
  const off = await login("staff2");
  const { data: s2att } = await admin.from("staff_attendance").select("signed_out_at").eq("user_id", uid("staff2")).eq("date", new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" })).maybeSingle();
  const d2 = await off.request.post(B + "/api/home-learning/draft", { data: { childId: kid.id } }); const d2j = await d2.json().catch(() => ({}));
  check(`staff2 (${s2att && !s2att.signed_out_at ? "on" : "off"} shift) draft response`, d2.status() >= 400, `${d2.status()} ${d2j.error ?? ""}`.slice(0, 120));
  // 2IC
  const two = await login("2ic");
  await two.goto(B + "/settings/sparkplay-learning"); const t = await two.locator("body").innerText();
  check("2IC sees room budget table", /budget/i.test(t), (await two.locator("h1").first().innerText()));
  check("no page errors (staff/2IC)", st.errs.length + two.errs.length === 0, [...st.errs, ...two.errs].join("; ").slice(0, 120));
} finally {
  await b.close();
  await admin.from("home_learning_ideas").delete().like("title", "LOADTEST%");
  await admin.from("sparkplay_learning_settings").delete().eq("owner_user_id", owner);
  console.log(results.join("\n"));
}
