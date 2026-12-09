import Link from "next/link";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import { KIND_LABELS, STATUS_LABELS, namesFor } from "@/lib/supabase/discussions";
import { cardClass } from "@/lib/ui";

export const metadata: Metadata = { title: "For discussion · DR. SparkPlay" };

export default async function DiscussionsPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show } = await searchParams;
  const showDecided = show === "decided";
  const supabase = await createClient();
  const owner = await getMyServiceOwnerId();
  let q = supabase
    .from("change_proposals")
    .select("id, kind, title, status, created_by, created_at, decided_at, quality_area_number, policy_id")
    .eq("owner_user_id", owner ?? "")
    .order("created_at", { ascending: false })
    .limit(100);
  q = showDecided ? q.neq("status", "open") : q.eq("status", "open");
  const { data: rows } = await q;
  const ids = (rows ?? []).map((r) => r.id);
  const { data: comments } = ids.length
    ? await supabase.from("change_proposal_comments").select("proposal_id").in("proposal_id", ids)
    : { data: [] as { proposal_id: string }[] };
  const commentCount = new Map<string, number>();
  for (const c of comments ?? []) commentCount.set(c.proposal_id, (commentCount.get(c.proposal_id) ?? 0) + 1);
  const names = await namesFor((rows ?? []).map((r) => r.created_by));

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-3xl font-semibold text-coral-dark">For discussion</h1>
      <p className="mt-1 text-sm text-ink/70">
        Proposed changes to policies and the QIP. Anyone on the team can add comments; the Director or 2IC makes the final decision.
        Raise a policy change from the policy itself (<strong>Change wording</strong>), and QIP points from the QIP or the daily check-in.
      </p>

      <div className="mt-4 flex gap-2 text-sm">
        <Link href="/discussions" className={`rounded-full px-3 py-1 font-semibold ${!showDecided ? "bg-coral-dark text-white" : "border border-coral-light text-coral-dark"}`}>
          Open
        </Link>
        <Link href="/discussions?show=decided" className={`rounded-full px-3 py-1 font-semibold ${showDecided ? "bg-coral-dark text-white" : "border border-coral-light text-coral-dark"}`}>
          Decided
        </Link>
      </div>

      {(rows ?? []).length === 0 ? (
        <p className={`mt-6 p-5 text-sm text-ink/70 ${cardClass}`}>
          {showDecided ? "Nothing decided yet." : "Nothing is waiting for discussion."}
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {(rows ?? []).map((r) => (
            <li key={r.id}>
              <Link href={`/discussions/${r.id}`} className={`block p-4 hover:border-coral ${cardClass}`}>
                <p className="text-xs font-semibold uppercase tracking-wide text-sage-dark">
                  {KIND_LABELS[r.kind] ?? r.kind}
                  {r.quality_area_number ? ` · QA${r.quality_area_number}` : ""}
                  {showDecided ? ` · ${STATUS_LABELS[r.status]}` : ""}
                </p>
                <p className="mt-0.5 font-semibold text-ink">{r.title}</p>
                <p className="mt-1 text-xs text-ink/70">
                  Raised by {names.get(r.created_by) ?? "a team member"} on {new Date(r.created_at).toLocaleDateString("en-AU", { timeZone: "Australia/Sydney" })}
                  {" · "}
                  {commentCount.get(r.id) ?? 0} comment{(commentCount.get(r.id) ?? 0) === 1 ? "" : "s"}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
