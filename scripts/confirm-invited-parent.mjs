// Until the domain + email sender are set up, sign-up confirmation emails
// never reach real families. This confirms a parent's account by hand, but
// ONLY if that email has a pending, unexpired invite from one of your centres
// (so it can't be used to confirm random sign-ups).
//
// Flow: invite the family on the child's page -> copy the invite link -> send
// it yourself (text/WhatsApp) -> they tap Sign up -> run:
//   node scripts/confirm-invited-parent.mjs parent@example.com
// -> they log in and accept the invite.

import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    console.error("Usage: node scripts/confirm-invited-parent.mjs parent@example.com");
    return 1;
  }
  const env = Object.fromEntries(
    readFileSync(new URL("../.env.local", import.meta.url), "utf8")
      .split(/\r?\n/)
      .filter((l) => /^[A-Z0-9_]+=/.test(l))
      .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
  );
  const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: invites, error: invErr } = await admin
    .from("child_invites")
    .select("id, status, expires_at, invited_email")
    .ilike("invited_email", email)
    .eq("status", "pending")
    .gt("expires_at", new Date().toISOString());
  if (invErr) throw invErr;
  if (!invites?.length) {
    console.error(`No pending invite for ${email}. Invite them from the child's page first.`);
    return 1;
  }

  let user = null;
  for (let page = 1; page < 50 && !user; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    user = data.users.find((u) => u.email?.toLowerCase() === email) ?? null;
    if (data.users.length < 200) break;
  }
  if (!user) {
    console.error(`${email} hasn't signed up yet. Ask them to open the invite link and tap Sign up, then run this again.`);
    return 1;
  }
  if (user.email_confirmed_at) {
    console.log(`${email} is already confirmed. They can log in and accept the invite.`);
    return 0;
  }
  const { error } = await admin.auth.admin.updateUserById(user.id, { email_confirm: true });
  if (error) throw error;
  console.log(`Confirmed ${email}. Tell them to open the invite link again and log in.`);
  return 0;
}

process.exitCode = await main();
