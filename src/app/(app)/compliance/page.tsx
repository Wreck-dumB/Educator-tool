import type { Metadata } from "next";
import { todayInCentre } from "@/lib/dates";
import type { Database } from "@/lib/types/database.types";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import { getMyStaffRole } from "@/lib/supabase/staff";
import { decryptField } from "@/lib/encryption";
import { cardClass, inputClass, primaryButtonClass, errorBannerClass } from "@/lib/ui";
import { addComplianceRecord, deleteComplianceRecord, verifyWwcc, changeWwccStatus } from "./actions";

export const metadata: Metadata = { title: "Staff Compliance · DR. SparkPlay" };

const TYPE_LABELS: Record<string, string> = {
  wwcc: "Working With Children Check",
  first_aid: "First Aid Certificate",
  anaphylaxis: "Anaphylaxis Management",
  asthma: "Asthma First Aid",
  child_protection: "Child Protection Training",
  child_safety_foundation: "Child Safety Training: Foundation",
  child_safety_advanced: "Child Safety Training: Advanced",
  fire_safety: "Fire Safety / Warden",
  food_safety: "Food Safety Certificate",
  other: "Other",
};

function daysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null;
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function expiryBadge(days: number | null) {
  if (days === null) return null;
  if (days < 0) return { label: `Expired ${Math.abs(days)}d ago`, cls: "bg-coral-dark text-white" };
  if (days <= 30) return { label: `${days}d`, cls: "bg-amber-200 text-amber-800" };
  if (days <= 90) return { label: `${days}d`, cls: "bg-amber-100 text-amber-700" };
  return { label: `${days}d`, cls: "bg-sage-light text-sage-dark" };
}

export default async function CompliancePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const supabase = await createClient();
  const params = await searchParams;
  const ownerUserId = await getMyServiceOwnerId();
  const myRole = await getMyStaffRole();
  const canManage = myRole === "director" || myRole === "2ic";

  const [{ data: recordsRaw }, { data: memberships }, { data: profiles }] = await Promise.all([
    ownerUserId
      ? supabase
          .from("staff_compliance")
          .select("*")
          .eq("owner_user_id", ownerUserId)
          .order("expiry_date", { ascending: true, nullsFirst: false })
      : { data: [] },
    ownerUserId
      ? supabase
          .from("staff_memberships")
          .select("user_id, role, created_at, started_on, engagement_type")
          .eq("service_id", (await supabase.from("services").select("id").eq("director_user_id", ownerUserId).maybeSingle()).data?.id ?? "")
          .eq("status", "active")
      : { data: [] },
    supabase.from("profiles").select("id, display_name"),
  ]);

  // reference_number may be encrypted at rest (see lib/encryption.ts).
  const records = (recordsRaw ?? []).map((r) => ({ ...r, reference_number: decryptField(r.reference_number) }));

  const nameById = new Map((profiles ?? []).map((p) => [p.id, p.display_name]));
  const staffList = (memberships ?? []).map((m) => ({
    user_id: m.user_id,
    display_name: nameById.get(m.user_id) ?? "Unknown",
    role: m.role,
    start: m.started_on ?? m.created_at.slice(0, 10),
  }));

  // Required for every staff member, volunteer and student since 27 Feb 2026
  // (Regs 128B–128E, 146–147): a verified WWCC before starting, child
  // protection training, Foundation child safety training within 14 days of
  // starting and Advanced within 3 months. Renewed every 2 years.
  const today = todayInCentre();
  const REQUIRED: { type: string; label: string; withinDays: number }[] = [
    { type: "wwcc", label: "WWCC (verified)", withinDays: 0 },
    { type: "child_protection", label: "Child protection", withinDays: 14 },
    { type: "child_safety_foundation", label: "Child safety: Foundation", withinDays: 14 },
    { type: "child_safety_advanced", label: "Child safety: Advanced", withinDays: 90 },
  ];
  function requirementStatus(userId: string, start: string, req: { type: string; withinDays: number }) {
    const recs = (records ?? []).filter((r) => r.staff_user_id === userId && r.compliance_type === req.type);
    const ok = recs.some(
      (r) => (!r.expiry_date || r.expiry_date >= today) && (req.type !== "wwcc" || (r.verified_at && (!r.wwcc_status || r.wwcc_status === "current"))),
    );
    if (ok) return { cls: "bg-sage-light text-sage-dark", text: "✓" };
    const due = new Date(start + "T00:00:00");
    due.setDate(due.getDate() + req.withinDays);
    const dueStr = due.toLocaleDateString("en-CA");
    if (dueStr < today) return { cls: "bg-coral-dark text-white", text: recs.length ? "Expired / unverified" : "Missing" };
    return { cls: "bg-amber-100 text-amber-800", text: `Due ${due.toLocaleDateString("en-AU")}` };
  }

  // Group records by staff member
  type CompRow = Database["public"]["Tables"]["staff_compliance"]["Row"];
  const byStaff = new Map<string, CompRow[]>();
  (records ?? []).forEach((r) => {
    if (!byStaff.has(r.staff_user_id)) byStaff.set(r.staff_user_id, []);
    byStaff.get(r.staff_user_id)!.push(r);
  });

  const expiringSoon =(records ?? []).filter((r) => {
    if (!r.expiry_date) return false;
    const days = daysUntil(r.expiry_date);
    return days !== null && days <= 60;
  });

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-3xl font-semibold text-coral-dark">Staff Compliance</h1>
      <p className="mt-1 text-sm text-ink/70">
        Track WWCC, First Aid, Anaphylaxis, and other mandatory certifications.
      </p>

      {params.error && <p className={`mt-4 ${errorBannerClass}`}>{params.error}</p>}

      {/* Expiry alerts */}
      {expiringSoon.length > 0 && (
        <div className="mt-4 rounded-2xl border-2 border-amber-300 bg-amber-50 p-4">
          <p className="mb-2 text-sm font-semibold text-amber-800">Certificates expiring within 60 days</p>
          <ul className="space-y-1.5">
            {expiringSoon.map((r) => {
              const days = daysUntil(r.expiry_date);
              const badge = expiryBadge(days);
              return (
                <li key={r.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium text-ink">{nameById.get(r.staff_user_id) ?? "Unknown"}</span>
                  <span className="text-ink/70">{r.label}</span>
                  {badge && <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${badge.cls}`}>{badge.label}</span>}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Required training matrix */}
      {canManage && staffList.length > 0 && (
        <div className={`mt-6 overflow-x-auto ${cardClass}`}>
          <p className="px-4 pt-3 text-sm font-semibold text-ink">Mandatory checks and training</p>
          <p className="px-4 text-xs text-ink/70">
            Everyone working at the service, including volunteers, students and management. Child safety training is
            done through ACECQA-approved modules and renewed every 2 years.
          </p>
          <table className="mt-2 w-full text-xs">
            <thead>
              <tr className="text-left text-ink/70">
                <th className="px-4 py-2">Staff</th>
                {REQUIRED.map((r) => <th key={r.type} className="px-2 py-2">{r.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {staffList.map((st) => (
                <tr key={st.user_id} className="border-t border-coral-light">
                  <td className="px-4 py-2 font-medium text-ink">{st.display_name}</td>
                  {REQUIRED.map((r) => {
                    const v = requirementStatus(st.user_id, st.start, r);
                    return (
                      <td key={r.type} className="px-2 py-2">
                        <span className={`rounded-full px-2 py-0.5 font-semibold ${v.cls}`}>{v.text}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add form */}
      {canManage && (
        <details className={`mt-6 ${cardClass}`}>
          <summary className="cursor-pointer px-4 py-3 font-display text-sm font-semibold text-ink hover:text-coral-dark">
            + Add certification record
          </summary>
          <form action={addComplianceRecord} className="flex flex-col gap-3 border-t border-coral-light px-4 py-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-ink/70">Staff member</label>
                <select aria-label="Staff member" name="staff_user_id" required className={inputClass}>
                  {staffList.map((s) => (
                    <option key={s.user_id} value={s.user_id}>{s.display_name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-ink/70">Type</label>
                <select aria-label="Type" name="compliance_type" required className={inputClass}>
                  {Object.entries(TYPE_LABELS).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink/70">Certificate label / description</label>
              <input aria-label="Certificate label / description" type="text" name="label" required placeholder="e.g. HLTAID012 First Aid" className={inputClass} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-ink/70">Reference / number</label>
                <input aria-label="Reference / number" type="text" name="reference_number" placeholder="Optional" className={inputClass} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-ink/70">Issued date</label>
                <input aria-label="Issued date" type="date" name="issued_date" className={inputClass} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-ink/70">Expiry date</label>
                <input aria-label="Expiry date" type="date" name="expiry_date" className={inputClass} />
              </div>
            </div>
            <label className="flex items-start gap-2 text-xs text-ink/70">
              <input type="checkbox" name="verified" className="mt-0.5" />
              WWCC only: I have verified this check is current with the state screening agency today
            </label>
            <input type="text" name="verification_method" placeholder="How verified (e.g. Service NSW employer verification, ref no.)" className={inputClass} />
            <div>
              <label className="mb-1 block text-xs font-medium text-ink/70">Notes (optional)</label>
              <input aria-label="Notes (optional)" type="text" name="notes" placeholder="Provider, renewal reminder, etc." className={inputClass} />
            </div>
            <button type="submit" className={primaryButtonClass}>Save record</button>
          </form>
        </details>
      )}

      {/* Records by staff member */}
      <div className="mt-6 flex flex-col gap-4">
        {staffList.length === 0 && (
          <p className={`p-5 text-sm text-ink/70 ${cardClass}`}>No staff members found. Add staff via the Staff page.</p>
        )}
        {staffList.map((s) => {
          const recs = byStaff.get(s.user_id) ?? [];
          const hasIssues = recs.some((r) => {
            const d = daysUntil(r.expiry_date);
            return d !== null && d <= 60;
          });
          return (
            <div key={s.user_id} className={`${cardClass} overflow-hidden`}>
              <div className={`flex items-center justify-between border-b border-coral-light px-4 py-3 ${hasIssues ? "bg-amber-50" : ""}`}>
                <div>
                  <p className="font-display text-sm font-semibold text-ink">{s.display_name}</p>
                  <p className="text-xs capitalize text-ink/70">{s.role}</p>
                </div>
                <span className="text-xs text-ink/70">{recs.length} record{recs.length !== 1 ? "s" : ""}</span>
              </div>
              {recs.length === 0 ? (
                <p className="px-4 py-3 text-sm text-ink/70">No compliance records yet.</p>
              ) : (
                <ul className="divide-y divide-coral-light">
                  {recs.map((r) => {
                    const days = daysUntil(r.expiry_date);
                    const badge = expiryBadge(days);
                    return (
                      <li key={r.id} className="flex items-start justify-between gap-3 px-4 py-3">
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 text-sm font-medium text-ink">
                            <span className="shrink-0 rounded bg-ink/5 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-ink/70">
                              {TYPE_LABELS[r.compliance_type]?.split(" ")[0]}
                            </span>
                            {r.label}
                          </p>
                          <div className="mt-0.5 flex flex-wrap gap-3 text-xs text-ink/70">
                            {r.reference_number && <span>#{r.reference_number}</span>}
                            {r.issued_date && <span>Issued {new Date(r.issued_date + "T00:00:00").toLocaleDateString("en-AU")}</span>}
                            {r.expiry_date && <span>Expires {new Date(r.expiry_date + "T00:00:00").toLocaleDateString("en-AU")}</span>}
                          </div>
                          {r.notes && <p className="mt-0.5 text-xs text-ink/70">{r.notes}</p>}
                          {r.compliance_type === "wwcc" && (
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                              {r.verified_at ? (
                                <span className="rounded-full bg-sage-light px-2 py-0.5 font-semibold text-sage-dark">
                                  Verified {new Date(r.verified_at).toLocaleDateString("en-AU")}{r.verification_method ? ` · ${r.verification_method}` : ""}
                                </span>
                              ) : (
                                <span className="rounded-full bg-coral-dark px-2 py-0.5 font-semibold text-white">Not verified</span>
                              )}
                              {r.wwcc_status && r.wwcc_status !== "current" && (
                                <span className="rounded-full bg-coral-dark px-2 py-0.5 font-semibold uppercase text-white">{r.wwcc_status.replace("_", " ")}</span>
                              )}
                              {canManage && !r.verified_at && (
                                <form action={verifyWwcc} className="flex items-center gap-1">
                                  <input type="hidden" name="id" value={r.id} />
                                  <input name="verification_method" placeholder="How verified" className="w-36 rounded border border-coral-light px-1.5 py-0.5" />
                                  <button className="font-semibold text-sage-dark hover:underline">Mark verified</button>
                                </form>
                              )}
                              {canManage && (
                                <form action={changeWwccStatus} className="flex items-center gap-1">
                                  <input type="hidden" name="id" value={r.id} />
                                  <select aria-label="WWCC status" name="wwcc_status" defaultValue={r.wwcc_status ?? "current"} className="rounded border border-coral-light px-1 py-0.5">
                                    <option value="current">Current</option>
                                    <option value="pending">Application pending</option>
                                    <option value="interim_bar">Interim bar</option>
                                    <option value="suspended">Suspended</option>
                                    <option value="cancelled">Cancelled / barred</option>
                                    <option value="expired">Expired</option>
                                  </select>
                                  <button className="font-semibold text-coral-dark hover:underline">Record status change</button>
                                </form>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {badge && <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${badge.cls}`}>{badge.label}</span>}
                          {canManage && (
                            <form action={async () => { "use server"; await deleteComplianceRecord(r.id); }}>
                              <button type="submit" className="text-xs text-ink/70 hover:text-coral-dark">Delete</button>
                            </form>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
