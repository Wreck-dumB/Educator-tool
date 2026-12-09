import { allRows } from "@/lib/supabase/allRows";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import { getMyStaffRole } from "@/lib/supabase/staff";
import { csvRow, exportRangeTooLong, MAX_EXPORT_DAYS } from "@/lib/csv";

// Weekly CCS session data pack: every child-day with actual sign-in and
// sign-out times, absences and who delivered/collected — what the Director
// keys into the Provider Entry Point (session reports are due within 14 days
// after the end of each week). DR. SparkPlay is not a registered CCS
// software provider, so it cannot submit these itself.
const t = (iso: string | null) =>
  iso ? new Date(iso).toLocaleTimeString("en-AU", { timeZone: "Australia/Sydney", hour: "2-digit", minute: "2-digit", hour12: false }) : "";

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  const role = await getMyStaffRole();
  if (role !== "director" && role !== "2ic") return NextResponse.json({ error: "Director or 2IC only" }, { status: 403 });
  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) return NextResponse.json({ error: "No active service" }, { status: 403 });

  const url = new URL(request.url);
  const from = url.searchParams.get("from") ?? "";
  const to = url.searchParams.get("to") ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) {
    return NextResponse.json({ error: "from and to (YYYY-MM-DD) required" }, { status: 400 });
  }
  if (exportRangeTooLong(from, to)) {
    return NextResponse.json({ error: `Export at most ${MAX_EXPORT_DAYS} days at a time` }, { status: 400 });
  }

  const [{ data: rows }, { data: kids }] = await Promise.all([
    allRows((a, b) =>
      supabase
        .from("attendance_records")
        .select("child_id, date, status, signed_in_at, signed_out_at, signed_in_by, signed_out_by, notes")
        .eq("owner_user_id", ownerUserId)
        .gte("date", from)
        .lte("date", to)
        .order("date")
        .order("id")
        .range(a, b),
    ),
    supabase.from("children").select("id, first_name, date_of_birth, cwa_reference").eq("owner_user_id", ownerUserId),
  ]);
  const kid = new Map((kids ?? []).map((k) => [k.id, k]));
  const lines = [
    csvRow(["Child", "Date of birth", "Enrolment ID", "Date", "Status", "Signed in", "Dropped off by", "Signed out", "Collected by", "Hours", "Notes"]),
  ];
  for (const r of rows ?? []) {
    const k = kid.get(r.child_id);
    const hours =
      r.signed_in_at && r.signed_out_at
        ? ((new Date(r.signed_out_at).getTime() - new Date(r.signed_in_at).getTime()) / 3600000).toFixed(2)
        : "";
    lines.push(
      csvRow([
        k?.first_name,
        k?.date_of_birth,
        k?.cwa_reference,
        r.date,
        r.status === "absent" ? "Absent" : r.signed_out_at ? "Attended" : "Signed in (no sign-out)",
        t(r.signed_in_at),
        r.signed_in_by,
        t(r.signed_out_at),
        r.signed_out_by,
        hours,
        r.notes,
      ]),
    );
  }
  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="session-report-${from}-to-${to}.csv"`,
    },
  });
}
