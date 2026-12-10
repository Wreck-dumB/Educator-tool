import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireStaffContext, getServiceStaff } from "@/lib/supabase/regulatory";
import { getRooms } from "@/lib/supabase/rooms";
import { todayInCentre } from "@/lib/dates";
import { cardClass } from "@/lib/ui";
import PrintButton from "@/components/PrintButton";
import { soloRoomPeriods } from "@/lib/awardRules";

export const metadata: Metadata = { title: "Educators working with children (Reg 151) · DR. SparkPlay" };

const timeFmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleTimeString("en-AU", { timeZone: "Australia/Sydney", hour: "2-digit", minute: "2-digit", hour12: false }) : "—";

/** Shows only the last 4 characters unless the full number was asked for. */
function mask(n: string | null | undefined, full: boolean) {
  if (!n) return null;
  if (full || n.length <= 4) return n;
  return "•••• " + n.slice(-4);
}

/**
 * Reg 151 record of educators working directly with children: name, WWCC
 * number, the room (group of children) and the times. NSW guidance from
 * 24 Apr 2026: a detailed roster meets this if it has room and times; record
 * changes during the day but not every brief transition.
 */
export default async function Reg151RecordPage({ searchParams }: { searchParams: Promise<{ date?: string; full?: string }> }) {
  const { date: rawDate, full } = await searchParams;
  const ctx = await requireStaffContext();
  if (!ctx.isManager) redirect("/staff/roster");
  const today = todayInCentre();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate ?? "") ? rawDate! : today;
  const showFull = full === "1";

  const [staff, rooms, { data: shifts }, { data: attendance }, { data: wwcc }] = await Promise.all([
    getServiceStaff(ctx.serviceId, true),
    getRooms(),
    ctx.supabase.from("staff_roster").select("*").eq("owner_user_id", ctx.ownerUserId).eq("roster_date", date).order("shift_start"),
    ctx.supabase.from("staff_attendance").select("user_id, signed_in_at, signed_out_at").eq("owner_user_id", ctx.ownerUserId).eq("date", date).order("signed_in_at"),
    ctx.supabase.from("staff_compliance").select("staff_user_id, reference_number, expiry_date, verified_at").eq("owner_user_id", ctx.ownerUserId).eq("compliance_type", "wwcc"),
  ]);
  const nameOf = new Map(staff.map((s) => [s.user_id, s.name]));
  const roomOf = new Map(rooms.map((r) => [r.id, r.name]));
  // Most recent WWCC per person (latest expiry).
  const wwccOf = new Map<string, { reference_number: string | null; expiry_date: string | null; verified_at: string | null }>();
  for (const w of wwcc ?? []) {
    const prev = wwccOf.get(w.staff_user_id);
    if (!prev || (w.expiry_date ?? "") > (prev.expiry_date ?? "")) wwccOf.set(w.staff_user_id, w);
  }
  const signIns = new Map<string, { in: string | null; out: string | null }[]>();
  for (const a of attendance ?? []) {
    const arr = signIns.get(a.user_id) ?? [];
    arr.push({ in: a.signed_in_at, out: a.signed_out_at });
    signIns.set(a.user_id, arr);
  }
  const rostered = new Set((shifts ?? []).map((s) => s.staff_user_id));
  const unrostered = [...signIns.keys()].filter((u) => !rostered.has(u));
  const noRoom = (shifts ?? []).filter((s) => !s.room_id).length;
  const solo = soloRoomPeriods(shifts ?? []);
  const noWwcc = [...rostered].filter((u) => !wwccOf.get(u)?.reference_number);

  const prevDay = new Date(new Date(date + "T00:00:00Z").getTime() - 86400000).toISOString().slice(0, 10);
  const nextDay = new Date(new Date(date + "T00:00:00Z").getTime() + 86400000).toISOString().slice(0, 10);
  const longDate = new Date(date + "T00:00:00Z").toLocaleDateString("en-AU", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const q = (d: string, f = showFull) => `/staff/roster/record?date=${d}${f ? "&full=1" : ""}`;

  return (
    <div className="mx-auto max-w-4xl">
      <p className="text-sm print:hidden"><Link href="/staff/roster" className="text-coral-dark underline">← Staff Roster</Link></p>
      <h1 className="mt-1 font-display text-2xl font-bold text-ink print:text-black">Educators working directly with children</h1>
      <p className="mt-1 text-sm text-ink/70 print:text-black">
        {ctx.service?.display_name || ctx.service?.name} · {longDate} · Record kept under Reg 151 (room and times, NSW from 24 Apr 2026)
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm print:hidden">
        <Link href={q(prevDay)} className="rounded-lg border border-ink/20 px-3 py-1.5 hover:bg-ink/5">← Prev day</Link>
        <Link href={q(today)} className="rounded-lg border border-ink/20 px-3 py-1.5 hover:bg-ink/5">Today</Link>
        <Link href={q(nextDay)} className="rounded-lg border border-ink/20 px-3 py-1.5 hover:bg-ink/5">Next day →</Link>
        <form className="flex items-center gap-2">
          <input type="date" name="date" defaultValue={date} aria-label="Date" className="rounded-lg border border-ink/20 px-2 py-1" />
          {showFull && <input type="hidden" name="full" value="1" />}
          <button className="rounded-lg border border-ink/20 px-3 py-1.5 hover:bg-ink/5">Go</button>
        </form>
        <Link href={q(date, !showFull)} className="text-coral-dark underline">{showFull ? "Hide full WWCC numbers" : "Show full WWCC numbers (e.g. for an authorised officer)"}</Link>
        <PrintButton />
      </div>

      {(noRoom > 0 || unrostered.length > 0 || noWwcc.length > 0 || solo.length > 0) && (
        <ul className="mt-3 space-y-1 rounded-xl bg-amber-50 px-4 py-2 text-sm text-amber-900 print:hidden" role="note">
          {noRoom > 0 && <li>{noRoom} shift{noRoom === 1 ? " has" : "s have"} no room. If they were with children, add the room on the roster.</li>}
          {unrostered.length > 0 && <li>Signed in but not rostered: {unrostered.map((u) => nameOf.get(u) ?? "Staff").join(", ")}. Add their room and times on the roster.</li>}
          {solo.map((p, i) => <li key={i}>Four eyes: {nameOf.get(p.staffUserId) ?? "Staff"} alone in {roomOf.get(p.roomId) ?? "a room"} {p.from}–{p.to}.</li>)}
          {noWwcc.length > 0 && <li>No WWCC number on file: {noWwcc.map((u) => nameOf.get(u) ?? "Staff").join(", ")} (Compliance).</li>}
        </ul>
      )}

      <div className={`mt-4 overflow-x-auto ${cardClass} print:border-0 print:shadow-none`}>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-coral-light text-left text-xs text-ink/70 print:text-black">
              <th className="px-3 py-2 font-semibold">Educator</th>
              <th className="px-3 py-2 font-semibold">WWCC number</th>
              <th className="px-3 py-2 font-semibold">Room / group of children</th>
              <th className="px-3 py-2 font-semibold">Rostered</th>
              <th className="px-3 py-2 font-semibold">Signed in – out</th>
              <th className="px-3 py-2 font-semibold">Notes</th>
            </tr>
          </thead>
          <tbody>
            {(shifts ?? []).length === 0 && unrostered.length === 0 && (
              <tr><td colSpan={6} className="px-3 py-4 text-ink/70">No shifts rostered or sign-ins on this day.</td></tr>
            )}
            {(shifts ?? []).map((s) => {
              const w = wwccOf.get(s.staff_user_id);
              const ins = signIns.get(s.staff_user_id) ?? [];
              return (
                <tr key={s.id} className="border-b border-coral-light/50 align-top">
                  <td className="px-3 py-2 font-medium text-ink">{nameOf.get(s.staff_user_id) ?? "Former staff"}</td>
                  <td className="px-3 py-2 tabular-nums">
                    {mask(w?.reference_number, showFull) ?? <span className="text-coral-dark">none on file</span>}
                    {w?.expiry_date && <span className="block text-xs text-ink/70">exp {w.expiry_date}</span>}
                  </td>
                  <td className="px-3 py-2">{s.room_id ? roomOf.get(s.room_id) ?? "Room" : <span className="text-amber-800">No room</span>}</td>
                  <td className="px-3 py-2 tabular-nums">{s.shift_start.slice(0, 5)}–{s.shift_end.slice(0, 5)}</td>
                  <td className="px-3 py-2 tabular-nums">{ins.length ? ins.map((i, k) => <span key={k} className="block">{timeFmt(i.in)}–{timeFmt(i.out)}</span>) : <span className="text-ink/70">not signed in</span>}</td>
                  <td className="px-3 py-2 text-xs text-ink/80">{s.notes ?? ""}</td>
                </tr>
              );
            })}
            {unrostered.map((u) => {
              const w = wwccOf.get(u);
              return (
                <tr key={u} className="border-b border-coral-light/50 bg-amber-50/60 align-top">
                  <td className="px-3 py-2 font-medium text-ink">{nameOf.get(u) ?? "Staff"}</td>
                  <td className="px-3 py-2 tabular-nums">{mask(w?.reference_number, showFull) ?? <span className="text-coral-dark">none on file</span>}</td>
                  <td className="px-3 py-2 text-amber-800">Not rostered</td>
                  <td className="px-3 py-2">—</td>
                  <td className="px-3 py-2 tabular-nums">{(signIns.get(u) ?? []).map((i, k) => <span key={k} className="block">{timeFmt(i.in)}–{timeFmt(i.out)}</span>)}</td>
                  <td className="px-3 py-2" />
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-ink/70 print:text-black">
        Room moves during the day are recorded as separate roster lines. Brief transitions (e.g. a few minutes covering a break) don&apos;t need their own line.
        Printed {new Date().toLocaleString("en-AU", { timeZone: "Australia/Sydney" })}.
      </p>
    </div>
  );
}
