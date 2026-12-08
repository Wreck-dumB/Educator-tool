import type { Metadata } from "next";
import { requireStaffContext, fmtDate, addMonths } from "@/lib/supabase/regulatory";
import { todayInCentre } from "@/lib/dates";
import { cardClass, inputClass, primaryButtonClass, errorBannerClass, successBannerClass } from "@/lib/ui";
import { recordDrill, markProceduresReviewed } from "./actions";

export const metadata: Metadata = { title: "Emergency Drills · DR. SparkPlay" };

const TYPES: Record<string, string> = {
  evacuation: "Evacuation",
  lockdown: "Lockdown",
  shelter_in_place: "Shelter in place",
  other: "Other emergency",
};

export default async function DrillsPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const { error, ok } = await searchParams;
  const ctx = await requireStaffContext();
  const today = todayInCentre();
  const { data: drills } = await ctx.supabase
    .from("emergency_drills")
    .select("*")
    .eq("owner_user_id", ctx.ownerUserId)
    .order("drill_date", { ascending: false });
  const last = drills?.[0];
  // Reg 97: emergency and evacuation procedures rehearsed every 3 months.
  const nextDue = last ? addMonths(last.drill_date, 3) : null;
  const overdue = !last || (nextDue !== null && nextDue < today);
  const reviewedOn = ctx.service?.emergency_procedures_reviewed_on ?? null;
  const reviewDue = reviewedOn ? addMonths(reviewedOn, 12) : null;
  const floorPlan = ctx.service?.emergency_floor_plan_displayed_on ?? null;

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-3xl font-semibold text-coral-dark">Emergency drills</h1>
      <p className="mt-1 text-sm text-ink/70">
        Regulation 97: emergency and evacuation procedures must be rehearsed at least every 3 months with the staff,
        volunteers and children present, and each rehearsal documented. The emergency risk assessment is reviewed
        at least yearly and the floor plan and instructions displayed near each exit.
      </p>
      {error && <p className={errorBannerClass}>{error}</p>}
      {ok && <p className={successBannerClass}>{ok}</p>}

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className={`${cardClass} p-4 ${overdue ? "border-coral" : ""}`}>
          <p className="text-xs text-ink/70">Next drill due</p>
          <p className={`text-lg font-semibold ${overdue ? "text-coral-dark" : "text-ink"}`}>
            {last ? fmtDate(nextDue) : "Now — none recorded"}
          </p>
          {overdue && last && <p className="text-xs font-semibold text-coral-dark">Overdue</p>}
        </div>
        <div className={`${cardClass} p-4`}>
          <p className="text-xs text-ink/70">Procedures &amp; risk assessment reviewed</p>
          <p className={`text-lg font-semibold ${!reviewDue || reviewDue < today ? "text-coral-dark" : "text-ink"}`}>{fmtDate(reviewedOn)}</p>
          {ctx.isDirector && (
            <form action={markProceduresReviewed}>
              <input type="hidden" name="field" value="procedures" />
              <button className="text-xs font-semibold text-sage-dark hover:underline">Reviewed today</button>
            </form>
          )}
        </div>
        <div className={`${cardClass} p-4`}>
          <p className="text-xs text-ink/70">Floor plan displayed / checked</p>
          <p className={`text-lg font-semibold ${!floorPlan ? "text-coral-dark" : "text-ink"}`}>{fmtDate(floorPlan)}</p>
          {ctx.isDirector && (
            <form action={markProceduresReviewed}>
              <input type="hidden" name="field" value="floor_plan" />
              <button className="text-xs font-semibold text-sage-dark hover:underline">Checked today</button>
            </form>
          )}
        </div>
      </div>

      <details className={`mt-6 ${cardClass}`} open={overdue}>
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-ink">+ Record a drill</summary>
        <form action={recordDrill} className="grid gap-3 border-t border-coral-light p-4 sm:grid-cols-2">
          <label className="text-xs text-ink/70">Date<input type="date" name="drill_date" defaultValue={today} required className={inputClass} /></label>
          <label className="text-xs text-ink/70">Type
            <select name="drill_type" className={inputClass}>
              {Object.entries(TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label className="text-xs text-ink/70 sm:col-span-2">Scenario<input name="scenario" placeholder="e.g. Fire in the kitchen, evacuate to front car park" className={inputClass} /></label>
          <label className="text-xs text-ink/70">Start time<input type="time" name="start_time" className={inputClass} /></label>
          <label className="text-xs text-ink/70">Minutes to evacuate<input type="number" min="0" name="duration_minutes" className={inputClass} /></label>
          <label className="text-xs text-ink/70">Children present<input type="number" min="0" name="children_present" className={inputClass} /></label>
          <label className="text-xs text-ink/70">Staff and volunteers present<input type="number" min="0" name="staff_present" className={inputClass} /></label>
          <label className="text-xs text-ink/70">Everyone accounted for (roll checked)?
            <select name="all_accounted_for" className={inputClass}><option value="yes">Yes</option><option value="no">No</option></select>
          </label>
          <label className="text-xs text-ink/70">Led by<input name="conducted_by_name" defaultValue={ctx.myName} className={inputClass} /></label>
          <label className="text-xs text-ink/70 sm:col-span-2">What didn&apos;t go well<textarea name="issues" rows={2} className={inputClass} /></label>
          <label className="text-xs text-ink/70 sm:col-span-2">Improvements to make<textarea name="improvements" rows={2} className={inputClass} /></label>
          <button className={`${primaryButtonClass} sm:col-span-2`}>Save drill</button>
        </form>
      </details>

      <h2 className="mt-8 text-lg font-semibold text-ink">Drill history</h2>
      <div className="mt-2 space-y-2">
        {(drills ?? []).length === 0 && <p className="text-sm text-ink/70">No drills recorded yet.</p>}
        {(drills ?? []).map((d) => (
          <div key={d.id} className={`${cardClass} px-4 py-3 text-sm`}>
            <p className="font-medium text-ink">
              {fmtDate(d.drill_date)} · {TYPES[d.drill_type]}
              {d.duration_minutes !== null ? ` · ${d.duration_minutes} min` : ""}
              {!d.all_accounted_for && <span className="ml-2 rounded-full bg-coral-dark px-2 py-0.5 text-[10px] font-bold text-white">NOT ALL ACCOUNTED FOR</span>}
            </p>
            <p className="text-xs text-ink/70">
              {d.scenario ?? "No scenario recorded"} · {d.children_present ?? "?"} children, {d.staff_present ?? "?"} adults · led by {d.conducted_by_name}
            </p>
            {d.issues && <p className="text-xs text-ink/70">Issues: {d.issues}</p>}
            {d.improvements && <p className="text-xs text-ink/70">Improvements: {d.improvements}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
