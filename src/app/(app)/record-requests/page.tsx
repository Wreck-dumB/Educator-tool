import type { Metadata } from "next";
import { requireStaffContext, fmtDate } from "@/lib/supabase/regulatory";
import { cardClass, inputClass, primaryButtonClass, errorBannerClass } from "@/lib/ui";
import { respondToRequest } from "./actions";

export const metadata: Metadata = { title: "Record Requests · DR. SparkPlay" };

// Server-rendered per request, so "now" is the request time.
const requestTime = () => Date.now();

export default async function RecordRequestsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const ctx = await requireStaffContext();
  const { data: reqs } = await ctx.supabase.from("record_access_requests").select("*").eq("owner_user_id", ctx.ownerUserId).order("created_at", { ascending: false });
  const childIds = [...new Set((reqs ?? []).map((r) => r.child_id))];
  const { data: kids } = childIds.length
    ? await ctx.supabase.from("children").select("id, first_name, court_orders_held").in("id", childIds)
    : { data: [] as { id: string; first_name: string; court_orders_held: boolean }[] };
  const kid = new Map((kids ?? []).map((k) => [k.id, k]));

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-3xl font-semibold text-coral-dark">Record requests</h1>
      <p className="mt-1 text-sm text-ink/70">
        Regulation 177 lets a parent see their child&apos;s records on request. Before you share: remove other
        children&apos;s and families&apos; details, check any court or parenting orders, and reply within 30 days
        (Australian Privacy Principle 12). Children&apos;s files can be printed from the child&apos;s page.
      </p>
      {error && <p className={errorBannerClass}>{error}</p>}
      <div className="mt-6 space-y-3">
        {(reqs ?? []).length === 0 && <p className={`p-4 text-sm text-ink/70 ${cardClass}`}>No requests.</p>}
        {(reqs ?? []).map((r) => {
          const k = kid.get(r.child_id);
          const due = new Date(new Date(r.created_at).getTime() + 30 * 86400000);
          const overdue = r.status === "open" && due.getTime() < requestTime();
          return (
            <div key={r.id} className={`${cardClass} p-4 text-sm ${overdue ? "border-coral" : ""}`}>
              <p className="font-medium text-ink">{k?.first_name ?? "Child"} · asked {fmtDate(r.created_at)}{r.status === "open" ? ` · reply by ${fmtDate(due.toISOString())}` : ""}</p>
              {k?.court_orders_held && <p className="text-xs font-semibold text-coral-dark">⚠ Court or parenting orders are on file for this child. Check them before sharing.</p>}
              <p className="text-ink/70">{r.records_requested}</p>
              {r.status !== "open" ? (
                <p className="mt-1 text-xs text-ink/70">Answered {fmtDate(r.responded_at)}: {r.status.replace("_", " ")}{r.response_notes ? ` — ${r.response_notes}` : ""}</p>
              ) : (
                ctx.isManager && (
                  <form action={respondToRequest} className="mt-2 grid gap-2 sm:grid-cols-3">
                    <input type="hidden" name="id" value={r.id} />
                    <select aria-label="Status" name="status" className={inputClass}>
                      <option value="provided">Provided</option>
                      <option value="partly_provided">Partly provided</option>
                      <option value="refused">Not provided</option>
                    </select>
                    <input name="response_notes" placeholder="Message to the family" className={`${inputClass} sm:col-span-2`} />
                    <button className={`${primaryButtonClass} sm:col-span-3`}>Send reply</button>
                  </form>
                )
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
