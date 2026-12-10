import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { timeLeftLabel, addMonths } from "@/lib/supabase/regulatory";
import { todayInCentre } from "@/lib/dates";
import { sleepRiskDue } from "@/lib/sleepRisk";
import { screeningProgress } from "@/lib/staffScreening";

/** Legal deadlines that need someone's attention, shown on the dashboard. */
export default async function ComplianceAlerts({ ownerUserId }: { ownerUserId: string }) {
  const supabase = await createClient();
  const today = todayInCentre();
  const [{ data: notifs }, { data: lastDrill }, { data: auths }, { data: role }, { data: lastSleepRisk }] = await Promise.all([
    supabase.from("regulatory_notifications").select("id, title, due_at").eq("owner_user_id", ownerUserId).is("lodged_at", null).order("due_at"),
    supabase.from("emergency_drills").select("drill_date").eq("owner_user_id", ownerUserId).order("drill_date", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("personal_device_authorisations").select("id, review_due_on, ends_on").eq("owner_user_id", ownerUserId).is("revoked_at", null),
    supabase.rpc("my_service_owner_id"),
    supabase.from("sleep_risk_assessments").select("assessed_on").eq("owner_user_id", ownerUserId).order("assessed_on", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const alerts: { href: string; text: string; severe: boolean }[] = [];
  for (const n of notifs ?? []) {
    const t = timeLeftLabel(n.due_at);
    alerts.push({ href: "/notifications", text: `Regulator notification "${n.title}": ${t.label}`, severe: t.overdue || t.urgent });
  }
  const drillDue = lastDrill ? addMonths(lastDrill.drill_date, 3) : null;
  if (!drillDue || drillDue <= addMonths(today, 0)) {
    alerts.push({ href: "/drills", text: lastDrill ? "Emergency drill overdue (every 3 months, Reg 97)" : "No emergency drill recorded yet (every 3 months, Reg 97)", severe: true });
  } else if (drillDue <= addMonths(today, 1).slice(0, 10) && drillDue >= today) {
    alerts.push({ href: "/drills", text: `Next emergency drill due by ${new Date(drillDue + "T00:00:00").toLocaleDateString("en-AU")}`, severe: false });
  }
  // New staff (last 90 days) not yet screened and inducted to work with children.
  const since = new Date(Date.now() - 90 * 86400000).toISOString();
  const [{ data: svc }, { data: screening }] = await Promise.all([
    supabase.from("services").select("id").eq("director_user_id", ownerUserId).maybeSingle(),
    supabase.from("staff_screening").select("staff_user_id, checks, referees, induction").eq("owner_user_id", ownerUserId),
  ]);
  const { data: { user: me } } = await supabase.auth.getUser();
  const { data: myRole } = svc && me
    ? await supabase.from("staff_memberships").select("role").eq("service_id", svc.id).eq("user_id", me.id).eq("status", "active").maybeSingle()
    : { data: null };
  const isManager = myRole?.role === "director" || myRole?.role === "2ic";
  const { data: newStaff } = svc && isManager
    ? await supabase.from("staff_memberships").select("user_id, role, created_at").eq("service_id", svc.id).eq("status", "active").neq("role", "director").gte("created_at", since)
    : { data: [] as { user_id: string; role: string; created_at: string }[] };
  const scr = new Map((screening ?? []).map((r) => [r.staff_user_id, r]));
  const notReady = (newStaff ?? []).filter((m) => !screeningProgress(scr.get(m.user_id)).readyForChildren).length;
  if (notReady > 0) {
    alerts.push({ href: "/staff/screening", text: `${notReady} new staff member${notReady === 1 ? "" : "s"} not yet fully screened and inducted`, severe: false });
  }
  if (isManager) {
    // RLS limits this to managers; parents asking for another carer to get access.
    const { data: carerReqs } = await supabase.from("carer_access_requests").select("child_id").eq("owner_user_id", ownerUserId).eq("status", "pending").limit(20);
    if ((carerReqs ?? []).length > 0) {
      alerts.push({ href: `/children/${carerReqs![0].child_id}`, text: `${carerReqs!.length} family request${carerReqs!.length === 1 ? "" : "s"} for another carer to get app access`, severe: false });
    }
  }
  const sleepRisk = sleepRiskDue(lastSleepRisk?.assessed_on ?? null, today);
  if (sleepRisk.overdue) {
    alerts.push({ href: "/sleep/risk-assessment", text: lastSleepRisk ? "Sleep and rest risk assessment overdue (yearly, Reg 84C)" : "No sleep and rest risk assessment recorded (yearly, Reg 84C)", severe: true });
  } else if (sleepRisk.due) {
    alerts.push({ href: "/sleep/risk-assessment", text: `Sleep and rest risk assessment due by ${new Date(sleepRisk.nextDue + "T00:00:00").toLocaleDateString("en-AU")}`, severe: false });
  }
  for (const a of auths ?? []) {
    if (a.review_due_on < today || (a.ends_on && a.ends_on < today)) {
      alerts.push({ href: "/devices", text: "A personal device authorisation needs review or revoking", severe: true });
      break;
    }
  }
  if (!role || alerts.length === 0) return null;
  return (
    <div className="mb-6 space-y-2">
      {alerts.map((a, i) => (
        <Link
          key={i}
          href={a.href}
          className={`block rounded-2xl border px-4 py-3 text-sm font-medium ${
            a.severe ? "border-coral bg-coral/10 text-coral-dark" : "border-amber-300 bg-amber-50 text-amber-900"
          }`}
        >
          ⚖️ {a.text} →
        </Link>
      ))}
    </div>
  );
}
