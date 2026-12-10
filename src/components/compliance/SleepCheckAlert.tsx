import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { sydneyToIso, todayInCentre } from "@/lib/dates";

/**
 * Dashboard warning when a sleeping child's physical check is overdue, so the
 * person in charge sees it even when nobody has the Sleep Chart open.
 * Rendered at page load (the Sleep Chart itself updates live).
 */
export default async function SleepCheckAlert({ ownerUserId }: { ownerUserId: string }) {
  const supabase = await createClient();
  const today = todayInCentre();
  const [{ data: sleeping }, { data: service }] = await Promise.all([
    supabase.from("daily_sleep").select("id, child_id, sleep_start").eq("owner_user_id", ownerUserId).eq("date", today).is("sleep_end", null),
    supabase.from("services").select("sleep_check_minutes").eq("director_user_id", ownerUserId).maybeSingle(),
  ]);
  if (!sleeping?.length) return null;
  const interval = service?.sleep_check_minutes ?? 10;
  const [{ data: checks }, { data: kids }] = await Promise.all([
    supabase.from("sleep_checks").select("sleep_id, checked_at").in("sleep_id", sleeping.map((s) => s.id)).order("checked_at", { ascending: false }),
    supabase.from("children").select("id, first_name").in("id", sleeping.map((s) => s.child_id)),
  ]);
  const last = new Map<string, string>();
  for (const c of checks ?? []) if (!last.has(c.sleep_id)) last.set(c.sleep_id, c.checked_at);
  const names = new Map((kids ?? []).map((k) => [k.id, k.first_name]));
  const now = Date.now();
  const overdue = sleeping
    .map((s) => ({ name: names.get(s.child_id) ?? "A child", mins: Math.floor((now - new Date(last.get(s.id) ?? sydneyToIso(today, s.sleep_start)).getTime()) / 60000) }))
    .filter((x) => x.mins >= interval);

  if (overdue.length === 0) {
    return (
      <p className="mb-4 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-2 text-sm text-sky-900">
        😴 {sleeping.length} asleep, sleep checks up to date.{" "}
        <Link href="/sleep#sleeping-now" className="font-semibold underline">Sleep Chart</Link>
      </p>
    );
  }
  return (
    <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-coral-dark px-4 py-3 text-white">
      <p className="font-semibold">
        Sleep check overdue: {overdue.map((o) => `${o.name} (${o.mins} min)`).join(", ")}
      </p>
      <Link href="/sleep#sleeping-now" className="rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-coral-dark">
        Check now →
      </Link>
    </div>
  );
}
