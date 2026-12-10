import { redirect } from "next/navigation";
import { awardWarnings, soloRoomPeriods } from "@/lib/awardRules";
import { getRooms } from "@/lib/supabase/rooms";
import { todayInCentre } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import { getMyStaffRole, getMyService, getStaffMembers } from "@/lib/supabase/staff";
import { addShift, deleteShift } from "./actions";
import { cardClass, inputClass, primaryButtonClass, errorBannerClass } from "@/lib/ui";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Staff Roster · DR. SparkPlay" };

// Dates are calendar days (YYYY-MM-DD) in the centre's time zone; the maths
// runs in UTC so the server's own zone (UTC on Vercel) can't shift them.
function addDays(base: string, days: number): string {
  const d = new Date(base + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function weekStart(offset = 0): string {
  const today = todayInCentre();
  const dow = new Date(today + "T00:00:00Z").getUTCDay(); // 0=Sun
  return addDays(today, -(dow === 0 ? 6 : dow - 1) + offset * 7);
}

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default async function StaffRosterPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; week?: string; notice?: string }>;
}) {
  const { error, week, notice } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) redirect("/onboarding");

  const myRole = await getMyStaffRole();
  const canEdit = myRole === "director" || myRole === "2ic";

  const weekOffset = week ? parseInt(week, 10) : 0;
  const monday = weekStart(weekOffset);
  const sunday = addDays(monday, 6);

  const service = await getMyService();
  const staffMembers = service ? await getStaffMembers(service.id) : [];
  const activeStaff = staffMembers.filter((m) => m.status === "active");

  const { data: shifts } = await supabase
    .from("staff_roster")
    .select("*")
    .eq("owner_user_id", ownerUserId)
    .gte("roster_date", monday)
    .lte("roster_date", sunday)
    .order("roster_date")
    .order("shift_start");

  const weekDates = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const { data: prevSunday } = await supabase.from("staff_roster").select("*").eq("owner_user_id", ownerUserId).eq("roster_date", addDays(monday, -1));
  const warnings = canEdit
    ? awardWarnings(shifts ?? [], {
        previousDayShifts: prevSunday ?? [],
        educationalLeaderIds: staffMembers.filter((m) => m.is_educational_leader && m.status === "active").map((m) => m.user_id),
      })
    : [];
  const solo = canEdit ? soloRoomPeriods(shifts ?? []) : [];

  const staffById = new Map(activeStaff.map((s) => [s.user_id, s.displayName]));
  const rooms = await getRooms();
  const roomById = new Map(rooms.map((r) => [r.id, r.name]));

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Staff Roster</h1>
          <p className="mt-1 text-sm text-ink/70">Plan and view staff shifts for the week.</p>
          {canEdit && (
            <a href="/staff/roster/record" className="mt-1 inline-block text-sm font-semibold text-coral-dark underline">
              Daily record of educators working with children (Reg 151) →
            </a>
          )}
        </div>
        <div className="flex gap-2">
          <a
            href={`/staff/roster?week=${weekOffset - 1}`}
            className="rounded-lg border border-ink/20 px-3 py-1.5 text-sm hover:bg-ink/5"
          >
            ← Prev
          </a>
          <a
            href="/staff/roster"
            className="rounded-lg border border-ink/20 px-3 py-1.5 text-sm hover:bg-ink/5"
          >
            Today
          </a>
          <a
            href={`/staff/roster?week=${weekOffset + 1}`}
            className="rounded-lg border border-ink/20 px-3 py-1.5 text-sm hover:bg-ink/5"
          >
            Next →
          </a>
        </div>
      </div>

      {notice && <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">{notice}</p>}

      {canEdit && (shifts ?? []).length > 0 && (
        <details className={cardClass + " p-4"} open={warnings.some((w) => w.level === "warn")}>
          <summary className="cursor-pointer text-sm font-semibold text-ink">
            Award check (Children&apos;s Services Award): {warnings.filter((w) => w.level === "warn").length} to fix, {warnings.filter((w) => w.level === "info").length} to check
          </summary>
          {warnings.length === 0 ? (
            <p className="mt-2 text-sm text-sage-dark">Nothing flagged for this week.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm">
              {warnings
                .sort((a, b) => (a.level === b.level ? (a.date ?? "").localeCompare(b.date ?? "") : a.level === "warn" ? -1 : 1))
                .map((w, i) => (
                  <li key={i} className={w.level === "warn" ? "text-coral-dark" : "text-ink/80"}>
                    <strong>{staffById.get(w.staffUserId) ?? "Staff"}</strong>
                    {w.date ? ` · ${new Date(w.date + "T00:00:00Z").toLocaleDateString("en-AU", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" })}` : " · this week"}: {w.text}{" "}
                    <span className="text-xs text-ink/60">({w.clause})</span>
                  </li>
                ))}
            </ul>
          )}
          <p className="mt-2 text-xs text-ink/60">
            Also: an unpaid 30–60 min meal break within every 5 hours worked, and paid 10-min rest breaks (cl 22.1–22.2). Changes with less than 7 days&apos; notice need the employee&apos;s agreement, recorded, or overtime applies (cl 21.7).
            A guide from the roster only, not payroll advice: check your award interpretation or payroll system.
          </p>
        </details>
      )}

      {canEdit && solo.length > 0 && (
        <details className={cardClass + " p-4"}>
          <summary className="cursor-pointer text-sm font-semibold text-ink">
            Four eyes: {solo.length} time{solo.length === 1 ? "" : "s"} an educator is rostered alone in a room
          </summary>
          <ul className="mt-2 space-y-1 text-sm text-ink/80">
            {solo.map((p, i) => (
              <li key={i}>
                {new Date(p.date + "T00:00:00Z").toLocaleDateString("en-AU", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" })} · {roomById.get(p.roomId) ?? "Room"} {p.from}–{p.to}: {staffById.get(p.staffUserId) ?? "Staff"} alone
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-ink/60">
            The Rapid Child Safety Review (2025) recommends at least two adults with children wherever possible. Where that can&apos;t happen
            (opening and closing, small rooms), plan sightlines to another room or a floater, and keep doors and windows clear.
          </p>
        </details>
      )}

      {/* Week grid */}
      <div className={cardClass + " p-4 overflow-x-auto"}>
        <p className="text-xs text-ink/70 mb-3">
          Week of {new Date(monday + "T00:00:00Z").toLocaleDateString("en-AU", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" })}
        </p>
        <div className="grid grid-cols-7 gap-1 min-w-[480px]">
          {DAY_LABELS.map((label, i) => {
            const date = weekDates[i];
            const today = todayInCentre();
            const isToday = date === today;
            const dayShifts = (shifts ?? []).filter((s) => s.roster_date === date);
            return (
              <div key={date} className={`rounded-xl p-2 ${isToday ? "bg-coral-light/40 border border-coral/30" : "bg-ink/5"}`}>
                <p className={`text-[10px] font-bold uppercase tracking-wide mb-1 ${isToday ? "text-coral-dark" : "text-ink/70"}`}>
                  {label}
                  <br />
                  <span className="normal-case font-normal">{Number(date.slice(8, 10))}</span>
                </p>
                {dayShifts.length === 0 ? (
                  <p className="text-[10px] text-ink/70">—</p>
                ) : (
                  <ul className="space-y-1">
                    {dayShifts.map((s) => (
                      <li key={s.id} className="rounded-lg bg-white px-1.5 py-1 text-[10px] leading-tight">
                        <p className="font-semibold text-ink truncate">{staffById.get(s.staff_user_id) ?? "Staff"}</p>
                        <p className="text-ink/70">{s.shift_start.slice(0, 5)}–{s.shift_end.slice(0, 5)}</p>
                        <p className={s.room_id ? "truncate text-ink/70" : "text-amber-800"}>{s.room_id ? roomById.get(s.room_id) ?? "Room" : "no room"}</p>
                        {canEdit && (
                          <form action={async () => { "use server"; await deleteShift(s.id); }}>
                            <button type="submit" aria-label="Remove shift" className="mt-0.5 inline-flex h-7 min-w-7 items-center justify-center rounded text-xs text-coral-dark hover:bg-coral-light">✕</button>
                          </form>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Add shift form */}
      {canEdit && (
        <div className={cardClass + " p-5"}>
          <h2 className="font-display text-base font-semibold text-ink mb-4">Add shift</h2>
          {error && <p className={`mb-3 ${errorBannerClass}`}>{error}</p>}
          <form action={async (fd: FormData) => { "use server"; const r = await addShift(fd); if (r.error) redirect(`/staff/roster?error=${encodeURIComponent(r.error)}`); if (r.notice) redirect(`/staff/roster?notice=${encodeURIComponent(r.notice)}`); }} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-ink/70 mb-1">Staff member</label>
                <select aria-label="Staff member" name="staff_user_id" required className={inputClass}>
                  <option value="">Select staff…</option>
                  {activeStaff.map((s) => (
                    <option key={s.user_id} value={s.user_id}>{s.displayName} ({s.role})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-ink/70 mb-1">Date</label>
                <input aria-label="Date" type="date" name="roster_date" required className={inputClass} />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink/70 mb-1">Start time</label>
                <input aria-label="Start time" type="time" name="shift_start" required className={inputClass} />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink/70 mb-1">End time</label>
                <input aria-label="End time" type="time" name="shift_end" required className={inputClass} />
              </div>
              <div className="col-span-2">
                <label className="block text-sm font-medium text-ink/70 mb-1">Room</label>
                <select aria-label="Room" name="room_id" className={inputClass}>
                  <option value="">Not in a room (office, kitchen, non-contact)</option>
                  {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
                <p className="mt-1 text-xs text-ink/70">Moving rooms part-way through the day? Add a second shift for the new room and times (Reg 151 record).</p>
              </div>
              <div className="col-span-2">
                <label className="block text-sm font-medium text-ink/70 mb-1">Notes (optional)</label>
                <input aria-label="Notes (optional)" type="text" name="notes" placeholder="e.g. Covering for leave" className={inputClass} />
              </div>
            </div>
            <button type="submit" className={primaryButtonClass}>Add shift</button>
          </form>
        </div>
      )}
    </div>
  );
}
