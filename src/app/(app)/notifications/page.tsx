import type { Metadata } from "next";
import Link from "next/link";
import {
  requireStaffContext,
  NOTIFICATION_KINDS,
  timeLeftLabel,
  fmtDateTime,
  toCentreLocalInput,
} from "@/lib/supabase/regulatory";
import { cardClass, inputClass, primaryButtonClass, errorBannerClass, successBannerClass } from "@/lib/ui";
import { raiseNotification, recordLodgement } from "./actions";
import type { RegulatoryNotificationKind } from "@/lib/types/database.types";

export const metadata: Metadata = { title: "Regulator Notifications · DR. SparkPlay" };

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string; kind?: string; incident?: string; complaint?: string; title?: string }>;
}) {
  const sp = await searchParams;
  const ctx = await requireStaffContext();
  const { data: rows } = await ctx.supabase
    .from("regulatory_notifications")
    .select("*")
    .eq("owner_user_id", ctx.ownerUserId)
    .order("due_at", { ascending: true });
  const open = (rows ?? []).filter((r) => !r.lodged_at);
  const done = (rows ?? []).filter((r) => r.lodged_at).reverse();
  const defaultKind = (sp.kind && sp.kind in NOTIFICATION_KINDS ? sp.kind : "serious_incident") as RegulatoryNotificationKind;

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-3xl font-semibold text-coral-dark">Notifications to the regulator</h1>
      <p className="mt-1 text-sm text-ink/70">
        Every notice the law gives you a deadline for, with a countdown and proof of lodgement. Serious incidents,
        abuse allegations and complaints alleging a breach: 24 hours. Lodge through the{" "}
        <a href="https://www.acecqa.gov.au/resources/national-quality-agenda-it-system" target="_blank" rel="noopener noreferrer" className="text-coral-dark underline">
          NQA IT System
        </a>{" "}
        or your state&apos;s portal, then record it here.
      </p>
      {sp.error && <p className={errorBannerClass}>{sp.error}</p>}
      {sp.ok && <p className={successBannerClass}>{sp.ok}</p>}

      <h2 className="mt-6 text-lg font-semibold text-ink">Open ({open.length})</h2>
      <div className="mt-2 space-y-3">
        {open.length === 0 && <p className={`p-4 text-sm text-ink/70 ${cardClass}`}>Nothing waiting to be lodged.</p>}
        {open.map((n) => {
          const t = timeLeftLabel(n.due_at);
          const cfg = NOTIFICATION_KINDS[n.kind];
          return (
            <div key={n.id} className={`${cardClass} p-4 ${t.overdue ? "border-coral" : t.urgent ? "border-amber-400" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink/70">
                    {cfg.label}{n.restricted ? " · 🔒 restricted" : ""}
                  </p>
                  <p className="font-medium text-ink">{n.title}</p>
                  <p className="text-xs text-ink/70">
                    Aware {fmtDateTime(n.became_aware_at)} · due {fmtDateTime(n.due_at)} · to {n.notify_body}
                  </p>
                  {n.details && <p className="mt-1 text-sm text-ink/70">{n.details}</p>}
                  {n.child_incident_id && (
                    <Link href="/incident-reports" className="text-xs text-coral-dark underline">Linked incident</Link>
                  )}
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${t.overdue ? "bg-coral-dark text-white" : t.urgent ? "bg-amber-200 text-amber-900" : "bg-sage-light text-sage-dark"}`}>
                  {t.label}
                </span>
              </div>
              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-semibold text-coral-dark">Record lodgement</summary>
                <form action={recordLodgement} className="mt-2 grid gap-2 sm:grid-cols-2">
                  <input type="hidden" name="id" value={n.id} />
                  <label className="text-xs text-ink/70">Lodged at<input type="datetime-local" name="lodged_at" defaultValue={toCentreLocalInput()} className={inputClass} /></label>
                  <label className="text-xs text-ink/70">How<input name="lodgement_method" placeholder="NQA ITS / phone / email" className={inputClass} /></label>
                  <label className="text-xs text-ink/70 sm:col-span-2">Reference number (proof)<input name="lodgement_reference" placeholder="e.g. NQA ITS notification ID" className={inputClass} /></label>
                  <label className="text-xs text-ink/70 sm:col-span-2">Notes<input name="outcome_notes" className={inputClass} /></label>
                  <button className={`${primaryButtonClass} sm:col-span-2`}>Save lodgement</button>
                </form>
              </details>
            </div>
          );
        })}
      </div>

      <details className={`mt-6 ${cardClass}`} open={!!sp.kind}>
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-ink">+ Start a notification</summary>
        <form action={raiseNotification} className="space-y-3 border-t border-coral-light p-4">
          <input type="hidden" name="child_incident_id" value={sp.incident ?? ""} />
          <input type="hidden" name="complaint_id" value={sp.complaint ?? ""} />
          <div>
            <label className="block text-xs font-medium text-ink/70">What happened</label>
            <select aria-label="What happened" name="kind" defaultValue={defaultKind} className={inputClass}>
              {Object.entries(NOTIFICATION_KINDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
          <ul className="space-y-1 rounded-xl bg-cream p-3 text-xs text-ink/70">
            {Object.entries(NOTIFICATION_KINDS).map(([k, v]) => (
              <li key={k}><strong>{v.label}:</strong> {v.help}</li>
            ))}
          </ul>
          <div>
            <label className="block text-xs font-medium text-ink/70">Short title</label>
            <input aria-label="Short title" name="title" required defaultValue={sp.title ?? ""} placeholder="e.g. Child taken to hospital after fall" className={inputClass} />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink/70">When the service became aware</label>
            <input aria-label="When the service became aware" type="datetime-local" name="became_aware_at" defaultValue={toCentreLocalInput()} className={inputClass} />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink/70">Details (facts only)</label>
            <textarea aria-label="Details (facts only)" name="details" rows={3} className={inputClass} />
          </div>
          <p className="text-xs text-ink/70">
            Reportable conduct and mandatory reports are restricted: only the Director and you can see them. If a child
            is in immediate danger call 000 first.
          </p>
          <button className={primaryButtonClass}>Start the countdown</button>
        </form>
      </details>

      <h2 className="mt-8 text-lg font-semibold text-ink">Lodged</h2>
      <div className="mt-2 space-y-2">
        {done.length === 0 && <p className="text-sm text-ink/70">None yet.</p>}
        {done.map((n) => {
          const late = new Date(n.lodged_at!).getTime() > new Date(n.due_at).getTime();
          return (
            <div key={n.id} className={`${cardClass} px-4 py-3 text-sm`}>
              <p className="font-medium text-ink">{n.title}{n.restricted ? " 🔒" : ""}</p>
              <p className="text-xs text-ink/70">
                {NOTIFICATION_KINDS[n.kind].label} · lodged {fmtDateTime(n.lodged_at)}{n.lodgement_method ? ` via ${n.lodgement_method}` : ""}
                {n.lodgement_reference ? ` · ref ${n.lodgement_reference}` : ""}
                {late ? " · LATE" : " · on time"}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
