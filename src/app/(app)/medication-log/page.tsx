import { getMedicationLog } from "@/lib/supabase/medicationLog";
import { getChildren } from "@/lib/supabase/children";
import { getMyStaffRole, getStaffMembers, getMyService } from "@/lib/supabase/staff";
import { createClient } from "@/lib/supabase/server";
import { inputClass, cardClass, primaryButtonClass, errorBannerClass } from "@/lib/ui";
import { logMedication, deleteMedicationLog, witnessCountersign } from "./actions";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Medication Log · DR. SparkPlay" };

const ROUTE_LABELS: Record<string, string> = {
  oral: "Oral",
  topical: "Topical",
  inhaled: "Inhaled",
  eye_drops: "Eye drops",
  ear_drops: "Ear drops",
  nasal: "Nasal",
  injection: "Injection",
  other: "Other",
};

const AUTH_LABELS: Record<string, string> = {
  written_form: "Written form",
  verbal: "Verbal",
  standing_order: "Standing order",
  health_plan: "Health plan",
};

export default async function MedicationLogPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const supabase = await createClient();
  const { data: { user: currentUser } } = await supabase.auth.getUser();

  const [logs, children, myRole, service] = await Promise.all([
    getMedicationLog(),
    getChildren(),
    getMyStaffRole(),
    getMyService(),
  ]);

  const staffMembers = service ? await getStaffMembers(service.id) : [];
  const isDirector = myRole === "director";
  const currentUserProfile = staffMembers.find((s) => s.user_id === currentUser?.id);

  const nowLocal = new Date().toLocaleString("sv-SE", { timeZone: "Australia/Sydney" }).slice(0, 16);

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-display text-3xl font-semibold text-coral-dark">Medication log</h1>
      <p className="mt-1 text-sm text-ink/70">
        Required under ECSNR Regulation 93. Record every medication administration including
        dose, route, parent authorisation and a witness where possible.
      </p>

      {error && <p className={errorBannerClass}>{error}</p>}

      {/* ─── Log new administration ───────────────────────────────────────── */}
      <div className={`mt-6 ${cardClass} p-5`}>
        <h2 className="mb-4 text-lg font-semibold text-ink">Record administration</h2>
        <form action={logMedication} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-ink">Child</label>
              <select aria-label="Child" name="child_id" required className={inputClass}>
                <option value="">Select child…</option>
                {children.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.first_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-ink">Date & time</label>
              <input aria-label="Date & time"
                type="datetime-local"
                name="administered_at"
                defaultValue={nowLocal}
                required
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-ink">Medication name</label>
              <input aria-label="Medication name" type="text" name="medication_name" required placeholder="e.g. Panadol" className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium text-ink">Dose</label>
              <input aria-label="Dose" type="text" name="dose" required placeholder="e.g. 5ml" className={inputClass} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-ink">Route</label>
              <select aria-label="Route" name="route" required className={inputClass}>
                {Object.entries(ROUTE_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-ink">Reason</label>
              <input aria-label="Reason" type="text" name="reason" placeholder="e.g. fever" className={inputClass} />
            </div>
          </div>

          <fieldset className="rounded-xl border border-coral-light p-4">
            <legend className="px-1 text-sm font-medium text-ink">Parent authorisation</legend>
            <div className="mt-2 grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-ink">Authorised?</label>
                <select aria-label="Authorised?" name="parent_authorised" className={inputClass}>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-ink">Method</label>
                <select aria-label="Method" name="authorisation_method" className={inputClass}>
                  <option value="">—</option>
                  {Object.entries(AUTH_LABELS).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-ink">Authorised by</label>
                <input aria-label="Authorised by" type="text" name="authorised_by_name" placeholder="Parent/guardian name" className={inputClass} />
              </div>
            </div>
          </fieldset>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-ink">Witness</label>
              <select aria-label="Witness" name="witnessed_by_user_id" className={inputClass}>
                <option value="">No witness</option>
                {staffMembers.map((s) => (
                  <option key={s.user_id} value={s.user_id}>{s.displayName}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-ink">Next dose due</label>
              <input aria-label="Next dose due" type="datetime-local" name="next_dose_due" className={inputClass} />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-ink">Observations after administration</label>
            <textarea aria-label="Observations after administration" name="observations_after" rows={2} className={inputClass} placeholder="Child's reaction, any side effects…" />
          </div>

          {/* ─── Sign-off (Reg 93 requirement) ────────────────────────── */}
          <fieldset className="rounded-xl border-2 border-coral bg-coral-light/20 p-4 space-y-3">
            <legend className="px-1 text-sm font-semibold text-coral-dark">Staff sign-off (required)</legend>
            <p className="text-xs text-ink/70">
              Under Regulation 93, the person administering medication must sign the record.
              Your signature is tied to your authenticated account and timestamped.
            </p>
            <div>
              <label className="block text-xs font-medium text-ink/70 mb-1">Full name (type to sign)</label>
              <input aria-label="Full name (type to sign)"
                type="text"
                name="administering_typed_name"
                required
                placeholder={currentUserProfile?.displayName ?? "Your full name"}
                className={inputClass}
              />
            </div>
            <label className="flex items-start gap-2.5 text-sm text-ink">
              <input
                type="checkbox"
                name="sign_confirmed"
                value="1"
                required
                className="mt-0.5 h-4 w-4 rounded border-coral accent-coral"
              />
              <span>
                I confirm that I personally administered this medication as recorded above, that the
                information is accurate and complete, and that I am authorised to do so.
              </span>
            </label>
          </fieldset>

          <div className="flex justify-end">
            <button type="submit" className={primaryButtonClass}>Save & sign record</button>
          </div>
        </form>
      </div>

      {/* ─── Log history ──────────────────────────────────────────────────── */}
      <div className="mt-8">
        <h2 className="mb-3 text-lg font-semibold text-ink">Administration history</h2>
        {logs.length === 0 ? (
          <p className="text-sm text-ink/70">No records yet.</p>
        ) : (
          <div className="space-y-3">
            {logs.map((log) => {
              const child = children.find((c) => c.id === log.child_id);
              const staff = staffMembers.find((s) => s.user_id === log.administered_by_user_id);
              const witness = log.witnessed_by_user_id
                ? staffMembers.find((s) => s.user_id === log.witnessed_by_user_id)
                : null;
              return (
                <div key={log.id} className={`${cardClass} p-4`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <p className="font-medium text-ink">
                        {log.medication_name} · {log.dose} · {ROUTE_LABELS[log.route] ?? log.route}
                      </p>
                      <p className="mt-0.5 text-sm text-ink/70">
                        {child?.first_name ?? "Unknown child"} ·{" "}
                        {new Date(log.administered_at).toLocaleString("en-AU", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                        {staff ? ` · Given by ${staff.displayName}` : ""}
                      </p>
                      {log.reason && (
                        <p className="mt-1 text-sm text-ink/70">Reason: {log.reason}</p>
                      )}
                      <div className="mt-1 flex flex-wrap gap-2 text-xs">
                        <span
                          className={`rounded-full px-2 py-0.5 font-medium ${
                            log.parent_authorised
                              ? "bg-sage-light text-sage-dark"
                              : "bg-coral-light text-coral-dark"
                          }`}
                        >
                          {log.parent_authorised ? "Parent authorised" : "Not authorised"}
                        </span>
                        {log.authorisation_method && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-800">
                            {AUTH_LABELS[log.authorisation_method]}
                          </span>
                        )}
                        {witness && (
                          <span className="rounded-full bg-blue-50 px-2 py-0.5 font-medium text-blue-800">
                            Witnessed by {witness.displayName}
                          </span>
                        )}
                      </div>
                      {log.observations_after && (
                        <p className="mt-1 text-sm text-ink/70">
                          After: {log.observations_after}
                        </p>
                      )}
                      {log.next_dose_due && (
                        <p className="mt-1 text-xs text-ink/70">
                          Next dose:{" "}
                          {new Date(log.next_dose_due).toLocaleString("en-AU", {
                            dateStyle: "short",
                            timeStyle: "short",
                          })}
                        </p>
                      )}
                      {/* ── Signature audit trail ────────────────── */}
                      <div className="mt-2 space-y-1 border-t border-coral-light/40 pt-2">
                        {(log as Record<string, unknown>).administering_confirmed_at ? (
                          <p className="text-xs text-sage-dark">
                            ✓ Signed by {(log as Record<string, unknown>).administering_typed_name as string} ·{" "}
                            {new Date((log as Record<string, unknown>).administering_confirmed_at as string).toLocaleString("en-AU", { dateStyle: "short", timeStyle: "short" })}
                          </p>
                        ) : (
                          <p className="text-xs text-coral-dark">⚠ No administering sign-off recorded</p>
                        )}
                        {witness ? (
                          (log as Record<string, unknown>).witness_confirmed_at ? (
                            <p className="text-xs text-sage-dark">
                              ✓ Witness countersigned by {(log as Record<string, unknown>).witness_typed_name as string} ·{" "}
                              {new Date((log as Record<string, unknown>).witness_confirmed_at as string).toLocaleString("en-AU", { dateStyle: "short", timeStyle: "short" })}
                            </p>
                          ) : currentUser?.id === log.witnessed_by_user_id ? (
                            <form action={witnessCountersign} className="mt-1.5 rounded-xl border border-coral bg-coral-light/30 p-3 space-y-2">
                              <p className="text-xs font-semibold text-coral-dark">You are listed as witness — please countersign</p>
                              <input type="hidden" name="record_id" value={log.id} />
                              <input
                                type="text"
                                name="witness_typed_name"
                                required
                                placeholder={witness.displayName}
                                defaultValue={witness.displayName}
                                className="w-full rounded-xl border border-coral-light px-3 py-1.5 text-xs focus:border-coral focus:outline-none"
                              />
                              <button type="submit" className="rounded-xl bg-coral-dark px-3 py-1.5 text-xs font-semibold text-white hover:bg-coral-deep">
                                Countersign as witness
                              </button>
                            </form>
                          ) : (
                            <p className="text-xs text-amber-700">⚠ Witness countersign pending — {witness.displayName}</p>
                          )
                        ) : null}
                      </div>
                    </div>
                    {isDirector && (
                      <form action={deleteMedicationLog.bind(null, log.id)}>
                        <button type="submit" className="text-xs text-ink/70 hover:text-coral-dark">
                          Delete
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
