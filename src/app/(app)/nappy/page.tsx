import type { Metadata } from "next";
import { getServiceStaff, requireStaffContext } from "@/lib/supabase/regulatory";
import { namesFor } from "@/lib/supabase/discussions";
import { getChildren } from "@/lib/supabase/children";
import { getRooms } from "@/lib/supabase/rooms";
import { RoomPicker, pickRoom } from "@/components/RoomPicker";
import { getNappyForDate } from "@/lib/supabase/dailyCare";
import { cardClass, inputClass, primaryButtonClass } from "@/lib/ui";
import { addNappyRecord, deleteNappyRecord } from "./actions";
import { todayInCentre } from "@/lib/dates";

export const metadata: Metadata = { title: "Nappy Chart · DR. SparkPlay" };

const NAPPY_TYPES = [
  { value: "wet", label: "Wet" },
  { value: "dirty", label: "Dirty" },
  { value: "both", label: "Wet + Dirty" },
  { value: "dry", label: "Dry" },
  { value: "na", label: "N/A" },
] as const;

function nappyBadgeClass(type: string) {
  const map: Record<string, string> = {
    wet: "bg-sage-light text-sage-dark",
    dirty: "bg-amber-light text-amber-dark",
    both: "bg-amber-light text-amber-dark",
    dry: "bg-ink/5 text-ink/70",
    na: "bg-ink/5 text-ink/70",
  };
  return map[type] ?? "bg-ink/5 text-ink/70";
}

function todayLocal() {
  return todayInCentre();
}

function nowTime() {
  return new Date().toTimeString().slice(0, 5);
}

export default async function NappyPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; room?: string }>;
}) {
  const { date: rawDate, room: roomParam } = await searchParams;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate ?? "") ? rawDate! : todayLocal();
  const isToday = date === todayLocal();

  const [allChildren, records, rooms] = await Promise.all([getChildren(), getNappyForDate(date), getRooms()]);
  const selectedRoom = pickRoom(rooms, roomParam);
  const children = selectedRoom ? allChildren.filter((c) => c.room_id === selectedRoom.id) : allChildren;

  const ctx = await requireStaffContext();
  const [staffList, changerNames] = await Promise.all([
    getServiceStaff(ctx.serviceId),
    namesFor(records.map((r) => r.changed_by).filter((x): x is string => !!x)),
  ]);
  const staffNames = staffList.map((s) => s.name).filter((n) => n && n !== "(no profile)");
  const byChild = new Map<string, typeof records>();
  for (const r of records) {
    const arr = byChild.get(r.child_id) ?? [];
    arr.push(r);
    byChild.set(r.child_id, arr);
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div>
        <h1 className="font-display text-3xl font-semibold text-coral-dark">Nappy Chart</h1>
        <p className="mt-1 text-sm text-ink/70">Record nappy changes for each child throughout the day.</p>
      </div>

      {/* Date picker */}
      <div className={`mt-5 flex flex-wrap items-center gap-3 p-4 ${cardClass} print:hidden`}>
        <label htmlFor="nappy-date" className="text-sm font-medium text-ink/70 shrink-0">Date</label>
        <form className="flex flex-1 items-center gap-2">
          {selectedRoom && <input type="hidden" name="room" value={selectedRoom.id} />}
          <input
            id="nappy-date"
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

      <RoomPicker path="/nappy" rooms={rooms} selectedRoomId={selectedRoom?.id ?? null} keep={{ date: isToday ? undefined : date }} />
      {selectedRoom && children.length === 0 && (
        <p className="mt-6 text-sm text-ink/70">No children in {selectedRoom.name}.</p>
      )}

      {allChildren.length === 0 && (
        <p className="mt-6 text-sm text-ink/70">Add children first to use the nappy chart.</p>
      )}

      <datalist id="nappy-staff">
        {staffNames.map((n) => <option key={n} value={n} />)}
      </datalist>
      <p className="mt-3 text-xs text-ink/70 print:hidden">
        Four eyes: where you can, change nappies where another adult can see you, and note who (Rapid Child Safety Review 2025). Your name is recorded automatically.
      </p>
      <div className="mt-4 space-y-4">
        {children.map((child) => {
          const childRecords = byChild.get(child.id) ?? [];
          const changeCount = childRecords.filter((r) => r.nappy_type !== "na").length;
          return (
            <div key={child.id} className={cardClass}>
              <div className="flex items-center justify-between border-b border-coral-light px-4 py-3">
                <h2 className="font-display font-semibold text-ink">{child.first_name}</h2>
                {changeCount > 0 && (
                  <span className="text-xs text-ink/70">{changeCount} change{changeCount !== 1 ? "s" : ""}</span>
                )}
              </div>

              {/* Existing records */}
              {childRecords.length > 0 && (
                <ul className="divide-y divide-coral-light/40">
                  {childRecords.map((r) => {
                    const typeInfo = NAPPY_TYPES.find((t) => t.value === r.nappy_type);
                    return (
                      <li key={r.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                        <span className="font-medium tabular-nums text-ink">{r.changed_at}</span>
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${nappyBadgeClass(r.nappy_type)}`}>
                          {typeInfo?.label ?? r.nappy_type}
                        </span>
                        <span className="text-xs text-ink/70" title="Changed by / other adult who could see (four eyes)">
                          {r.changed_by && changerNames.get(r.changed_by) ? changerNames.get(r.changed_by) : ""}
                          {r.second_adult ? ` · with ${r.second_adult}` : r.changed_by ? " · 1 adult" : ""}
                        </span>
                        {r.notes && <span className="ml-auto text-xs text-ink/70">{r.notes}</span>}
                        <form action={deleteNappyRecord}>
                          <input type="hidden" name="id" value={r.id} />
                          <input type="hidden" name="date" value={date} />
                          <button type="submit" className="inline-flex h-10 w-10 items-center justify-center rounded-full text-base text-ink/70 hover:bg-coral-light/50 hover:text-coral-dark" title="Remove" aria-label="Remove nappy entry">×</button>
                        </form>
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Add new record */}
              <form action={addNappyRecord} className="flex flex-wrap items-end gap-3 p-4 border-t border-coral-light/30">
                <input type="hidden" name="child_id" value={child.id} />
                <input type="hidden" name="date" value={date} />
                <div>
                  <label className="block text-xs font-medium text-ink/70">Time</label>
                  <input aria-label="Time"
                    type="time"
                    name="changed_at"
                    required
                    defaultValue={isToday ? nowTime() : ""}
                    suppressHydrationWarning
                    className={`${inputClass} w-32 py-1`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink/70">Type</label>
                  <select aria-label="Type" name="nappy_type" className={`${inputClass} py-1`}>
                    {NAPPY_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
                <div className="min-w-36">
                  <label className="block text-xs font-medium text-ink/70">Other adult in sight</label>
                  <input aria-label="Other adult in sight" type="text" name="second_adult" list="nappy-staff" maxLength={100} placeholder="optional" className={`${inputClass} py-1`} />
                </div>
                <div className="flex-1 min-w-28">
                  <label className="block text-xs font-medium text-ink/70">Notes</label>
                  <input aria-label="Notes" type="text" name="notes" placeholder="optional" className={`${inputClass} py-1`} />
                </div>
                <button type="submit" className={`${primaryButtonClass} py-1.5 shrink-0`}>
                  + Log
                </button>
              </form>
            </div>
          );
        })}
      </div>

      <p className="mt-6 text-xs text-ink/70 print:hidden">
        All changes are logged against today&apos;s date. Use the date picker above to view or backfill previous days.
      </p>
    </div>
  );
}
