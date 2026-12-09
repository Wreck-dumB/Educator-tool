import { createClient } from "@/lib/supabase/server";
import { fmtDate, fmtDateTime } from "@/lib/supabase/regulatory";
import { todayInCentre } from "@/lib/dates";
import { cardClass, inputClass, primaryButtonClass } from "@/lib/ui";
import { markWorkerRegisterUpdated, addRegulatorNotice, endRegulatorNotice } from "./regulatory-actions";
import type { StaffMemberWithName } from "@/lib/supabase/staff";

const NOTICE_LABELS: Record<string, string> = {
  suspension: "Suspension (must not work)",
  prohibition: "Prohibition notice (must not work)",
  supervision_required: "Must be supervised",
  training_required: "Must complete training",
  other: "Other condition",
};

// Server-rendered per request, so "now" is the request time.
const requestTime = () => Date.now();

export default async function StaffRegulatoryPanels({
  ownerUserId,
  members,
  registerUpdatedAt,
  isDirector,
}: {
  ownerUserId: string;
  members: StaffMemberWithName[];
  registerUpdatedAt: string | null;
  isDirector: boolean;
}) {
  const supabase = await createClient();
  const today = todayInCentre();
  const { data: notices } = await supabase
    .from("staff_regulator_notices")
    .select("*")
    .eq("owner_user_id", ownerUserId)
    .order("issued_on", { ascending: false });
  const nameOf = new Map(members.map((m) => [m.user_id, m.displayName]));

  // Regs 154A–154B: the National Early Childhood Worker Register must be
  // updated within 14 days of someone starting, leaving or changing role.
  const since = registerUpdatedAt ? new Date(registerUpdatedAt).getTime() : 0;
  const changes = members
    .flatMap((m) => [
      { name: m.displayName, what: "started", at: m.created_at },
      ...(m.removed_at ? [{ name: m.displayName, what: "left", at: m.removed_at }] : []),
    ])
    .filter((c) => new Date(c.at).getTime() > since)
    .map((c) => ({ ...c, due: new Date(new Date(c.at).getTime() + 14 * 86400000) }))
    .sort((a, b) => a.due.getTime() - b.due.getTime());

  return (
    <>
      <div className={`mt-6 ${cardClass}`}>
        <div className="border-b border-coral-light px-4 py-3">
          <h2 className="font-display text-sm font-semibold text-ink">National Early Childhood Worker Register</h2>
          <p className="mt-1 text-xs text-ink/70">
            Update the register (via the NQA IT System) within 14 days of anyone starting, leaving or changing role.
            Have ready: name, date of birth, WWCC number, start date, role, direct or agency, probation, child
            protection and child safety training, first aid, anaphylaxis and asthma training.
          </p>
        </div>
        <div className="px-4 py-3 text-sm">
          <p className="text-ink/70">Last confirmed updated: {registerUpdatedAt ? fmtDateTime(registerUpdatedAt) : "never"}</p>
          {changes.length === 0 ? (
            <p className="mt-1 text-sage-dark">✅ No staff changes since then.</p>
          ) : (
            <ul className="mt-2 space-y-1">
              {changes.map((c, i) => {
                const overdue = c.due.getTime() < requestTime();
                return (
                  <li key={i} className={overdue ? "font-semibold text-coral-dark" : "text-amber-800"}>
                    {c.name} {c.what} {fmtDate(c.at)} — update by {fmtDate(c.due.toISOString())}{overdue ? " (overdue)" : ""}
                  </li>
                );
              })}
            </ul>
          )}
          {isDirector && changes.length > 0 && (
            <form action={markWorkerRegisterUpdated} className="mt-3">
              <button className="rounded-full border-2 border-sage px-3 py-1 text-xs font-semibold text-sage-dark hover:bg-sage-light">
                I&apos;ve updated the register
              </button>
            </form>
          )}
        </div>
      </div>

      {isDirector && (
        <div className={`mt-6 ${cardClass}`}>
          <div className="border-b border-coral-light px-4 py-3">
            <h2 className="font-display text-sm font-semibold text-ink">Regulator notices about staff</h2>
            <p className="mt-1 text-xs text-ink/70">
              Since 27 Feb 2026 the regulator can order a staff member be suspended, supervised or retrained. Recorded
              suspensions and prohibitions stop that person being rostered or signing in for a shift.
            </p>
          </div>
          <ul className="divide-y divide-coral-light">
            {(notices ?? []).length === 0 && <li className="px-4 py-3 text-sm text-ink/70">None recorded.</li>}
            {(notices ?? []).map((n) => {
              const active = n.effective_from <= today && (!n.effective_to || n.effective_to >= today);
              return (
                <li key={n.id} className="flex flex-wrap items-start justify-between gap-2 px-4 py-3 text-sm">
                  <div>
                    <p className="font-medium text-ink">
                      {nameOf.get(n.staff_user_id) ?? "Former staff"} · {NOTICE_LABELS[n.notice_type]}
                      {active && <span className="ml-2 rounded-full bg-coral-dark px-2 py-0.5 text-[10px] font-bold text-white">IN EFFECT</span>}
                    </p>
                    <p className="text-xs text-ink/70">
                      Issued {fmtDate(n.issued_on)} · {fmtDate(n.effective_from)} – {n.effective_to ? fmtDate(n.effective_to) : "until lifted"}
                    </p>
                    {n.details && <p className="text-xs text-ink/70">{n.details}</p>}
                  </div>
                  {active && (
                    <form action={endRegulatorNotice}>
                      <input type="hidden" name="id" value={n.id} />
                      <button className="text-xs font-semibold text-sage-dark hover:underline">Mark lifted today</button>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
          <details className="border-t border-coral-light">
            <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-ink">+ Record a notice</summary>
            <form action={addRegulatorNotice} className="grid gap-3 px-4 pb-4 sm:grid-cols-2">
              <select aria-label="Staff member" name="staff_user_id" required className={inputClass}>
                {members.filter((m) => m.status === "active").map((m) => <option key={m.user_id} value={m.user_id}>{m.displayName}</option>)}
              </select>
              <select aria-label="Notice type" name="notice_type" required className={inputClass}>
                {Object.entries(NOTICE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <label className="text-xs text-ink/70">Issued<input type="date" name="issued_on" required defaultValue={today} className={inputClass} /></label>
              <label className="text-xs text-ink/70">Effective from<input type="date" name="effective_from" defaultValue={today} className={inputClass} /></label>
              <label className="text-xs text-ink/70">Until (blank = until lifted)<input type="date" name="effective_to" className={inputClass} /></label>
              <input name="details" placeholder="Details / conditions" className={inputClass} />
              <button className={`${primaryButtonClass} sm:col-span-2`}>Save notice</button>
            </form>
          </details>
        </div>
      )}
    </>
  );
}
