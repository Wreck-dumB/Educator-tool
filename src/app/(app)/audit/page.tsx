import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMyStaffRole } from "@/lib/supabase/staff";
import { getAuditLog } from "@/lib/supabase/auditLog";
import { cardClass } from "@/lib/ui";
import { namesFor } from "@/lib/supabase/discussions";

export const metadata: Metadata = { title: "Audit Log · DR. SparkPlay" };

const ACTION_LABELS: Record<string, string> = {
  view_incident_reports: "Viewed incident reports",
  view_child_record: "Viewed child record",
  view_child_documents: "Viewed child documents",
  view_permission_slip_signatures: "Viewed permission slip signatures",
  export_child_portfolio: "Exported child portfolio",
  reset_two_step_login: "Reset a staff member's two-step login",
};

// Devices are recorded from migration 0104; earlier entries have none.
const DEVICE_LOGGED_FROM = "2026-12-10T03:45:37Z";

function fmt(ts: string) {
  return new Date(ts).toLocaleString("en-AU", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export default async function AuditLogPage() {
  const myRole = await getMyStaffRole();
  if (myRole !== "director") redirect("/dashboard");

  const entries = await getAuditLog(500);
  const names = await namesFor(entries.map((e) => e.actor_user_id));

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-3xl font-semibold text-coral-dark">Audit log</h1>
      <p className="mt-1 text-sm text-ink/70">
        Record of who accessed sensitive records and when. Director-only. Entries are permanent and
        cannot be edited or deleted. Retained for 7 years.
      </p>

      {entries.length === 0 && (
        <p className="mt-8 text-center text-sm text-ink/70">No audit entries yet.</p>
      )}

      {entries.length > 0 && (
        <div className={`mt-6 ${cardClass} overflow-hidden`}>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-ink/10 bg-ink/5">
                <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-ink/70">
                  When
                </th>
                <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-ink/70">
                  Action
                </th>
                <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-ink/70 hidden sm:table-cell">
                  Target
                </th>
                <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-ink/70 hidden md:table-cell">
                  Staff member
                </th>
                <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-ink/70 hidden md:table-cell">
                  Device
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/5">
              {entries.map((entry) => (
                <tr key={entry.id} className="hover:bg-ink/3">
                  <td className="px-4 py-2.5 text-xs text-ink/70 whitespace-nowrap">
                    {fmt(entry.created_at)}
                  </td>
                  <td className="px-4 py-2.5 text-xs font-medium text-ink">
                    {ACTION_LABELS[entry.action] ?? entry.action}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-ink/70 hidden sm:table-cell">
                    {entry.target_label ?? entry.target_type ?? "—"}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-ink/70 hidden md:table-cell">
                    {names.get(entry.actor_user_id) ?? <span className="font-mono">{entry.actor_user_id.slice(0, 8)}&hellip;</span>}
                  </td>
                  <td className="px-4 py-2.5 text-xs hidden md:table-cell">
                    {entry.created_at < DEVICE_LOGGED_FROM ? (
                      <span className="text-ink/70">—</span>
                    ) : entry.device_label ? (
                      <span className="text-ink/70">{entry.device_label}</span>
                    ) : (
                      <span className="text-coral-dark" title="Not a registered centre device (personal or unregistered)">Not a centre device</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-4 text-xs text-ink/70">
        Showing last {entries.length} entries. Staff IDs are shown rather than names to remain accurate
        even if a staff member&apos;s display name changes.
      </p>
    </div>
  );
}
