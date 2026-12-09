/**
 * Team access to families (migration 0086). Signs in through the public API
 * as the TEST centre's Staff, 2IC and Parent and checks:
 *  - Staff and 2IC (on shift) can see family links, so parents get notified
 *    when they act; Staff can see family conversations and reply.
 *  - Staff can post to the wall but not approve; 2IC can approve.
 *  - Staff cannot create family invites; 2IC can see invites.
 *  - Nobody (parent or staff) can rewrite a sent message.
 * Throwaway rows are tagged QA-AUTO and removed by qa-forms-cleanup.mjs.
 *
 * Needs Staff/2IC signed in for today's shift (qa-forms.script.js does it at
 * the kiosk) unless they are Responsible Persons.
 * Usage: node playwright/qa-team-family.mjs
 */
import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(fs.readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]));
const url = env.NEXT_PUBLIC_SUPABASE_URL, anon = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
let pass = 0, fail = 0;
const check = (name, ok, extra = "") => { ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"} ${name}${extra ? " :: " + extra : ""}`); };

async function login(role) {
  const c = createClient(url, anon, { auth: { persistSession: false } });
  const { data, error } = await c.auth.signInWithPassword({ email: `krondor2024+${role}@gmail.com`, password: env.TEST_LOGIN_PASSWORD });
  if (error) throw new Error(`${role}: ${error.message}`);
  return { c, id: data.user.id };
}

const staff = await login("staff");
const twoic = await login("2ic");
const parent = await login("parent");

const { data: links } = await staff.c.from("parent_child_links").select("id, child_id, educator_user_id");
check("staff sees family links (parents get notified)", (links ?? []).length > 0, `${(links ?? []).length} links`);
const { data: links2 } = await twoic.c.from("parent_child_links").select("id");
check("2IC sees family links", (links2 ?? []).length > 0);

const { data: convs } = await staff.c.from("conversations").select("id, parent_user_id");
check("staff sees family conversations", (convs ?? []).length > 0);
const conv = (convs ?? [])[0];
if (conv) {
  const { error: sendErr } = await staff.c.from("messages").insert({ conversation_id: conv.id, sender_user_id: staff.id, body: "QA-AUTO reply from staff" });
  check("staff can reply to a family", !sendErr, sendErr?.message);
  const { data: seen } = await parent.c.from("messages").select("id, body").eq("conversation_id", conv.id).eq("body", "QA-AUTO reply from staff");
  check("parent sees the staff reply", (seen ?? []).length > 0);
  const { data: pmsg, error: pErr } = await parent.c.from("messages").insert({ conversation_id: conv.id, sender_user_id: parent.id, body: "QA-AUTO hello from parent" }).select("id").single();
  check("parent can message the centre", !pErr, pErr?.message);
  const { error: editErr } = await parent.c.from("messages").update({ body: "QA-AUTO tampered" }).eq("body", "QA-AUTO reply from staff");
  check("parent cannot rewrite a centre message", !!editErr, editErr?.message);
  if (pmsg) {
    const { data: rd, error: readErr } = await staff.c.from("messages").update({ read_at: new Date().toISOString() }).eq("id", pmsg.id).select("id");
    check("staff can mark a family message read", !readErr && (rd ?? []).length === 1, readErr?.message);
    const { error: edit2 } = await staff.c.from("messages").update({ body: "QA-AUTO tampered" }).eq("id", pmsg.id);
    check("staff cannot rewrite a family message", !!edit2, edit2?.message);
  }
}

const owner = (links ?? [])[0]?.educator_user_id;
const { data: post, error: postErr } = await staff.c.from("wall_posts").insert({ educator_user_id: owner, author_user_id: staff.id, author_role: "educator", body: "QA-AUTO staff wall post", status: "approved", moderated_by: staff.id, moderated_at: new Date().toISOString() }).select("id").single();
check("staff can post to the wall", !postErr, postErr?.message);
const { data: ppost } = await parent.c.from("wall_posts").insert({ educator_user_id: owner, author_user_id: parent.id, author_role: "parent", body: "QA-AUTO parent wall post", status: "pending" }).select("id").single();
check("parent can submit a wall post", !!ppost);
if (ppost) {
  const { data: s1 } = await staff.c.from("wall_posts").update({ status: "approved" }).eq("id", ppost.id).select("id");
  check("staff cannot approve wall posts", (s1 ?? []).length === 0);
  const { data: s2 } = await twoic.c.from("wall_posts").update({ status: "approved", moderated_by: twoic.id }).eq("id", ppost.id).select("id");
  check("2IC can approve wall posts", (s2 ?? []).length === 1);
}
if (post) {
  const { data: d } = await staff.c.from("wall_posts").delete().eq("id", post.id).select("id");
  check("staff can delete their own wall post", (d ?? []).length === 1);
}

const kid = (links ?? [])[0]?.child_id;
const { error: invErr } = await staff.c.from("child_invites").insert({ child_id: kid, educator_user_id: owner, invited_email: "qa-auto@example.com" });
check("staff cannot invite families", !!invErr);
const { error: inv2 } = await twoic.c.from("child_invites").select("id").limit(1);
check("2IC can see family invites", !inv2, inv2?.message);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
