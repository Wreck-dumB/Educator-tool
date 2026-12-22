import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getChildren } from "@/lib/supabase/children";
import { getAttendanceForDate } from "@/lib/supabase/attendance";
import { getRooms, getRoomStaffCountsForDate } from "@/lib/supabase/rooms";
import { getObservations } from "@/lib/supabase/observations";
import { getIncidentAlerts } from "@/lib/supabase/incidents";
import { getExpiringHealthPlans } from "@/lib/supabase/healthPlans";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import InChargeBar from "@/components/compliance/InChargeBar";
import ComplianceAlerts from "@/components/compliance/ComplianceAlerts";
import SleepCheckAlert from "@/components/compliance/SleepCheckAlert";
import { getUnreadStaffNotifications, markStaffNotificationsRead } from "@/lib/supabase/staffNotifications";
import { cardClass } from "@/lib/ui";
import { getRatioTiers, requiredEducators } from "@/lib/nqf";
import { todayInCentre } from "@/lib/dates";

export const metadata: Metadata = { title: "Dashboard · DR. SparkPlay" };

function todayLocal() {
  return todayInCentre();
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export default async function DashboardPage() {
  const date = todayLocal();
  const supabase = await createClient();
  const ownerUserId = await getMyServiceOwnerId();

  // This week = since Sunday midnight (server runs on centre time, TZ=Australia/Sydney).
  const thisWeekStart = new Date();
  thisWeekStart.setDate(thisWeekStart.getDate() - thisWeekStart.getDay());
  thisWeekStart.setHours(0, 0, 0, 0);

  const [children, records, rooms, staffCounts, [obsThisWeek, recentObs], incidentAlerts, expiringPlans, staffNotifs, absenceRes, serviceRow] = await Promise.all([
    getChildren(),
    getAttendanceForDate(date),
    getRooms(),
    getRoomStaffCountsForDate(date),
    // Only what the page shows: this week's (for "not observed yet") and the latest five.
    Promise.all([getObservations(undefined, { since: thisWeekStart.toISOString() }), getObservations(undefined, { limit: 5 })]),
    getIncidentAlerts(),
    getExpiringHealthPlans(30),
    getUnreadStaffNotifications(),
    ownerUserId
      ? supabase
          .from("parent_absence_notifications")
          .select("id, child_id, absence_date, reason, acknowledged_at")
          .eq("educator_user_id", ownerUserId)
          .gte("absence_date", date)
          .order("absence_date")
          .limit(20)
      : Promise.resolve({ data: [] }),
    ownerUserId
      ? supabase.from("services").select("jurisdiction").eq("director_user_id", ownerUserId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const jurisdiction = (serviceRow as { data: { jurisdiction: string | null } | null })?.data?.jurisdiction ?? "national";
  const RATIO_TIERS = getRatioTiers(jurisdiction);

  const absences = (absenceRes as { data: { id: string; child_id: string; absence_date: string; reason: string | null; acknowledged_at: string | null }[] | null }).data ?? [];
  const childNameById = new Map(children.map((c) => [c.id, c.first_name]));

  const signedIn = records.filter((r) => r.status === "signed_in");
  const signedInIds = new Set(signedIn.map((r) => r.child_id));
  const signedInChildren = children.filter((c) => signedInIds.has(c.id));

  const totalRequired = requiredEducators(signedInChildren, RATIO_TIERS);
  const totalStaff = staffCounts.reduce((s, c) => s + c.staff_count, 0);
  const inRatio = totalStaff >= totalRequired;

  const childrenWithoutObsThisWeek = children.filter(
    (c) => !obsThisWeek.some((o) => o.child_id === c.id)
  );

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-semibold text-coral-dark">{greeting()}</h1>
        <p className="mt-1 text-sm text-ink/70">{new Date().toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long" })}</p>
      </div>

      {ownerUserId && (
        <>
          <div className="mb-4">
            <InChargeBar ownerUserId={ownerUserId} />
          </div>
          <SleepCheckAlert ownerUserId={ownerUserId} />
          <ComplianceAlerts ownerUserId={ownerUserId} />
        </>
      )}

      {/* Staff notifications (material order alerts, birthdays, immunisation alerts, team discussions etc.) */}
      {staffNotifs.length > 0 && (
        <div className="mb-6 space-y-2">
          {staffNotifs.map((n) => {
            const style =
              n.type === "birthday_reminder"
                ? { border: "border-pink-300", bg: "bg-pink-50", icon: "🎂", textHead: "text-pink-900", textBody: "text-pink-800", btn: "bg-pink-400 hover:bg-pink-500", dismiss: "border-pink-400 text-pink-700 hover:bg-pink-100" }
                : n.type === "immunisation_overdue"
                ? { border: "border-coral/60", bg: "bg-coral/10", icon: "💉", textHead: "text-coral-dark", textBody: "text-coral-dark", btn: "bg-coral hover:bg-coral-dark", dismiss: "border-coral/60 text-coral-dark hover:bg-coral/10" }
                : n.type === "discussion_raised" || n.type === "discussion_decided"
                ? { border: "border-sky-300", bg: "bg-sky-50", icon: "💬", textHead: "text-sky-900", textBody: "text-sky-800", btn: "bg-sky-700 hover:bg-sky-800", dismiss: "border-sky-400 text-sky-800 hover:bg-sky-100" }
                : n.type === "meeting_action" || n.type === "meeting_minutes" || n.type === "family_feedback"
                ? { border: "border-sky-300", bg: "bg-sky-50", icon: n.type === "family_feedback" ? "💌" : "🗒️", textHead: "text-sky-900", textBody: "text-sky-800", btn: "bg-sky-700 hover:bg-sky-800", dismiss: "border-sky-400 text-sky-800 hover:bg-sky-100" }
                : n.type === "home_learning_tried"
                ? { border: "border-coral-light", bg: "bg-coral-light/30", icon: "📸", textHead: "text-coral-dark", textBody: "text-ink/80", btn: "bg-coral-dark hover:bg-coral", dismiss: "border-coral-light text-coral-dark hover:bg-coral-light/40" }
                : n.type === "broadcast_message"
                ? { border: "border-sage", bg: "bg-sage-light", icon: "📢", textHead: "text-sage-dark", textBody: "text-sage-dark/80", btn: "bg-sage hover:bg-sage-dark", dismiss: "border-sage text-sage-dark hover:bg-sage-light" }
                : { border: "border-amber-300", bg: "bg-amber-50", icon: "🛒", textHead: "text-amber-900", textBody: "text-amber-800", btn: "bg-amber-400 hover:bg-amber-500", dismiss: "border-amber-400 text-amber-700 hover:bg-amber-100" };
            return (
              <div key={n.id} className={`flex items-start gap-3 rounded-2xl border px-4 py-3 ${style.border} ${style.bg}`}>
                <span className="mt-0.5 text-lg">{style.icon}</span>
                <div className="flex-1">
                  <p className={`font-medium ${style.textHead}`}>{n.title}</p>
                  {n.body && <p className={`mt-0.5 text-sm ${style.textBody}`}>{n.body}</p>}
                </div>
                <div className="flex shrink-0 gap-2">
                  {n.href && (
                    <Link href={n.href} className={`rounded-full px-3 py-1 text-xs font-semibold text-white ${style.btn}`}>
                      Review →
                    </Link>
                  )}
                  <form action={async () => { "use server"; await markStaffNotificationsRead([n.id]); }}>
                    <button type="submit" className={`rounded-full border px-3 py-1 text-xs font-medium ${style.dismiss}`}>
                      Dismiss
                    </button>
                  </form>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Attendance summary */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Link href="/attendance" className={`${cardClass} p-4 hover:border-coral transition-colors`}>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink/70">On premises</p>
          <p className="mt-1 font-display text-4xl font-bold text-coral-dark">{signedIn.length}</p>
          <p className="text-xs text-ink/70">of {children.length} enrolled</p>
        </Link>

        <Link href="/attendance" className={`${cardClass} p-4 hover:border-coral transition-colors`}>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink/70">Ratio</p>
          <p className={`mt-1 font-display text-4xl font-bold ${inRatio ? "text-sage-dark" : "text-coral-dark"}`}>
            {totalStaff}/{totalRequired}
          </p>
          <p className={`text-xs font-medium ${inRatio ? "text-sage-dark" : "text-coral-dark"}`}>
            {signedIn.length === 0 ? "No children in" : inRatio ? "In ratio" : "Under ratio"}
          </p>
        </Link>

        <Link href="/observations" className={`${cardClass} p-4 hover:border-coral transition-colors sm:block hidden`}>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink/70">Obs this week</p>
          <p className="mt-1 font-display text-4xl font-bold text-coral-dark">{obsThisWeek.length}</p>
          <p className="text-xs text-ink/70">across {(() => { const n = new Set(obsThisWeek.map((o) => o.child_id)).size; return `${n} ${n === 1 ? "child" : "children"}`; })()}</p>
        </Link>
      </div>
      <p className="mt-1 text-[10px] text-ink/70">
        Ratio figures are for reference only — verify current ratios with your state regulatory authority.
      </p>

      {/* Rooms summary */}
      {rooms.length > 0 && (
        <div className={`mt-4 ${cardClass} p-4`}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-sm font-semibold text-ink">Rooms today</h2>
            <Link href="/attendance" className="text-xs text-coral-dark hover:underline">Roll call →</Link>
          </div>
          <div className="space-y-2">
            {rooms.map((room) => {
              const roomChildren = signedInChildren.filter((c) => c.room_id === room.id);
              const staffCount = staffCounts.find((s) => s.room_id === room.id)?.staff_count ?? 0;
              const req = requiredEducators(roomChildren, RATIO_TIERS);
              const ok = staffCount >= req || roomChildren.length === 0;
              return (
                <div key={room.id} className="flex items-center justify-between text-sm">
                  <span className="font-medium text-ink">{room.name}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-ink/70">{roomChildren.length} {roomChildren.length === 1 ? "child" : "children"}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${ok ? "bg-sage-light text-sage-dark" : "bg-coral-light text-coral-dark"}`}>
                      {staffCount}/{req} staff
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Health plan expiry alerts */}
      {expiringPlans.length > 0 && (
        <div className={`mt-4 border-l-4 border-amber bg-amber-light/40 p-4 rounded-2xl`}>
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-display text-sm font-semibold text-amber-dark">Health plans need review</h2>
            <Link href="/health-plans" className="text-xs text-amber-dark hover:underline">View all →</Link>
          </div>
          <ul className="space-y-1">
            {expiringPlans.map((p) => {
              // eslint-disable-next-line react-hooks/purity
              const days = Math.ceil((new Date(p.review_date!).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
              return (
                <li key={p.id} className="flex items-center gap-2 text-sm">
                  <span className="font-medium text-ink">{p.child_first_name}</span>
                  <span className="text-ink/70">— {p.plan_name}</span>
                  <span className={`ml-auto rounded-full px-2 py-0.5 text-xs font-semibold ${days < 0 ? "bg-coral-dark text-white" : "bg-amber-light text-amber-dark"}`}>
                    {days < 0 ? `Expired ${Math.abs(days)}d ago` : days === 0 ? "Due today" : `${days}d`}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Parent absence notifications */}
      {absences.length > 0 && (
        <div className={`mt-4 border-l-4 border-sage bg-sage-light/40 p-4 rounded-2xl`}>
          <h2 className="font-display text-sm font-semibold text-sage-dark mb-2">
            Parent absence notifications ({absences.filter((a) => !a.acknowledged_at).length} unread)
          </h2>
          <ul className="space-y-1.5">
            {absences.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 text-sm">
                <div className="flex items-center gap-2">
                  {!a.acknowledged_at && (
                    <span className="h-2 w-2 rounded-full bg-sage shrink-0" />
                  )}
                  <span className={`font-medium ${a.acknowledged_at ? "text-ink/70" : "text-ink"}`}>
                    {childNameById.get(a.child_id) ?? "Unknown child"}
                  </span>
                  <span className="text-ink/70">
                    {new Date(a.absence_date + "T00:00:00").toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" })}
                  </span>
                  {a.reason && <span className="text-ink/70">· {a.reason}</span>}
                </div>
                {!a.acknowledged_at && (
                  <form action={async () => {
                    "use server";
                    const s = await (await import("@/lib/supabase/server")).createClient();
                    const { ensureSaved } = await import("@/lib/actionError");
                    await ensureSaved(await s.from("parent_absence_notifications").update({ acknowledged_at: new Date().toISOString(), acknowledged_by: (await s.auth.getUser()).data.user?.id }).eq("id", a.id).select("id"), { expectRows: true });
                    const { revalidatePath } = await import("next/cache");
                    revalidatePath("/dashboard");
                  }}>
                    <button type="submit" className="shrink-0 rounded-full bg-sage-dark px-3 py-2 text-xs font-semibold text-white hover:bg-sage-dark/90">
                      Seen
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Behaviour pattern alerts */}
      {incidentAlerts.length > 0 && (
        <div className={`mt-4 border-l-4 border-coral bg-coral-light/40 p-4 rounded-2xl`}>
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-display text-sm font-semibold text-coral-dark">Behaviour frequency alert</h2>
            <Link href="/incident-reports" className="text-xs text-coral-dark hover:underline">View incidents →</Link>
          </div>
          <p className="text-xs text-ink/70 mb-3">
            These children have had an elevated number of incidents recently. Visit their support page for tailored strategies.
          </p>
          <div className="space-y-2">
            {incidentAlerts.map((alert) => (
              <div key={alert.childId} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-ink">{alert.childName}</span>
                  <span className="text-xs text-ink/70">
                    {alert.count7d > 0 && `${alert.count7d} in 7d`}
                    {alert.count7d > 0 && alert.count30d > alert.count7d && " · "}
                    {alert.count30d > alert.count7d && `${alert.count30d} in 30d`}
                  </span>
                </div>
                <Link
                  href={`/children/${alert.childId}/support`}
                  className="shrink-0 rounded-full bg-coral-dark px-3 py-1 text-xs font-semibold text-white hover:bg-coral-deep transition-colors"
                >
                  Support →
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Children not yet observed this week */}
      {childrenWithoutObsThisWeek.length > 0 && (
        <div className={`mt-4 ${cardClass} p-4`}>
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-display text-sm font-semibold text-ink">No observation yet this week</h2>
            <Link href="/observations" className="text-xs text-coral-dark hover:underline">Log one →</Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {childrenWithoutObsThisWeek.map((c) => (
              <Link
                key={c.id}
                href={`/observations?child=${c.id}`}
                className="rounded-full bg-amber-light px-3 py-1 text-xs font-medium text-amber-dark hover:bg-amber/20"
              >
                {c.first_name}
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Quick actions */}
      <div className={`mt-4 ${cardClass} p-4`}>
        <h2 className="font-display text-sm font-semibold text-ink mb-3">Quick actions</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {[
            { href: "/generate", icon: "✨", label: "Generate activity" },
            { href: "/observations", icon: "📝", label: "Log observation" },
            { href: "/attendance", icon: "📋", label: "Roll call" },
            { href: "/sleep", icon: "😴", label: "Sleep chart" },
            { href: "/food", icon: "🍎", label: "Food chart" },
            { href: "/nappy", icon: "🧷", label: "Nappy chart" },
          ].map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className="flex items-center gap-2 rounded-xl border border-coral-light px-3 py-2.5 text-sm font-medium text-ink/70 hover:border-coral hover:text-coral-dark transition-colors"
            >
              <span aria-hidden>{action.icon}</span>
              {action.label}
            </Link>
          ))}
        </div>
      </div>

      {/* Recent observations */}
      {recentObs.length > 0 && (
        <div className={`mt-4 ${cardClass}`}>
          <div className="flex items-center justify-between border-b border-coral-light px-4 py-3">
            <h2 className="font-display text-sm font-semibold text-ink">Recent observations</h2>
            <Link href="/observations" className="text-xs text-coral-dark hover:underline">All →</Link>
          </div>
          <ul className="divide-y divide-coral-light">
            {recentObs.slice(0, 5).map((o) => (
              <li key={o.id} className="px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-ink">{o.child_name}</p>
                  <p className="shrink-0 text-xs text-ink/70">{new Date(o.observed_at).toLocaleDateString()}</p>
                </div>
                <p className="mt-0.5 line-clamp-2 text-sm text-ink/70">{o.note_text}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
