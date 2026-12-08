import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import type { RegulatoryNotificationKind } from "@/lib/types/database.types";

export type StaffRole = "director" | "2ic" | "staff";

/** Who is acting, for which centre, in what role. Redirects if not staff. */
export async function requireStaffContext() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) redirect("/onboarding");
  const [{ data: membership }, { data: profile }, { data: service }] = await Promise.all([
    supabase.from("staff_memberships").select("role, service_id, is_responsible_person").eq("user_id", user.id).eq("status", "active").maybeSingle(),
    supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle(),
    supabase.from("services").select("*").eq("director_user_id", ownerUserId).maybeSingle(),
  ]);
  const role = (membership?.role ?? "staff") as StaffRole;
  return {
    supabase,
    user,
    ownerUserId,
    role,
    isManager: role === "director" || role === "2ic",
    isDirector: role === "director",
    isResponsiblePerson: role === "director" || !!membership?.is_responsible_person,
    serviceId: membership?.service_id ?? service?.id ?? null,
    service,
    myName: profile?.display_name ?? user.email ?? "Staff",
  };
}

export interface StaffListItem {
  user_id: string;
  name: string;
  role: string;
  status: string;
  created_at: string;
  removed_at: string | null;
  is_responsible_person: boolean;
  is_educational_leader: boolean;
  engagement_type: string;
  started_on: string | null;
}

export async function getServiceStaff(serviceId: string | null, includeRemoved = false): Promise<StaffListItem[]> {
  if (!serviceId) return [];
  const supabase = await createClient();
  let q = supabase.from("staff_memberships").select("*").eq("service_id", serviceId).order("created_at");
  if (!includeRemoved) q = q.eq("status", "active");
  const { data: rows } = await q;
  if (!rows?.length) return [];
  const { data: profiles } = await supabase.from("profiles").select("id, display_name").in("id", rows.map((r) => r.user_id));
  const names = new Map((profiles ?? []).map((p) => [p.id, p.display_name]));
  return rows.map((r) => ({
    user_id: r.user_id,
    name: names.get(r.user_id) ?? "(no profile)",
    role: r.role,
    status: r.status,
    created_at: r.created_at,
    removed_at: r.removed_at,
    is_responsible_person: r.is_responsible_person,
    is_educational_leader: r.is_educational_leader,
    engagement_type: r.engagement_type,
    started_on: r.started_on,
  }));
}

// ─── Notification deadlines (Regs 174–176, state reportable conduct schemes) ──

export const NOTIFICATION_KINDS: Record<
  RegulatoryNotificationKind,
  { label: string; hours?: number; businessDays?: number; days?: number; body: string; restricted?: boolean; help: string }
> = {
  serious_incident: { label: "Serious incident", hours: 24, body: "Regulatory authority (NQA ITS)", help: "Death, serious injury/illness needing a doctor or hospital, emergency services attended, a child missing or locked in/out, or taken without authority. Notify within 24 hours (s174, Reg 176)." },
  abuse_allegation: { label: "Physical/sexual abuse incident or allegation", hours: 24, body: "Regulatory authority (NQA ITS)", help: "Any incident, complaint or allegation that physical or sexual abuse of a child occurred or is occurring at the service. 24 hours since 1 Sep 2025 (Reg 176)." },
  complaint_serious_incident: { label: "Complaint alleging a serious incident", hours: 24, body: "Regulatory authority (NQA ITS)", help: "A complaint alleging a serious incident happened, or that the law was breached in a way that risks children. 24 hours (Reg 176)." },
  complaint_breach: { label: "Complaint alleging a breach of the Law", hours: 24, body: "Regulatory authority (NQA ITS)", help: "A complaint alleging the National Law or Regulations were contravened. 24 hours (Reg 176)." },
  wwcc_status_change: { label: "Staff WWCC status change", hours: 24, body: "Regulatory authority", help: "A worker tells you their Working With Children Check was suspended, cancelled, barred or changed. Tell the regulator within 24 hours (Regs 176B–176C; not QLD/WA)." },
  reportable_conduct: { label: "Reportable conduct allegation", businessDays: 3, body: "State oversight body (e.g. Social Services Regulator VIC, Office of the Children's Guardian NSW)", help: "Allegation of reportable conduct by an employee. Initial notice: VIC/TAS 3 business days, NSW/WA 7 business days, ACT 30 days, QLD from 1 Jul 2026. Check your state's scheme.", restricted: true },
  mandatory_report: { label: "Mandatory report (child protection)", hours: 0, body: "State child protection (e.g. DCJ Child Protection Helpline NSW, Child Protection VIC)", help: "Belief on reasonable grounds that a child is at risk of significant harm. Report as soon as practicable. Kept restricted: only the Director and the author can see it.", restricted: true },
  change_of_circumstances: { label: "Change of circumstances (provider / service)", days: 7, body: "Regulatory authority (NQA ITS)", help: "Changes to the nominated supervisor, persons with management or control, service hours, premises, etc. 7 or 14 days depending on the change (Regs 173–175)." },
  infectious_disease: { label: "Infectious disease outbreak", hours: 24, body: "Public health unit", help: "Notifiable disease or outbreak at the service. Notify the public health unit and give families notice (Reg 88)." },
  other: { label: "Other notification", days: 7, body: "As required", help: "Anything else that needs lodging with a timeframe." },
};

const STATE_REPORTABLE_DAYS: Record<string, number> = { vic: 3, tas: 3, nsw: 7, wa: 7, act: 30, qld: 5 };

function addBusinessDays(from: Date, days: number): Date {
  const d = new Date(from);
  let added = 0;
  while (added < days) {
    d.setDate(d.getDate() + 1);
    const wd = d.getDay();
    if (wd !== 0 && wd !== 6) added++;
  }
  return d;
}

export function notificationDueAt(kind: RegulatoryNotificationKind, aware: Date, jurisdiction?: string | null): Date {
  const k = NOTIFICATION_KINDS[kind];
  if (kind === "reportable_conduct") {
    const days = STATE_REPORTABLE_DAYS[jurisdiction ?? ""] ?? 3;
    return jurisdiction === "act" ? new Date(aware.getTime() + days * 86400000) : addBusinessDays(aware, days);
  }
  if (k.hours !== undefined) return new Date(aware.getTime() + k.hours * 3600000);
  if (k.businessDays) return addBusinessDays(aware, k.businessDays);
  return new Date(aware.getTime() + (k.days ?? 7) * 86400000);
}

export function timeLeftLabel(dueIso: string, now = Date.now()): { label: string; overdue: boolean; urgent: boolean } {
  const ms = new Date(dueIso).getTime() - now;
  const overdue = ms < 0;
  const abs = Math.abs(ms);
  const h = Math.floor(abs / 3600000);
  const d = Math.floor(h / 24);
  const text = d >= 2 ? `${d} days` : h >= 1 ? `${h} h ${Math.floor((abs % 3600000) / 60000)} min` : `${Math.floor(abs / 60000)} min`;
  return { label: overdue ? `Overdue by ${text}` : `${text} left`, overdue, urgent: !overdue && ms < 6 * 3600000 };
}

export function fmtDate(d: string | null | undefined): string {
  if (!d) return "—";
  const date = d.length === 10 ? new Date(d + "T00:00:00") : new Date(d);
  return date.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
}

export function fmtDateTime(d: string | null | undefined): string {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-AU", { timeZone: "Australia/Sydney", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
}

export function addMonths(dateStr: string, months: number): string {
  const d = new Date(dateStr + "T00:00:00");
  d.setMonth(d.getMonth() + months);
  return d.toLocaleDateString("en-CA");
}

/** "YYYY-MM-DDTHH:mm" typed at the centre (datetime-local) → a real instant. */
export function centreLocalToDate(local: string): Date {
  const guess = new Date(local + ":00Z");
  const part = new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Sydney", timeZoneName: "longOffset" })
    .formatToParts(guess)
    .find((p) => p.type === "timeZoneName")?.value;
  const off = part?.replace("GMT", "") || "+10:00";
  return new Date(local + ":00" + off);
}

/** An instant → "YYYY-MM-DDTHH:mm" in centre time, for datetime-local defaults. */
export function toCentreLocalInput(d: Date = new Date()): string {
  return d.toLocaleString("sv-SE", { timeZone: "Australia/Sydney" }).slice(0, 16).replace(" ", "T");
}
