import type { Metadata } from "next";
import { requireStaffContext, getServiceStaff, fmtDate, fmtDateTime } from "@/lib/supabase/regulatory";
import InChargeBar from "@/components/compliance/InChargeBar";
import PrintButton from "./PrintButton";
import { cardClass, inputClass, primaryButtonClass, errorBannerClass } from "@/lib/ui";
import { addComplianceHistory } from "./actions";

export const metadata: Metadata = { title: "Compliance Noticeboard · DR. SparkPlay" };

const REGULATORS: Record<string, string> = {
  nsw: "NSW Department of Education, ECEC Directorate",
  vic: "Victorian Early Childhood Regulatory Authority",
  qld: "QLD Early Childhood Education and Care",
  wa: "WA Education and Care Regulatory Unit",
  sa: "Education Standards Board SA",
  tas: "Education and Care Unit, Tasmania",
  act: "ACT Children's Education and Care Assurance",
  nt: "NT Quality Education and Care",
};

const EVENT_TYPES: Record<string, string> = {
  approval_amendment: "Service approval amended",
  condition: "Condition imposed",
  compliance_notice: "Compliance notice",
  direction: "Compliance direction",
  emergency_action_notice: "Emergency action notice",
  enforceable_undertaking: "Enforceable undertaking",
  suspension: "Suspension",
  infringement: "Infringement notice",
  prosecution: "Prosecution",
  rating: "Assessment and rating",
  other: "Other",
};

export default async function NoticeboardPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const ctx = await requireStaffContext();
  const s = ctx.service;
  const [staff, { data: current }, { data: log }, { data: history }] = await Promise.all([
    getServiceStaff(ctx.serviceId),
    ctx.supabase.from("responsible_person_log").select("*").eq("owner_user_id", ctx.ownerUserId).is("ended_at", null).maybeSingle(),
    ctx.supabase.from("responsible_person_log").select("*").eq("owner_user_id", ctx.ownerUserId).order("started_at", { ascending: false }).limit(40),
    ctx.supabase.from("service_compliance_history").select("*").eq("owner_user_id", ctx.ownerUserId).order("event_date", { ascending: false }),
  ]);
  const edLeader = staff.find((m) => m.is_educational_leader);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-center justify-between print:hidden">
        <h1 className="font-display text-3xl font-semibold text-coral-dark">Compliance noticeboard</h1>
        <PrintButton />
      </div>
      <p className="mt-1 text-sm text-ink/70 print:hidden">
        Regulation 173 information to display where families can see it. Print it, or leave it open on the entry
        kiosk. It updates as people take charge.
      </p>
      {error && <p className={errorBannerClass}>{error}</p>}
      <div className="mt-4 print:hidden">
        <InChargeBar ownerUserId={ctx.ownerUserId} back="/noticeboard" />
      </div>

      <div className={`mt-6 p-6 ${cardClass} print:border-0 print:shadow-none`}>
        <h2 className="font-display text-2xl font-semibold text-ink">{s?.display_name || s?.name}</h2>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-ink/70">Service approval number</dt><dd className="font-medium">{s?.service_approval_number || "— add in Service Settings"}</dd></div>
          <div><dt className="text-ink/70">Provider approval number</dt><dd className="font-medium">{s?.approved_provider_number || "— add in Service Settings"}</dd></div>
          <div><dt className="text-ink/70">Nominated supervisor</dt><dd className="font-medium">{s?.nominated_supervisor_name || "—"}{s?.nominated_supervisor_phone ? ` · ${s.nominated_supervisor_phone}` : ""}</dd></div>
          <div><dt className="text-ink/70">Responsible Person in charge now</dt><dd className="font-medium">{current?.staff_name ?? "Not recorded"}</dd></div>
          <div><dt className="text-ink/70">Educational leader</dt><dd className="font-medium">{edLeader?.name ?? "Not designated (Staff page)"}</dd></div>
          <div><dt className="text-ink/70">Regulatory authority</dt><dd className="font-medium">{REGULATORS[s?.jurisdiction ?? ""] ?? "Set your state in Service Settings"}</dd><dd className="text-xs text-ink/70">Add their phone number before printing (check their website).</dd></div>
          <div className="sm:col-span-2"><dt className="text-ink/70">Complaints</dt><dd className="font-medium">Speak to the Responsible Person in charge or the nominated supervisor, or contact the regulatory authority above.</dd></div>
        </dl>
        <p className="mt-4 text-xs text-ink/70">
          Also display: the service&apos;s current quality rating certificate, any conditions on the service approval,
          emergency evacuation floor plans near each exit, and notice of any infectious disease at the service.
        </p>
      </div>

      <section className="mt-8 print:hidden">
        <h2 className="text-lg font-semibold text-ink">Who was in charge (Reg 150 record)</h2>
        <div className={`mt-2 ${cardClass}`}>
          <ul className="divide-y divide-coral-light text-sm">
            {(log ?? []).length === 0 && <li className="px-4 py-3 text-ink/70">No records yet.</li>}
            {(log ?? []).map((r) => (
              <li key={r.id} className="flex justify-between gap-3 px-4 py-2">
                <span className="font-medium text-ink">{r.staff_name}</span>
                <span className="text-xs text-ink/70">
                  {fmtDateTime(r.started_at)} – {r.ended_at ? `${fmtDateTime(r.ended_at)} (${r.ended_reason})` : "now"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mt-8 print:hidden">
        <h2 className="text-lg font-semibold text-ink">Compliance history (Reg 167)</h2>
        <p className="text-xs text-ink/70">
          Amendments to the service approval, conditions, notices, directions and ratings. Must be available to anyone
          who asks.
        </p>
        <div className="mt-2 space-y-2">
          {(history ?? []).length === 0 && <p className="text-sm text-ink/70">Nothing recorded.</p>}
          {(history ?? []).map((h) => (
            <div key={h.id} className={`${cardClass} px-4 py-3 text-sm`}>
              <p className="font-medium text-ink">{fmtDate(h.event_date)} · {EVENT_TYPES[h.event_type] ?? h.event_type}</p>
              <p className="text-ink/70">{h.summary}</p>
              <p className="text-xs text-ink/70">
                {h.issued_by ? `Issued by ${h.issued_by}` : ""}{h.reference ? ` · ref ${h.reference}` : ""}
                {h.resolved_on ? ` · resolved ${fmtDate(h.resolved_on)}` : ""}
              </p>
            </div>
          ))}
        </div>
        {ctx.isDirector && (
          <details className={`mt-3 ${cardClass}`}>
            <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-ink">+ Add an entry</summary>
            <form action={addComplianceHistory} className="grid gap-3 border-t border-coral-light p-4 sm:grid-cols-2">
              <label className="text-xs text-ink/70">Date<input type="date" name="event_date" required className={inputClass} /></label>
              <label className="text-xs text-ink/70">Type
                <select name="event_type" className={inputClass}>
                  {Object.entries(EVENT_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
              <label className="text-xs text-ink/70 sm:col-span-2">Summary<input name="summary" required className={inputClass} /></label>
              <label className="text-xs text-ink/70">Issued by<input name="issued_by" className={inputClass} /></label>
              <label className="text-xs text-ink/70">Reference<input name="reference" className={inputClass} /></label>
              <label className="text-xs text-ink/70">Resolved on<input type="date" name="resolved_on" className={inputClass} /></label>
              <button className={`${primaryButtonClass} sm:col-span-2`}>Save entry</button>
            </form>
          </details>
        )}
      </section>
    </div>
  );
}
