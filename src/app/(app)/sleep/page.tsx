import type { Metadata } from "next";
import { getChildren } from "@/lib/supabase/children";
import { getRooms } from "@/lib/supabase/rooms";
import { RoomPicker, pickRoom } from "@/components/RoomPicker";
import { getSleepForDate } from "@/lib/supabase/dailyCare";
import { cardClass, errorBannerClass, inputClass, primaryButtonClass } from "@/lib/ui";
import { addSleepRecord, updateSleepEnd, deleteSleepRecord, setSleepCheckInterval } from "./actions";
import SleepCheckBoard, { type SleepingChild } from "./SleepCheckBoard";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import { getMyStaffRole } from "@/lib/supabase/staff";
import { namesFor } from "@/lib/supabase/discussions";
import { successBannerClass } from "@/lib/ui";
import Link from "next/link";
import { sleepRiskDue } from "@/lib/sleepRisk";

const POSITION_LABEL: Record<string, string> = { back: "Back", side: "Side", tummy: "Tummy", upright: "Upright" };

function initials(name: string | undefined) {
  if (!name) return "?";
  return name.split(/\s+/).filter(Boolean).map((w) => w[0]!.toUpperCase()).join("").slice(0, 3);
}
import { todayInCentre, sydneyToIso } from "@/lib/dates";

export const metadata: Metadata = { title: "Sleep Chart · DR. SparkPlay" };

function todayLocal() {
  return todayInCentre();
}

export default async function SleepPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; error?: string; room?: string; checked?: string; concern?: string }>;
}) {
  const { date: rawDate, error, room: roomParam, checked, concern } = await searchParams;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate ?? "") ? rawDate! : todayLocal();
  const isToday = date === todayLocal();

  const [allChildren, records, rooms] = await Promise.all([getChildren(), getSleepForDate(date), getRooms()]);
  const selectedRoom = pickRoom(rooms, roomParam);
  const children = selectedRoom ? allChildren.filter((c) => c.room_id === selectedRoom.id) : allChildren;

  const supabase = await createClient();
  const ownerUserId = await getMyServiceOwnerId();
  const [{ data: service }, { data: checks }, role] = await Promise.all([
    supabase.from("services").select("sleep_check_minutes").eq("director_user_id", ownerUserId ?? "").maybeSingle(),
    records.length
      ? supabase.from("sleep_checks").select("*").in("sleep_id", records.map((r) => r.id)).order("checked_at", { ascending: false })
      : Promise.resolve({ data: [] as import("@/lib/types/database.types").Database["public"]["Tables"]["sleep_checks"]["Row"][] }),
    getMyStaffRole(),
  ]);
  const intervalMinutes = service?.sleep_check_minutes ?? 10;
  const { data: lastRisk } = await supabase.from("sleep_risk_assessments").select("assessed_on").eq("owner_user_id", ownerUserId ?? "").order("assessed_on", { ascending: false }).limit(1).maybeSingle();
  const riskStatus = sleepRiskDue(lastRisk?.assessed_on ?? null, todayLocal());
  const checksBySleep = new Map<string, NonNullable<typeof checks>>();
  for (const c of checks ?? []) {
    const arr = checksBySleep.get(c.sleep_id) ?? [];
    arr.push(c);
    checksBySleep.set(c.sleep_id, arr);
  }
  const checkerNames = await namesFor((checks ?? []).map((c) => c.checked_by));
  const childById = new Map(allChildren.map((c) => [c.id, c]));
  const visibleIds = new Set(children.map((c) => c.id));
  const sleeping: SleepingChild[] = isToday
    ? records
        .filter((r) => !r.sleep_end && visibleIds.has(r.child_id))
        .map((r) => {
          const child = childById.get(r.child_id);
          const last = checksBySleep.get(r.id)?.[0];
          const dob = child?.date_of_birth ? new Date(child.date_of_birth) : null;
          const under12 = !!dob && Date.now() - dob.getTime() < 365.25 * 86400000;
          return {
            sleepId: r.id,
            childId: r.child_id,
            name: child?.first_name ?? "Child",
            under12Months: under12,
            sinceIso: last ? last.checked_at : sydneyToIso(date, r.sleep_start),
            checkedYet: !!last,
            lastPosition: last?.position ?? null,
            lastCheckBy: last ? checkerNames.get(last.checked_by) ?? null : null,
          };
        })
    : [];
  const concernNames = (concern ?? "").split(",").filter(Boolean).map((id) => childById.get(id)?.first_name ?? "a child");
  const backPath = `/sleep${selectedRoom ? `?room=${selectedRoom.id}` : ""}`;

  const byChild = new Map<string, typeof records>();
  for (const r of records) {
    const arr = byChild.get(r.child_id) ?? [];
    arr.push(r);
    byChild.set(r.child_id, arr);
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div>
        <h1 className="font-display text-3xl font-semibold text-coral-dark">Sleep Chart</h1>
        <p className="mt-1 text-sm text-ink/70">Record sleep and rest periods for each child.</p>
      </div>
      {error && <p role="alert" className={errorBannerClass}>{error}</p>}
      {concernNames.length > 0 && (
        <div role="alert" className="mt-4 rounded-2xl border-2 border-coral-dark bg-coral-light p-4 text-sm text-coral-dark">
          <p className="text-base font-bold">Act now: {concernNames.join(", ")}</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            <li>Go to the child and check their airway, breathing and responsiveness. Try to wake them.</li>
            <li>If they are not breathing normally or are unresponsive: call 000 and start CPR. Follow your emergency procedure.</li>
            <li>Tell the Responsible Person straight away, then record what happened in an incident report.</li>
          </ul>
        </div>
      )}
      {checked && !concernNames.length && (
        <p className={successBannerClass}>{checked} sleep check{checked === "1" ? "" : "s"} recorded.</p>
      )}

      {/* Date picker */}
      <div className={`mt-5 flex flex-wrap items-center gap-3 p-4 ${cardClass} print:hidden`}>
        <label htmlFor="sleep-date" className="text-sm font-medium text-ink/70 shrink-0">Date</label>
        <form className="flex flex-1 items-center gap-2">
          {selectedRoom && <input type="hidden" name="room" value={selectedRoom.id} />}
          <input
            id="sleep-date"
            name="date"
            type="date"
            defaultValue={date}
            className="min-w-0 flex-1 rounded-xl border border-coral-light bg-white px-3 py-1.5 text-sm focus:border-coral focus:outline-none focus:ring-1 focus:ring-coral"
          />
          <button type="submit" className="rounded-full bg-coral-dark px-4 py-1.5 text-sm font-semibold text-white hover:bg-coral-deep">
            Go
          </button>
        </form>
        {isToday && (
          <span className="shrink-0 rounded-full bg-sage-light px-2.5 py-0.5 text-xs font-semibold text-sage-dark">Today</span>
        )}
      </div>

      <RoomPicker path="/sleep" rooms={rooms} selectedRoomId={selectedRoom?.id ?? null} keep={{ date: isToday ? undefined : date }} />

      <p className={`mt-4 rounded-xl px-3 py-2 text-sm print:hidden ${riskStatus.overdue ? "bg-coral-light font-semibold text-coral-dark" : riskStatus.due ? "bg-amber-50 text-amber-900" : "text-ink/70"}`}>
        {riskStatus.nextDue === null
          ? "No sleep and rest risk assessment recorded (Reg 84C, required yearly). "
          : riskStatus.overdue
            ? "Sleep and rest risk assessment is overdue (Reg 84C). "
            : riskStatus.due
              ? `Sleep and rest risk assessment due by ${riskStatus.nextDue}. `
              : "Sleep and rest risk assessment is up to date. "}
        <Link href="/sleep/risk-assessment" className="underline">Risk assessment</Link>
      </p>

      <SleepCheckBoard children={sleeping} intervalMinutes={intervalMinutes} back={backPath} />
      {isToday && sleeping.length === 0 && records.length > 0 && (
        <p className="mt-4 text-xs text-ink/70">No one is asleep right now. When you add a sleep without an end time, the check board appears here.</p>
      )}
      {selectedRoom && children.length === 0 && (
        <p className="mt-6 text-sm text-ink/70">No children in {selectedRoom.name}.</p>
      )}

      {allChildren.length === 0 && (
        <p className="mt-6 text-sm text-ink/70">Add children first to use the sleep chart.</p>
      )}

      {role === "director" && (
        <details className="mt-4 text-sm print:hidden">
          <summary className="cursor-pointer text-xs font-medium text-ink/70">Sleep check interval: every {intervalMinutes} minutes (change)</summary>
          <form action={setSleepCheckInterval} className="mt-2 flex items-end gap-2">
            <label className="text-xs text-ink/70">
              Check every
              <select name="minutes" defaultValue={intervalMinutes} className={`${inputClass} w-28 py-1`}>
                {[3, 5, 7, 10].map((m) => <option key={m} value={m}>{m} minutes</option>)}
              </select>
            </label>
            <button className="rounded-full bg-coral-dark px-4 py-1.5 text-xs font-semibold text-white">Save</button>
          </form>
          <p className="mt-1 text-xs text-ink/70">NSW guidance and Red Nose: at least every 10 minutes, more often for children with risk factors (your sleep and rest risk assessment, Reg 84C).</p>
        </details>
      )}

      <div className="mt-4 space-y-4">
        {children.map((child) => {
          const childRecords = byChild.get(child.id) ?? [];
          return (
            <div key={child.id} className={cardClass}>
              <div className="border-b border-coral-light px-4 py-3">
                <h2 className="font-display font-semibold text-ink">{child.first_name}</h2>
              </div>

              {/* Existing records */}
              {childRecords.length > 0 && (
                <ul className="divide-y divide-coral-light/50">
                  {childRecords.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm">
                      <span className="font-medium tabular-nums text-ink">{r.sleep_start}</span>
                      <span className="text-ink/70">→</span>
                      {r.sleep_end ? (
                        <span className="tabular-nums text-ink/70">{r.sleep_end}</span>
                      ) : (
                        <form action={updateSleepEnd} className="flex items-center gap-1.5">
                          <input type="hidden" name="id" value={r.id} />
                          <input type="hidden" name="date" value={date} />
                          <input aria-label="Sleep end"
                            type="time"
                            name="sleep_end"
                            className="rounded border border-coral-light px-2 py-0.5 text-xs"
                          />
                          <button type="submit" className="text-xs font-medium text-sage-dark hover:underline">
                            Wake
                          </button>
                        </form>
                      )}
                      {r.notes && <span className="ml-auto text-xs text-ink/70">{r.notes}</span>}
                      {(checksBySleep.get(r.id)?.length ?? 0) > 0 && (
                        <details className="basis-full">
                          <summary className="cursor-pointer text-xs font-medium text-sky-900">
                            {checksBySleep.get(r.id)!.length} sleep check{checksBySleep.get(r.id)!.length === 1 ? "" : "s"}
                          </summary>
                          <table className="mt-1 w-full text-xs">
                            <thead>
                              <tr className="text-left text-ink/70">
                                <th className="py-0.5 font-medium">Time</th>
                                <th className="font-medium">Position</th>
                                <th className="font-medium">Breathing</th>
                                <th className="font-medium">Skin/lips</th>
                                <th className="font-medium">By</th>
                                <th className="font-medium">Note</th>
                              </tr>
                            </thead>
                            <tbody>
                              {[...checksBySleep.get(r.id)!].reverse().map((c) => (
                                <tr key={c.id} className={!c.breathing_ok || !c.skin_ok ? "font-semibold text-coral-dark" : ""}>
                                  <td className="py-0.5 tabular-nums">{new Date(c.checked_at).toLocaleTimeString("en-AU", { timeZone: "Australia/Sydney", hour: "2-digit", minute: "2-digit" })}</td>
                                  <td>{POSITION_LABEL[c.position] ?? c.position}</td>
                                  <td>{c.breathing_ok ? "✓" : "✗ concern"}</td>
                                  <td>{c.skin_ok ? "✓" : "✗ concern"}</td>
                                  <td title={checkerNames.get(c.checked_by) ?? ""}>{initials(checkerNames.get(c.checked_by))}</td>
                                  <td>{c.note ?? ""}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </details>
                      )}
                      <form action={deleteSleepRecord}>
                        <input type="hidden" name="id" value={r.id} />
                        <input type="hidden" name="date" value={date} />
                        <button type="submit" className="inline-flex h-10 w-10 items-center justify-center rounded-full text-base text-ink/70 hover:bg-coral-light/50 hover:text-coral-dark" title="Remove" aria-label="Remove sleep entry">×</button>
                      </form>
                    </li>
                  ))}
                </ul>
              )}

              {/* Add new record */}
              <form action={addSleepRecord} className="flex flex-wrap items-end gap-3 p-4">
                <input type="hidden" name="child_id" value={child.id} />
                <input type="hidden" name="date" value={date} />
                <div>
                  <label className="block text-xs font-medium text-ink/70">Sleep start</label>
                  <input aria-label="Sleep start" type="time" name="sleep_start" required className={`${inputClass} w-32 py-1`} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink/70">Sleep end (optional)</label>
                  <input aria-label="Sleep end (optional)" type="time" name="sleep_end" className={`${inputClass} w-32 py-1`} />
                </div>
                <div className="flex-1 min-w-32">
                  <label className="block text-xs font-medium text-ink/70">Notes</label>
                  <input aria-label="Notes" type="text" name="notes" placeholder="e.g. settled quickly" className={`${inputClass} py-1`} />
                </div>
                <button type="submit" className={`${primaryButtonClass} py-1.5 shrink-0`}>
                  + Add
                </button>
              </form>
            </div>
          );
        })}
      </div>
    </div>
  );
}
