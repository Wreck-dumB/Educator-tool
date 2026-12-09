import type { Metadata } from "next";
import { requireStaffContext, fmtDate, fmtDateTime } from "@/lib/supabase/regulatory";
import { todayInCentre } from "@/lib/dates";
import { cardClass, inputClass, primaryButtonClass, errorBannerClass, successBannerClass } from "@/lib/ui";
import { addTrip, recordHeadcount } from "./actions";

export const metadata: Metadata = { title: "Transport · DR. SparkPlay" };

export default async function TransportPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const { error, ok } = await searchParams;
  const ctx = await requireStaffContext();
  const [{ data: trips }, { data: ras }] = await Promise.all([
    ctx.supabase.from("transport_trips").select("*").eq("owner_user_id", ctx.ownerUserId).order("trip_date", { ascending: false }).limit(60),
    ctx.supabase.from("risk_assessments").select("id, title").order("created_at", { ascending: false }).limit(50),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-3xl font-semibold text-coral-dark">Transporting children</h1>
      <p className="mt-1 text-sm text-ink/70">
        Regulations 102B–102F: when the service transports children (other than on an excursion) you need a risk
        assessment, written authorisation from each family (recorded on the child&apos;s contacts and permission
        slips), and a headcount when children get in and get out, done by an educator who is not the driver, with the
        whole vehicle checked empty afterwards.
      </p>
      {error && <p className={errorBannerClass}>{error}</p>}
      {ok && <p className={successBannerClass}>{ok}</p>}

      <details className={`mt-6 ${cardClass}`}>
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-ink">+ New trip</summary>
        <form action={addTrip} className="grid gap-3 border-t border-coral-light p-4 sm:grid-cols-2">
          <label className="text-xs text-ink/70">Date<input type="date" name="trip_date" defaultValue={todayInCentre()} required className={inputClass} /></label>
          <label className="text-xs text-ink/70">Purpose<input name="purpose" required placeholder="e.g. School pick-up run" className={inputClass} /></label>
          <label className="text-xs text-ink/70">Vehicle<input name="vehicle" required placeholder="e.g. Centre bus ABC123" className={inputClass} /></label>
          <label className="text-xs text-ink/70">Driver<input name="driver_name" required className={inputClass} /></label>
          <label className="text-xs text-ink/70">Number of children<input type="number" min="1" name="children_count" required className={inputClass} /></label>
          <label className="text-xs text-ink/70">Risk assessment
            <select name="risk_assessment_id" className={inputClass}>
              <option value="">— none linked —</option>
              {(ras ?? []).map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
            </select>
          </label>
          <label className="text-xs text-ink/70 sm:col-span-2">Notes<input name="notes" className={inputClass} /></label>
          <button className={`${primaryButtonClass} sm:col-span-2`}>Create trip</button>
        </form>
      </details>

      <div className="mt-6 space-y-3">
        {(trips ?? []).length === 0 && <p className={`p-4 text-sm text-ink/70 ${cardClass}`}>No trips recorded.</p>}
        {(trips ?? []).map((t) => {
          const stage = !t.departed_at ? "departure" : !t.arrived_at ? "arrival" : null;
          const mismatch =
            (t.departure_headcount !== null && t.departure_headcount !== t.children_count) ||
            (t.arrival_headcount !== null && t.arrival_headcount !== t.children_count);
          return (
            <div key={t.id} className={`${cardClass} p-4 text-sm ${mismatch || (t.arrived_at && !t.vehicle_checked_empty) ? "border-coral" : ""}`}>
              <p className="font-medium text-ink">{fmtDate(t.trip_date)} · {t.purpose}</p>
              <p className="text-xs text-ink/70">{t.vehicle} · driver {t.driver_name} · {t.children_count} children{t.risk_assessment_id ? " · risk assessment linked" : " · no risk assessment linked"}</p>
              <p className="mt-1 text-xs text-ink/70">
                Getting in: {t.departed_at ? `${t.departure_headcount} counted by ${t.departure_checked_by_name}, ${fmtDateTime(t.departed_at)}` : "not yet"}
                <br />
                Getting out: {t.arrived_at ? `${t.arrival_headcount} counted by ${t.arrival_checked_by_name}, ${fmtDateTime(t.arrived_at)}` : "not yet"}
                {t.arrived_at && (t.vehicle_checked_empty ? ` · vehicle checked empty by ${t.vehicle_checked_by_name}` : " · ⚠ vehicle NOT confirmed empty")}
              </p>
              {stage && (
                <form action={recordHeadcount} className="mt-2 flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={t.id} />
                  <input type="hidden" name="stage" value={stage} />
                  <span className="text-xs font-semibold text-ink">{stage === "departure" ? "Headcount getting in:" : "Headcount getting out:"}</span>
                  <input aria-label="Headcount" type="number" min="0" name="headcount" required className="w-20 rounded-lg border border-coral-light px-2 py-1" />
                  <input aria-label="Checked by" name="checked_by" defaultValue={ctx.myName} className="w-40 rounded-lg border border-coral-light px-2 py-1 text-xs" />
                  {stage === "arrival" && (
                    <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="vehicle_checked_empty" /> Whole vehicle checked empty</label>
                  )}
                  <button className="rounded-full bg-coral-dark px-3 py-1 text-xs font-semibold text-white">Save</button>
                </form>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
