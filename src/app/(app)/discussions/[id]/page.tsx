import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireStaffContext } from "@/lib/supabase/regulatory";
import { KIND_LABELS, STATUS_LABELS, namesFor } from "@/lib/supabase/discussions";
import { changedLines } from "@/lib/policyEdits";
import TrackedChange from "@/components/TrackedChange";
import { cardClass, errorBannerClass, inputClass, primaryButtonClass, secondaryButtonClass, successBannerClass } from "@/lib/ui";
import { addProposalComment, decideProposal, withdrawProposal } from "../actions";

export const metadata: Metadata = { title: "Discussion · DR. SparkPlay" };

const QIP_STATUS: Record<string, string> = { not_started: "Not started", in_progress: "In progress", achieved: "Achieved" };

export default async function DiscussionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const { id } = await params;
  const { error, ok } = await searchParams;
  const ctx = await requireStaffContext();
  const { data: p } = await ctx.supabase.from("change_proposals").select("*").eq("id", id).eq("owner_user_id", ctx.ownerUserId).maybeSingle();
  if (!p) notFound();

  const [{ data: comments }, policyRes, itemRes] = await Promise.all([
    ctx.supabase.from("change_proposal_comments").select("*").eq("proposal_id", id).order("created_at"),
    p.policy_id ? ctx.supabase.from("policies").select("id, title, version").eq("id", p.policy_id).maybeSingle() : Promise.resolve({ data: null }),
    p.qip_item_id ? ctx.supabase.from("qip_items").select("id, description, status, quality_area_number").eq("id", p.qip_item_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const policy = policyRes.data as { id: string; title: string; version: number } | null;
  const item = itemRes.data as { id: string; description: string; status: string; quality_area_number: number } | null;
  const names = await namesFor([p.created_by, p.decided_by, ...(comments ?? []).map((c) => c.author_user_id)]);
  const when = (iso: string) => new Date(iso).toLocaleString("en-AU", { timeZone: "Australia/Sydney", dateStyle: "medium", timeStyle: "short" });

  const policyChange = p.kind === "policy" && p.proposed && "policy" in p.proposed ? p.proposed : null;
  const lines = policyChange ? changedLines(policyChange.base, policyChange.policy) : [];
  const stale = !!policyChange && !!policy && policy.version !== p.base_version;
  const isOpen = p.status === "open";

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/discussions" className="text-sm text-coral-dark hover:underline">← For discussion</Link>
      <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-sage-dark">
        {KIND_LABELS[p.kind] ?? p.kind}
        {p.quality_area_number ? ` · QA${p.quality_area_number}` : ""}
        {p.checkin_date ? ` · check-in ${new Date(p.checkin_date + "T12:00:00").toLocaleDateString("en-AU")}` : ""}
      </p>
      <h1 className="font-display text-2xl font-semibold text-coral-dark">{p.title}</h1>
      <p className="mt-1 text-sm text-ink/70">
        Raised by {names.get(p.created_by) ?? "a team member"}, {when(p.created_at)} ·{" "}
        <span className={isOpen ? "font-semibold text-amber-dark" : "font-semibold text-ink"}>{STATUS_LABELS[p.status]}</span>
      </p>

      {error && <p className={errorBannerClass} role="alert">{error}</p>}
      {ok && <p className={successBannerClass}>{ok}</p>}

      {p.details && <p className={`mt-4 whitespace-pre-wrap p-4 text-sm text-ink/90 ${cardClass}`}>{p.details}</p>}

      {policyChange && (
        <section className={`mt-4 p-4 ${cardClass}`}>
          <h2 className="font-semibold text-ink">
            Proposed wording changes{policy ? <> to <Link href={`/policies/${policy.id}`} className="text-coral-dark underline">{policy.title}</Link></> : null}
          </h2>
          <p className="mt-1 text-xs text-ink/70">
            Red struck-through words would be removed; green underlined words added. Only these lines change. Everything else stays word for word.
          </p>
          {stale && isOpen && (
            <p className="mt-2 rounded-xl bg-amber-light p-2 text-xs text-amber-dark">
              The policy has been changed since this was proposed. It can still be discussed, but to apply it someone needs to raise it again on the current wording.
            </p>
          )}
          <ul className="mt-3 space-y-3">
            {lines.map((l, i) => (
              <li key={i} className="border-l-4 border-coral-light pl-3">
                <p className="text-xs font-semibold text-ink/70">{l.label}</p>
                <TrackedChange before={l.before} after={l.after} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {p.kind === "qip_item" && item && (
        <section className={`mt-4 p-4 text-sm ${cardClass}`}>
          <p className="text-xs font-semibold text-ink/70">QIP item (QA{item.quality_area_number}) · currently {QIP_STATUS[item.status] ?? item.status}</p>
          <p className="mt-1 text-ink">{item.description}</p>
          {p.proposed && "status" in p.proposed && (
            <p className="mt-2 font-medium text-ink">Suggested status: {QIP_STATUS[p.proposed.status]}</p>
          )}
        </section>
      )}

      <section id="comments" className="mt-6">
        <h2 className="font-semibold text-ink">Team comments</h2>
        {(comments ?? []).length === 0 ? (
          <p className="mt-2 text-sm text-ink/70">No comments yet.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {(comments ?? []).map((c) => (
              <li key={c.id} className={`p-3 ${cardClass}`}>
                <p className="text-xs text-ink/70">
                  <span className="font-semibold text-ink">{names.get(c.author_user_id) ?? "Team member"}</span> · {when(c.created_at)}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{c.body}</p>
              </li>
            ))}
          </ul>
        )}
        {isOpen && (
          <form action={addProposalComment} className="mt-3">
            <input type="hidden" name="proposal_id" value={p.id} />
            <label htmlFor="body" className="block text-sm font-medium text-ink/70">Add a comment</label>
            <textarea id="body" name="body" required maxLength={3000} rows={3} className={inputClass} placeholder="Your view, a concern, or a suggested tweak…" />
            <button className={`mt-2 ${secondaryButtonClass}`}>Post comment</button>
          </form>
        )}
      </section>

      {!isOpen && (
        <section className={`mt-6 p-4 text-sm ${cardClass}`}>
          <p className="font-semibold text-ink">
            {STATUS_LABELS[p.status]}
            {p.decided_by ? ` by ${names.get(p.decided_by) ?? "the Director/2IC"}` : ""}
            {p.decided_at ? `, ${when(p.decided_at)}` : ""}
          </p>
          {p.decision_note && <p className="mt-1 whitespace-pre-wrap text-ink/80">{p.decision_note}</p>}
        </section>
      )}

      {isOpen && ctx.isManager && (
        <section className={`mt-6 p-4 ${cardClass}`}>
          <h2 className="font-semibold text-ink">Final decision</h2>
          <form action={decideProposal} className="mt-2 space-y-3">
            <input type="hidden" name="proposal_id" value={p.id} />
            <label className="block text-sm text-ink/70">
              Decision note (shown to the team; needed if declining)
              <textarea name="decision_note" rows={2} maxLength={2000} className={inputClass} />
            </label>
            {(p.kind === "qip_checkin" || p.kind === "qip_general") && (
              <label className="flex items-center gap-2 text-sm text-ink/80">
                <input type="checkbox" name="add_to_qip" defaultChecked /> If accepted, add it to the QIP as an improvement item
              </label>
            )}
            <div className="flex flex-wrap gap-2">
              <button name="decision" value="accepted" disabled={stale} className={primaryButtonClass}>
                {p.kind === "policy" ? "Accept and update the policy" : "Accept"}
              </button>
              <button name="decision" value="declined" className={secondaryButtonClass}>Decline</button>
            </div>
          </form>
        </section>
      )}
      {isOpen && !ctx.isManager && (
        <p className="mt-6 text-sm text-ink/70">The Director or 2IC will make the final decision after the team has had its say.</p>
      )}
      {isOpen && p.created_by === ctx.user.id && (
        <form action={withdrawProposal} className="mt-3">
          <input type="hidden" name="proposal_id" value={p.id} />
          <button className="text-xs font-medium text-coral-dark hover:underline">Withdraw this</button>
        </form>
      )}
    </div>
  );
}
