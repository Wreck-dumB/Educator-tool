import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "@/lib/email";

// Daily (Vercel Cron, Bearer CRON_SECRET):
//  1. Families whose child's enrolment ended 14+ days ago lose portal access
//     (APP 11; the ABC Jan 2026 case of a parent keeping access 8 months).
//  2. Directors get one email listing regulator notifications that are
//     overdue or due within 24 hours.
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get("Authorization") !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json({ error: "Admin client not configured" }, { status: 503 });
  }

  const { data: revoked, error } = await admin.rpc("revoke_departed_family_access", { _grace_days: 14 });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const soon = new Date(Date.now() + 24 * 3600000).toISOString();
  const { data: due } = await admin
    .from("regulatory_notifications")
    .select("owner_user_id, title, due_at, restricted")
    .is("lodged_at", null)
    .lt("due_at", soon);
  const byOwner = new Map<string, { title: string; due_at: string }[]>();
  for (const n of due ?? []) {
    const list = byOwner.get(n.owner_user_id) ?? [];
    list.push({ title: n.restricted ? "Restricted notification" : n.title, due_at: n.due_at });
    byOwner.set(n.owner_user_id, list);
  }
  let emailed = 0;
  for (const [owner, items] of byOwner) {
    const { data: u } = await admin.auth.admin.getUserById(owner);
    if (!u.user?.email) continue;
    const rows = items
      .map((i) => `<li>${i.title.replace(/</g, "&lt;")} — due ${new Date(i.due_at).toLocaleString("en-AU", { timeZone: "Australia/Sydney" })}</li>`)
      .join("");
    try {
      await sendEmail({
        to: u.user.email,
        subject: "Regulator notifications due",
        html: `<p>These notifications are overdue or due within 24 hours:</p><ul>${rows}</ul><p>Open <strong>Safety &amp; Incidents → Regulator Notifications</strong> in DR. SparkPlay.</p>`,
      });
      emailed++;
    } catch (err) {
      console.error("compliance-cron email failed", err);
    }
  }
  return NextResponse.json({ ok: true, familyLinksRevoked: revoked, directorsEmailed: emailed });
}
