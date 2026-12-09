/* eslint-disable react/no-children-prop */
import type { Metadata } from "next";
import { getChildren } from "@/lib/supabase/children";
import { getAttendanceForDate } from "@/lib/supabase/attendance";
import { getRooms, getRoomStaffCountsForDate } from "@/lib/supabase/rooms";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import { createClient } from "@/lib/supabase/server";
import { cardClass } from "@/lib/ui";
import AttendanceRegister from "./AttendanceRegister";
import PrintButton from "@/components/PrintButton";
import { todayInCentre } from "@/lib/dates";

export const metadata: Metadata = { title: "Roll Call · DR. SparkPlay" };

interface Props {
  searchParams: Promise<{ date?: string }>;
}

function todayLocal(): string {
  // The centre's date, not the server's (Vercel runs in UTC).
  return todayInCentre();
}

export default async function AttendancePage({ searchParams }: Props) {
  const { date: rawDate } = await searchParams;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate ?? "") ? rawDate! : todayLocal();

  const supabase = await createClient();
  const ownerUserId = await getMyServiceOwnerId();
  const [children, records, rooms, staffCounts, serviceRow] = await Promise.all([
    // Only what the register shows: no medical or family details sent to the browser.
    getChildren().then((cs) => cs.map(({ id, first_name, date_of_birth, room_id }) => ({ id, first_name, date_of_birth, room_id }))),
    getAttendanceForDate(date),
    getRooms(),
    getRoomStaffCountsForDate(date),
    ownerUserId
      ? supabase.from("services").select("jurisdiction").eq("director_user_id", ownerUserId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const jurisdiction = (serviceRow as { data: { jurisdiction: string | null } | null })?.data?.jurisdiction ?? "national";

  const isToday = date === todayLocal();

  return (
    <div className="mx-auto max-w-2xl">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-coral-dark">Roll Call</h1>
          <p className="mt-1 text-sm text-ink/70">
            Daily sign-in / sign-out register — who is on premises right now
          </p>
        </div>
        <PrintButton
          label="🖨 Print evacuation list"
          className="rounded-full border border-ink/20 px-4 py-1.5 text-sm font-medium text-ink/70 hover:bg-ink/5 print:hidden"
        />
      </div>

      {/* CCS weekly session data (Director keys it into the Provider Entry Point) */}
      <details className={`mt-4 p-4 text-sm ${cardClass} print:hidden`}>
        <summary className="cursor-pointer font-semibold text-ink">Weekly session report data (CCS)</summary>
        <p className="mt-1 text-xs text-ink/70">
          Session reports are due within 14 days after the end of each week. Download the week&apos;s sign-in and
          sign-out times and absences, then enter them in the Provider Entry Point or your CCS software.
        </p>
        <form action="/api/session-report-export" method="get" className="mt-2 flex flex-wrap items-end gap-2">
          <label className="text-xs text-ink/70">From<input type="date" name="from" required className="block rounded-lg border border-coral-light px-2 py-1" /></label>
          <label className="text-xs text-ink/70">To<input type="date" name="to" required className="block rounded-lg border border-coral-light px-2 py-1" /></label>
          <button className="rounded-full bg-coral-dark px-4 py-1.5 text-xs font-semibold text-white">Download CSV</button>
        </form>
      </details>

      {/* Date picker */}
      <div className={`mt-5 flex flex-wrap items-center gap-3 p-4 ${cardClass} print:hidden`}>
        <label htmlFor="roll-date" className="text-sm font-medium text-ink/70 shrink-0">
          Date
        </label>
        <form className="flex flex-1 items-center gap-2">
          <input
            id="roll-date"
            name="date"
            type="date"
            defaultValue={date}
            className="min-w-0 flex-1 rounded-xl border border-coral-light bg-white px-3 py-1.5 text-sm focus:border-coral focus:outline-none focus:ring-1 focus:ring-coral"
          />
          <button
            type="submit"
            className="rounded-full bg-coral-dark px-4 py-1.5 text-sm font-semibold text-white hover:bg-coral-deep"
          >
            Go
          </button>
        </form>
        {isToday && (
          <span className="shrink-0 rounded-full bg-sage-light px-2.5 py-0.5 text-xs font-semibold text-sage-dark">
            Today
          </span>
        )}
      </div>

      {/* Print header (hidden on screen) */}
      <div className="hidden print:block mt-4">
        <p className="text-sm text-ink/70">Date: {date}</p>
      </div>

      {/* Register */}
      <div className="mt-4">
        <AttendanceRegister children={children} records={records} rooms={rooms} staffCounts={staffCounts} date={date} jurisdiction={jurisdiction} />
      </div>

      <p className="mt-6 text-xs text-ink/70 print:hidden">
        Tip: click <strong>Sign In</strong> as each child arrives, <strong>Sign Out</strong> when they leave.
        Use <strong>Print evacuation list</strong> for drills — it shows only children currently on premises.
      </p>
    </div>
  );
}
