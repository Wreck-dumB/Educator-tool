// Creates (or refreshes) a separate "TEST" centre with one login per access
// level, so Dan can see the app as a Director, 2IC, regular Staff member and
// Parent. Safe to run again: existing test users are reused and their
// password is reset to TEST_LOGIN_PASSWORD.
//
// Setup: add one line to .env.local (choose your own password, 8+ chars):
//   TEST_LOGIN_PASSWORD=...
// Run:   node scripts/create-test-logins.mjs
//
// Logins (all Gmail "+" aliases, so any email lands in the main inbox):
const BASE = "krondor2024";
const LOGINS = [
  { key: "director", email: `${BASE}+director@gmail.com`, name: "Test Director", kind: "staff", role: "director" },
  { key: "2ic", email: `${BASE}+2ic@gmail.com`, name: "Test 2IC", kind: "staff", role: "2ic" },
  { key: "staff", email: `${BASE}+staff@gmail.com`, name: "Test Staff", kind: "staff", role: "staff" },
  { key: "parent", email: `${BASE}+parent@gmail.com`, name: "Test Parent", kind: "parent" },
];
const CENTRE_NAME = "TEST - SparkPlay Test Centre";

import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);
const password = env.TEST_LOGIN_PASSWORD;
if (!password || password.length < 8) {
  console.error("Add TEST_LOGIN_PASSWORD=<8+ characters> to .env.local first.");
  process.exit(1);
}
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function must(res, what) {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data;
}

async function findUser(email) {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (hit) return hit;
    if (data.users.length < 200) return null;
  }
  return null;
}

async function ensureUser(login) {
  const existing = await findUser(login.email);
  if (existing) {
    must(await admin.auth.admin.updateUserById(existing.id, { password, email_confirm: true }), `update ${login.key}`);
    return existing.id;
  }
  const [first, last] = login.name.split(" ");
  const created = must(
    await admin.auth.admin.createUser({
      email: login.email,
      password,
      email_confirm: true,
      user_metadata: { first_name: first, last_name: last },
    }),
    `create ${login.key}`,
  );
  return created.user.id;
}

const now = new Date().toISOString();
const ids = {};
for (const login of LOGINS) {
  ids[login.key] = await ensureUser(login);
  must(
    await admin.from("profiles").upsert({
      id: ids[login.key],
      role: login.kind === "parent" ? "parent" : "educator",
      display_name: login.name,
      terms_accepted_at: now,
      terms_version: "1.0",
      media_consent_at: now,
      media_consent_version: "1.0",
    }),
    `profile ${login.key}`,
  );
}

const director = ids.director;
let service = must(
  await admin.from("services").select("id").eq("director_user_id", director).maybeSingle(),
  "find service",
);
const fresh = !service;
if (!service) {
  service = must(
    await admin.from("services").insert({ director_user_id: director, name: CENTRE_NAME, is_demo: false }).select("id").single(),
    "service",
  );
}
// Never let the test centre fall behind a lapsed trial.
must(await admin.from("service_access").upsert({ service_id: service.id, status: "active", notes: "Test logins (scripts/create-test-logins.mjs)" }), "service_access");

for (const login of LOGINS.filter((l) => l.kind === "staff")) {
  const existing = must(
    await admin.from("staff_memberships").select("id").eq("service_id", service.id).eq("user_id", ids[login.key]).maybeSingle(),
    `find membership ${login.key}`,
  );
  if (existing) {
    must(await admin.from("staff_memberships").update({ role: login.role, status: "active" }).eq("id", existing.id), `membership ${login.key}`);
  } else {
    must(await admin.from("staff_memberships").insert({ service_id: service.id, user_id: ids[login.key], role: login.role }), `membership ${login.key}`);
  }
}

if (fresh) {
  const rooms = must(
    await admin.from("rooms").insert([
      { owner_user_id: director, name: "Nursery", sort_order: 0 },
      { owner_user_id: director, name: "Kindy", sort_order: 1 },
    ]).select("id, name"),
    "rooms",
  );
  const room = Object.fromEntries(rooms.map((r) => [r.name, r.id]));
  const kids = must(
    await admin.from("children").insert([
      { owner_user_id: director, first_name: "Ruby", date_of_birth: "2023-03-12", current_interests: "Water play, animal sounds", room_id: room.Nursery },
      { owner_user_id: director, first_name: "Kai", date_of_birth: "2021-07-04", current_interests: "Building blocks, dinosaurs", room_id: room.Kindy },
      { owner_user_id: director, first_name: "Amara", date_of_birth: "2020-11-19", current_interests: "Drawing, storytime", room_id: room.Kindy },
    ]).select("id, first_name"),
    "children",
  );
  const kai = kids.find((k) => k.first_name === "Kai").id;
  const link = must(
    await admin.from("parent_child_links").insert({ parent_user_id: ids.parent, child_id: kai, educator_user_id: director }).select("id").single(),
    "parent link",
  );
  // A real invite acceptance opens a message thread too (accept_child_invite).
  must(
    await admin.from("conversations").insert({ parent_child_link_id: link.id, educator_user_id: director, parent_user_id: ids.parent, child_id: kai }),
    "parent conversation",
  );
  // One sent SparkPlay at Home idea so the parent home screen has a card to try.
  must(
    await admin.from("home_learning_ideas").insert({
      owner_user_id: director,
      child_id: kai,
      room_id: room.Kindy,
      status: "sent",
      title: "Dinosaur Block Kingdom",
      why_this_idea: "Your child has been loving building with blocks and playing with dinosaurs, so this brings the two together.",
      materials: ["Building blocks", "Toy dinosaurs", "A cushion or towel"],
      steps: ["Build a home for the dinosaurs together.", "Ask which dinosaur lives where and why.", "Knock it down and build it again a new way."],
      conversation_starters: ["What does this dinosaur need?", "How tall can we make it?"],
      eylf_codes: [],
      created_by: director,
      sent_by: director,
      sent_at: now,
    }),
    "sample idea",
  );
}

console.log(`${fresh ? "Created" : "Refreshed"} "${CENTRE_NAME}". Log in at https://sparkplay-lyart.vercel.app/login with:`);
for (const l of LOGINS) console.log(`  ${l.key.padEnd(8)} ${l.email}`);
console.log("Password: the TEST_LOGIN_PASSWORD in .env.local. The parent is linked to Kai.");
