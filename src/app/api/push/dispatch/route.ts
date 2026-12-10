import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { pushText, safeHref, sendPushDetailed } from "@/lib/push";

// Called by the database (migration 0107) after a notification row is saved.
// No user session: it proves itself with the shared secret.
export async function POST(request: Request) {
  const secret = process.env.PUSH_DISPATCH_SECRET ?? "";
  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  const a = Buffer.from(given), b = Buffer.from(secret);
  if (!secret || a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const table = body?.table;
  const id = typeof body?.id === "string" ? body.id : "";
  if ((table !== "parent_notifications" && table !== "staff_notifications") || !/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  const admin = createAdminClient();
  const cols = "id, recipient_user_id, type, href, read_at";
  const { data: row } = table === "parent_notifications"
    ? await admin.from("parent_notifications").select(cols).eq("id", id).maybeSingle()
    : await admin.from("staff_notifications").select(cols).eq("id", id).maybeSingle();
  if (!row || row.read_at) return NextResponse.json({ sent: 0 });

  // The reply is only seen by the database (net._http_response), for checking deliveries.
  const result = await sendPushDetailed(row.recipient_user_id, {
    title: "DR. SparkPlay",
    body: pushText(table, row.type),
    url: safeHref(row.href, table),
    tag: `${table}:${row.id}`,
  });
  return NextResponse.json(result);
}
