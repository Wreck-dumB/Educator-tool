// Creates (or refreshes) "Dan's Trial Centre": a real, separate centre for
// trialling DR. SparkPlay with real families before the domain/email is set up.
//
// - Dan's own login (DAN_EMAIL) is a Director there, so he switches to it with
//   the centre switcher in the menu, no extra login needed.
// - services.director_user_id must be unique, so the centre is "held" by a
//   placeholder owner account (OWNER_EMAIL) nobody logs in to.
// - A sample parent "Casey" (CASEY_EMAIL, a Gmail "+" alias so mail lands in
//   Dan's inbox) is linked to a sample child so Dan can see the parent view.
//   Casey starts with the TEST_LOGIN_PASSWORD from .env.local; once created,
//   re-running never resets it (Dan changed it on 2026-12-22).
// - The sample child is "Finn" with every detail blank, so a real mum can fill
//   them in from the parent enrolment page as if he were enrolled.
//
// Safe to run again. Run: node scripts/setup-trial-centre.mjs

const DAN_EMAIL = "d.rust92@outlook.com";
const OWNER_EMAIL = "krondor2024+trialcentre@gmail.com";
const CASEY_EMAIL = "krondor2024+casey@gmail.com";
const CENTRE_NAME = "Dan's Trial Centre";

import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
);
const caseyPassword = env.TEST_LOGIN_PASSWORD;
if (!caseyPassword || caseyPassword.length < 8) {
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

async function ensureUser(email, first, last, password) {
  const existing = await findUser(email);
  if (existing) return existing.id; // never touch an existing login's password

  const created = must(
    await admin.auth.admin.createUser({
      email,
      // The placeholder owner gets a random password nobody knows.
      password: password ?? randomBytes(32).toString("base64url"),
      email_confirm: true,
      user_metadata: { first_name: first, last_name: last },
    }),
    `create ${email}`,
  );
  return created.user.id;
}

const now = new Date().toISOString();
const consent = { terms_accepted_at: now, terms_version: "1.0", media_consent_at: now, media_consent_version: "1.0" };

const dan = await findUser(DAN_EMAIL);
if (!dan) throw new Error(`No account for ${DAN_EMAIL}`);

const owner = await ensureUser(OWNER_EMAIL, "Trial", "Centre", null);
must(await admin.from("profiles").upsert({ id: owner, role: "educator", display_name: "Dan's Trial Centre (owner)", ...consent }), "owner profile");

const casey = await ensureUser(CASEY_EMAIL, "Casey", "", caseyPassword);
must(await admin.from("profiles").upsert({ id: casey, role: "parent", display_name: "Casey", ...consent }), "casey profile");

let service = must(await admin.from("services").select("id").eq("director_user_id", owner).maybeSingle(), "find service");
const fresh = !service;
if (!service) {
  service = must(
    await admin.from("services").insert({ director_user_id: owner, name: CENTRE_NAME, is_demo: false }).select("id").single(),
    "service",
  );
}
must(await admin.from("service_access").upsert({ service_id: service.id, status: "active", notes: "Dan's trial centre (scripts/setup-trial-centre.mjs)" }), "service_access");

for (const [userId, label] of [[owner, "owner"], [dan.id, "dan"]]) {
  const existing = must(
    await admin.from("staff_memberships").select("id").eq("service_id", service.id).eq("user_id", userId).maybeSingle(),
    `find membership ${label}`,
  );
  if (existing) must(await admin.from("staff_memberships").update({ role: "director", status: "active" }).eq("id", existing.id), `membership ${label}`);
  else must(await admin.from("staff_memberships").insert({ service_id: service.id, user_id: userId, role: "director" }), `membership ${label}`);
}

// Educators on Gmail aliases Dan owns. They start with TEST_LOGIN_PASSWORD;
// Dan changes each at /reset-password. Re-running never resets a password and
// never changes a role Dan has set on the Staff page.
const EDUCATORS = [
  { email: "krondor2024+bec@gmail.com", name: "Bec", role: "staff" },
  { email: "krondor2024+lil@gmail.com", name: "Lil", role: "staff" },
  { email: "krondor2024+chelle@gmail.com", name: "Chelle", role: "staff" },
  // Holiday trial on their own laptops (added 2026-12-23).
  { email: "krondor2024+claire@gmail.com", name: "Claire", role: "director" },
  { email: "krondor2024+amber@gmail.com", name: "Amber", role: "director" },
  { email: "krondor2024+courtney@gmail.com", name: "Courtney", role: "2ic" },
];
for (const ed of EDUCATORS) {
  const id = await ensureUser(ed.email, ed.name, "", caseyPassword);
  const { data: prof } = await admin.from("profiles").select("id").eq("id", id).maybeSingle();
  if (!prof) must(await admin.from("profiles").insert({ id, role: "educator", display_name: ed.name, ...consent }), `profile ${ed.name}`);
  const existing = must(
    await admin.from("staff_memberships").select("id").eq("service_id", service.id).eq("user_id", id).maybeSingle(),
    `find membership ${ed.name}`,
  );
  if (!existing) must(await admin.from("staff_memberships").insert({ service_id: service.id, user_id: id, role: ed.role }), `membership ${ed.name}`);
}

if (fresh) {
  const room = must(
    await admin.from("rooms").insert({ owner_user_id: owner, name: "Main Room", sort_order: 0 }).select("id").single(),
    "room",
  );
  const child = must(
    await admin.from("children").insert({
      owner_user_id: owner,
      first_name: "Finn",
      room_id: room.id,
    }).select("id").single(),
    "child",
  );
  const link = must(
    await admin.from("parent_child_links").insert({ parent_user_id: casey, child_id: child.id, educator_user_id: owner }).select("id").single(),
    "parent link",
  );
  must(
    await admin.from("conversations").insert({ parent_child_link_id: link.id, educator_user_id: owner, parent_user_id: casey, child_id: child.id }),
    "conversation",
  );
}

// Land Dan in the trial centre next time he opens the app (he can switch back).
must(await admin.from("profiles").update({ working_service_id: service.id }).eq("id", dan.id), "working centre");

console.log(`${fresh ? "Created" : "Refreshed"} "${CENTRE_NAME}" (service ${service.id}).`);
console.log(`  Director: ${DAN_EMAIL} (switch centres from the menu)`);
console.log(`  Parent:   Casey — ${CASEY_EMAIL}, linked to Finn`);
console.log(`  Staff: ${EDUCATORS.map((e) => `${e.name} (${e.role}) — ${e.email}`).join(", ")}`);
