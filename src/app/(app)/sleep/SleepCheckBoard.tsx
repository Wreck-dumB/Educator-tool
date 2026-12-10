"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { recordSleepChecks } from "./actions";

export interface SleepingChild {
  sleepId: string;
  childId: string;
  name: string;
  under12Months: boolean;
  /** ISO time of the last check, or of falling asleep if not checked yet. */
  sinceIso: string;
  checkedYet: boolean;
  lastPosition: string | null;
  lastCheckBy: string | null;
}

const POSITIONS = [
  { value: "back", label: "Back" },
  { value: "side", label: "Side" },
  { value: "tummy", label: "Tummy" },
  { value: "upright", label: "Upright" },
];

function minsSince(iso: string, now: number) {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
}

/**
 * "Sleeping now": every sleeping child in the room with a timer since their
 * last physical check. Amber when a check is nearly due, red when overdue.
 * One form records checks for everyone ticked, so an educator can walk the
 * sleep room and save once.
 */
export default function SleepCheckBoard({ children, intervalMinutes, back }: { children: SleepingChild[]; intervalMinutes: number; back: string }) {
  const router = useRouter();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 15000);
    // Pick up checks colleagues record on other devices.
    const refresh = setInterval(() => router.refresh(), 60000);
    return () => {
      clearInterval(tick);
      clearInterval(refresh);
    };
  }, [router]);

  const overdue = children.filter((c) => minsSince(c.sinceIso, now) >= intervalMinutes);

  useEffect(() => {
    const base = "Sleep Chart · DR. SparkPlay";
    document.title = overdue.length ? `⚠ ${overdue.length} sleep check${overdue.length === 1 ? "" : "s"} overdue · DR. SparkPlay` : base;
    return () => {
      document.title = base;
    };
  }, [overdue.length]);

  if (children.length === 0) return null;

  return (
    <section id="sleeping-now" className="mt-5 rounded-2xl border-2 border-sky-300 bg-sky-50 p-4" aria-labelledby="sleeping-now-h">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="sleeping-now-h" className="font-display text-lg font-semibold text-sky-900">
          Sleeping now ({children.length})
        </h2>
        <p className="text-xs text-sky-900/80">Physical check at least every {intervalMinutes} minutes: breathing, skin and lips, position.</p>
      </div>
      {overdue.length > 0 && (
        <p role="alert" className="mt-2 rounded-xl bg-coral-dark px-3 py-2 text-sm font-semibold text-white">
          Check overdue: {overdue.map((c) => c.name).join(", ")}
        </p>
      )}

      <form action={recordSleepChecks} className="mt-3 space-y-2">
        <input type="hidden" name="back" value={back} />
        {children.map((c) => {
          const mins = minsSince(c.sinceIso, now);
          const state = mins >= intervalMinutes ? "overdue" : mins >= intervalMinutes - 2 ? "due" : "ok";
          const ring = state === "overdue" ? "border-coral-dark bg-coral-light" : state === "due" ? "border-amber-400 bg-amber-50" : "border-sky-200 bg-white";
          return (
            <fieldset key={c.sleepId} className={`rounded-xl border-2 p-3 ${ring}`}>
              <input type="hidden" name="sleep_id" value={c.sleepId} />
              <legend className="sr-only">{c.name}</legend>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <label className="flex items-center gap-2 font-semibold text-ink">
                  <input type="checkbox" name={`include_${c.sleepId}`} defaultChecked className="h-5 w-5" />
                  {c.name}
                </label>
                <span className={`text-sm font-semibold tabular-nums ${state === "overdue" ? "text-coral-dark" : state === "due" ? "text-amber-800" : "text-sky-900"}`}>
                  {c.checkedYet ? `${mins} min since last check` : `asleep ${mins} min, not checked yet`}
                  {state === "overdue" ? " · OVERDUE" : state === "due" ? " · due now" : ""}
                </span>
                {c.lastCheckBy && <span className="text-xs text-ink/70">last by {c.lastCheckBy}</span>}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-ink/70">Position</span>
                {POSITIONS.map((p) => (
                  <label key={p.value} className="cursor-pointer">
                    <input type="radio" name={`position_${c.sleepId}`} value={p.value} defaultChecked={(c.lastPosition ?? "back") === p.value} className="peer sr-only" />
                    <span className="inline-block rounded-full border border-sky-300 bg-white px-3 py-1.5 text-sm peer-checked:border-sky-800 peer-checked:bg-sky-800 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-sky-600">
                      {p.label}
                    </span>
                  </label>
                ))}
              </div>
              {c.under12Months && (
                <p className="mt-1 text-xs text-ink/80">Under 12 months: settle on their back. If found on their tummy and not yet rolling both ways, gently roll them onto their back.</p>
              )}
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                <label className="flex items-center gap-2">
                  <input type="checkbox" name={`breathing_${c.sleepId}`} defaultChecked className="h-5 w-5" /> Breathing normally
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" name={`skin_${c.sleepId}`} defaultChecked className="h-5 w-5" /> Skin and lips normal colour
                </label>
              </div>
              <label className="mt-2 block text-xs text-ink/70">
                Note (optional)
                <input name={`note_${c.sleepId}`} maxLength={500} className="mt-0.5 block w-full rounded-lg border border-sky-200 bg-white px-2 py-1 text-sm" placeholder="e.g. face uncovered, moved blanket below shoulders" />
              </label>
            </fieldset>
          );
        })}
        <button type="submit" className="w-full rounded-full bg-sky-800 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-900">
          Save checks for ticked children
        </button>
        <p className="text-xs text-sky-900/80">The time saved is the time you press the button. Untick a child you didn&apos;t check this round.</p>
      </form>
    </section>
  );
}
