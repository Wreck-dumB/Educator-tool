import type { Metadata } from "next";
import { requireStaffContext, getServiceStaff, fmtDate, fmtDateTime } from "@/lib/supabase/regulatory";
import { getCurrentServiceDeviceId } from "@/lib/devices";
import { todayInCentre } from "@/lib/dates";
import { cardClass, inputClass, primaryButtonClass, errorBannerClass, successBannerClass } from "@/lib/ui";
import {
  registerThisDevice,
  revokeDevice,
  forgetThisDevice,
  addPersonalDeviceAuthorisation,
  revokePersonalDeviceAuthorisation,
  reviewPersonalDeviceAuthorisation,
} from "./actions";

export const metadata: Metadata = { title: "Centre Devices · DR. SparkPlay" };

const REASONS: Record<string, string> = {
  emergency_communication: "Emergency communication (e.g. lockdown, evacuation)",
  family_emergency: "Family emergency / essential family contact",
  medical_need: "Medical need (e.g. glucose monitor app)",
  disability_aid: "Disability or communication aid",
  excursion_or_transport: "Excursion or transport communication",
  other_prescribed: "Other prescribed purpose",
};

export default async function DevicesPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const { error, ok } = await searchParams;
  const ctx = await requireStaffContext();
  const today = todayInCentre();
  const [currentId, { data: devices }, { data: auths }, staff] = await Promise.all([
    getCurrentServiceDeviceId(ctx.ownerUserId),
    ctx.supabase.from("service_devices").select("*").eq("owner_user_id", ctx.ownerUserId).order("registered_at", { ascending: false }),
    ctx.supabase.from("personal_device_authorisations").select("*").eq("owner_user_id", ctx.ownerUserId).order("created_at", { ascending: false }),
    getServiceStaff(ctx.serviceId),
  ]);
  const nameOf = new Map(staff.map((s) => [s.user_id, s.name]));
  const current = (devices ?? []).find((d) => d.id === currentId);

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-3xl font-semibold text-coral-dark">Centre devices</h1>
      <p className="mt-1 text-sm text-ink/70">
        Since 27 February 2026 the National Law only allows photos and videos of children to be taken, stored or sent on
        devices the service supplies. Personal phones may not be carried while working directly with children unless a
        written authorisation below covers it, and even then never for images of children.
      </p>
      {error && <p className={errorBannerClass}>{error}</p>}
      {ok && <p className={successBannerClass}>{ok}</p>}

      <div className={`mt-6 p-5 ${cardClass} ${current ? "border-sage" : "border-amber-300"}`}>
        <h2 className="text-lg font-semibold text-ink">This device</h2>
        {current ? (
          <div className="mt-2 flex items-center justify-between gap-3">
            <p className="text-sm text-sage-dark">
              ✅ Registered centre device: <strong>{current.label}</strong>. Photos can be taken and viewed here.
            </p>
            <form action={forgetThisDevice}>
              <button className="text-xs text-ink/70 hover:text-coral-dark">Forget on this browser</button>
            </form>
          </div>
        ) : (
          <>
            <p className="mt-2 text-sm text-amber-800">
              This browser isn&apos;t a registered centre device, so children&apos;s photos are hidden and can&apos;t be
              uploaded here. Everything else works.
            </p>
            {ctx.isManager ? (
              <form action={registerThisDevice} className="mt-4 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-ink/70">Device name</label>
                    <input aria-label="Device name" name="label" required placeholder="e.g. Joeys room iPad" className={inputClass} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink/70">Type</label>
                    <select aria-label="Type" name="device_type" className={inputClass}>
                      {["tablet", "phone", "laptop", "desktop", "camera", "other"].map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink/70">Make / model</label>
                    <input aria-label="Make / model" name="make_model" placeholder="e.g. iPad 10th gen" className={inputClass} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink/70">Serial number</label>
                    <input aria-label="Serial number" name="serial_number" placeholder="Settings → General → About" className={inputClass} />
                  </div>
                </div>
                <label className="flex items-start gap-2 text-sm text-ink/80">
                  <input type="checkbox" name="setup_declaration" className="mt-1" />
                  I declare this device is owned and supplied by the service, is not anyone&apos;s personal device, and
                  is set up under our digital technology policy (passcode, no personal accounts or cloud photo sync).
                </label>
                <button className={primaryButtonClass}>Register this device</button>
              </form>
            ) : (
              <p className="mt-2 text-sm text-ink/70">Ask the Director or 2IC to register centre tablets.</p>
            )}
          </>
        )}
      </div>

      <h2 className="mt-8 text-lg font-semibold text-ink">Device register</h2>
      <p className="text-xs text-ink/70">Kept for at least 3 years. Revoked devices stay listed.</p>
      <div className="mt-3 space-y-2">
        {(devices ?? []).length === 0 && <p className={`p-4 text-sm text-ink/70 ${cardClass}`}>No devices registered yet.</p>}
        {(devices ?? []).map((d) => (
          <div key={d.id} className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${cardClass} ${d.revoked_at ? "opacity-60" : ""}`}>
            <div className="text-sm">
              <p className="font-medium text-ink">
                {d.label} <span className="text-xs font-normal text-ink/70">· {d.device_type}{d.make_model ? ` · ${d.make_model}` : ""}{d.serial_number ? ` · SN ${d.serial_number}` : ""}</span>
              </p>
              <p className="text-xs text-ink/70">
                Registered {fmtDateTime(d.registered_at)} by {d.registered_by_name} · declaration signed
                {d.revoked_at ? ` · Revoked ${fmtDateTime(d.revoked_at)} (${d.revoked_reason ?? ""})` : ""}
              </p>
            </div>
            {!d.revoked_at && ctx.isManager && (
              <form action={revokeDevice} className="flex items-center gap-2">
                <input type="hidden" name="id" value={d.id} />
                <input name="reason" placeholder="Reason" className="w-32 rounded-lg border border-coral-light px-2 py-1 text-xs" />
                <button className="text-xs font-semibold text-coral-dark hover:underline">Revoke</button>
              </form>
            )}
          </div>
        ))}
      </div>

      <h2 className="mt-8 text-lg font-semibold text-ink">Personal device authorisations</h2>
      <p className="text-xs text-ink/70">
        Regs 179A–179B: a written record of any staff member allowed to carry a personal device while working with
        children, kept 3 years. Review every 3 months; revoke within 48 hours once the reason ends.
      </p>
      {ctx.isManager && (
        <details className={`mt-3 ${cardClass}`}>
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-ink">+ Record an authorisation</summary>
          <form action={addPersonalDeviceAuthorisation} className="space-y-3 border-t border-coral-light p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-ink/70">Staff member</label>
                <select aria-label="Staff member" name="staff_user_id" required className={inputClass}>
                  {staff.map((s) => <option key={s.user_id} value={s.user_id}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink/70">Reason</label>
                <select aria-label="Reason" name="reason" required className={inputClass}>
                  {Object.entries(REASONS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink/70">From</label>
                <input aria-label="From" type="date" name="starts_on" defaultValue={today} className={inputClass} />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink/70">Until (optional)</label>
                <input aria-label="Until (optional)" type="date" name="ends_on" className={inputClass} />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink/70">Purpose and conditions</label>
              <input aria-label="Purpose and conditions" name="purpose" required placeholder="e.g. Glucose monitor alerts for her own child; phone stays in pocket, never used for photos" className={inputClass} />
            </div>
            <button className={primaryButtonClass}>Save authorisation</button>
          </form>
        </details>
      )}
      <div className="mt-3 space-y-2">
        {(auths ?? []).length === 0 && <p className={`p-4 text-sm text-ink/70 ${cardClass}`}>No personal devices authorised.</p>}
        {(auths ?? []).map((a) => {
          const reviewOverdue = !a.revoked_at && a.review_due_on < today;
          const expired = !a.revoked_at && a.ends_on && a.ends_on < today;
          return (
            <div key={a.id} className={`px-4 py-3 text-sm ${cardClass} ${a.revoked_at ? "opacity-60" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-ink">{nameOf.get(a.staff_user_id) ?? "Former staff"} · {REASONS[a.reason]}</p>
                  <p className="text-xs text-ink/70">{a.purpose}</p>
                  <p className="text-xs text-ink/70">
                    {fmtDate(a.starts_on)} – {a.ends_on ? fmtDate(a.ends_on) : "ongoing"} · authorised by {a.authorised_by_name}
                    {a.revoked_at ? ` · revoked ${fmtDateTime(a.revoked_at)}` : ` · review by ${fmtDate(a.review_due_on)}`}
                  </p>
                  {reviewOverdue && <p className="mt-1 text-xs font-semibold text-coral-dark">Review overdue</p>}
                  {expired && <p className="mt-1 text-xs font-semibold text-coral-dark">End date passed: revoke within 48 hours</p>}
                </div>
                {!a.revoked_at && ctx.isManager && (
                  <div className="flex gap-3">
                    <form action={reviewPersonalDeviceAuthorisation}>
                      <input type="hidden" name="id" value={a.id} />
                      <button className="text-xs font-semibold text-sage-dark hover:underline">Reviewed, still needed</button>
                    </form>
                    <form action={revokePersonalDeviceAuthorisation}>
                      <input type="hidden" name="id" value={a.id} />
                      <button className="text-xs font-semibold text-coral-dark hover:underline">Revoke</button>
                    </form>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
