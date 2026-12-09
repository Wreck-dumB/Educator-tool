import Link from "next/link";
import { notFound } from "next/navigation";
import { getPolicy } from "@/lib/supabase/policies";
import PrintButton from "@/components/PrintButton";
import PolicySteps from "@/components/PolicySteps";
import { markPolicyReviewed, notifyFamiliesOfPolicyChange } from "../actions";
import { errorBannerClass, successBannerClass, inputClass } from "@/lib/ui";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { namesFor } from "@/lib/supabase/discussions";
import PolicySnapshotView from "@/components/PolicySnapshotView";

export const metadata: Metadata = { title: "Policies details · DR. SparkPlay" };

export default async function PolicyDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const { id } = await params;
  const { error, ok } = await searchParams;
  const policy = await getPolicy(id);
  if (!policy) notFound();
  const supabase = await createClient();
  const [{ data: versions }, { data: openProposals }] = await Promise.all([
    supabase.from("policy_versions").select("*").eq("policy_id", id).order("created_at", { ascending: false }).limit(50),
    supabase.from("change_proposals").select("id, title, created_at").eq("policy_id", id).eq("status", "open").order("created_at", { ascending: false }),
  ]);
  const names = await namesFor((versions ?? []).map((v) => v.changed_by));

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 print:px-0 print:py-0">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <Link href="/policies" className="text-sm text-coral-dark hover:underline">
          ← Back
        </Link>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/policies/${policy.id}/edit`}
            className="rounded-full bg-coral-dark px-4 py-2 text-sm font-semibold text-white hover:bg-coral-deep"
          >
            ✏️ Change wording
          </Link>
          <a
            href={`/api/policies/${policy.id}/export-docx`}
            className="rounded-full border-2 border-sage px-4 py-2 text-sm font-semibold text-sage-dark transition-colors hover:bg-sage-light"
          >
            ⬇️ Download Word (.docx)
          </a>
          <PrintButton />
        </div>
      </div>

      <div className="mt-4 print:mt-0">
        <p className="text-xs font-medium uppercase tracking-wide text-sage-dark print:text-black">{policy.category}</p>
        <h1 className="font-display text-2xl font-semibold text-coral-dark print:text-black">{policy.title}</h1>
        <p className="mt-1 text-sm text-ink/70 print:text-black">
          Drafted {new Date(policy.created_at).toLocaleDateString("en-AU")}
          {policy.updated_at ? ` · Last changed ${new Date(policy.updated_at).toLocaleDateString("en-AU")} (version ${policy.version})` : ""}
        </p>

        {(openProposals ?? []).length > 0 && (
          <div className="mt-3 rounded-xl border border-amber-dark/30 bg-amber-light p-3 text-sm text-amber-dark print:hidden">
            <p className="font-semibold">Proposed changes being discussed</p>
            <ul className="mt-1 list-disc pl-4">
              {(openProposals ?? []).map((pr) => (
                <li key={pr.id}>
                  <Link href={`/discussions/${pr.id}`} className="underline">{pr.title}</Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="mt-4 rounded-xl bg-amber-light p-3 text-xs text-amber-dark print:rounded-none print:border print:border-black print:bg-white print:text-black">
          This is a <strong>starting draft</strong>. It must be reviewed, customised, and formally approved
          by your approved provider or nominated supervisor before adoption as a service policy.
        </p>

        {policy.purpose && (
          <>
            <p className="mt-4 text-sm font-medium text-ink print:text-black">Purpose</p>
            <p className="mt-1 text-sm text-ink/80 print:text-black">{policy.purpose}</p>
          </>
        )}

        {policy.scope && (
          <>
            <p className="mt-4 text-sm font-medium text-ink print:text-black">Scope</p>
            <p className="mt-1 text-sm text-ink/80 print:text-black">{policy.scope}</p>
          </>
        )}

        {policy.procedure_steps.length > 0 && (
          <>
            <p className="mt-4 text-sm font-medium text-ink print:text-black">Procedure</p>
            <PolicySteps steps={policy.procedure_steps} />
          </>
        )}

        {policy.related_legislation.length > 0 && (
          <>
            <p className="mt-4 text-sm font-medium text-ink print:text-black">Related legislation / areas</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-ink/80 print:text-black">
              {policy.related_legislation.map((l, idx) => (
                <li key={idx}>{l}</li>
              ))}
            </ul>
          </>
        )}

        {policy.suggested_additions.length > 0 && (
          <div className="mt-4 rounded-xl bg-amber-light p-3 print:rounded-none print:border print:border-black print:bg-white">
            <p className="text-sm font-medium text-amber-dark print:text-black">
              Worth considering — not yet reflected in this draft
            </p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-sm text-amber-dark/90 print:text-black">
              {policy.suggested_additions.map((s, idx) => (
                <li key={idx}>{s}</li>
              ))}
            </ul>
          </div>
        )}

        {error && <p className={`${errorBannerClass} print:hidden`}>{error}</p>}
        {ok && <p className={`${successBannerClass} print:hidden`}>{ok}</p>}
        <details className="mt-4 rounded-xl border border-coral-light p-3 print:hidden">
          <summary className="cursor-pointer text-sm font-semibold text-ink">
            Notify families of a change {policy.families_notified_at ? `(last: ${new Date(policy.families_notified_at).toLocaleDateString("en-AU")}, effective ${policy.change_effective_from ?? "?"})` : ""}
          </summary>
          <form action={notifyFamiliesOfPolicyChange} className="mt-2 space-y-2">
            <input type="hidden" name="id" value={policy.id} />
            <textarea name="change_summary" required rows={2} placeholder="What is changing and how it affects families" className={inputClass} />
            <label className="block text-xs text-ink/70">Change takes effect (at least 14 days away)
              <input type="date" name="change_effective_from" required className={inputClass} />
            </label>
            <label className="flex items-center gap-2 text-xs text-ink/70">
              <input type="checkbox" name="urgent_safety" /> Urgent change needed for children&apos;s safety (less than 14 days allowed)
            </label>
            <button className="rounded-full bg-coral-dark px-4 py-1.5 text-xs font-semibold text-white">Notify all families</button>
          </form>
        </details>
        {(versions ?? []).length > 0 && (
          <details className="mt-4 rounded-xl border border-coral-light p-3 print:hidden">
            <summary className="cursor-pointer text-sm font-semibold text-ink">Version history ({(versions ?? []).length} earlier version{(versions ?? []).length === 1 ? "" : "s"})</summary>
            <ul className="mt-2 space-y-2">
              {(versions ?? []).map((v) => (
                <li key={v.id}>
                  <details className="rounded-lg bg-cream p-2">
                    <summary className="cursor-pointer text-xs text-ink/80">
                      Replaced {new Date(v.created_at).toLocaleString("en-AU", { timeZone: "Australia/Sydney", dateStyle: "medium", timeStyle: "short" })} by {names.get(v.changed_by) ?? "a team member"}
                      {v.change_note ? `: ${v.change_note}` : ""}
                    </summary>
                    <p className="mt-2 text-xs text-ink/70">The policy as it was before that change:</p>
                    <PolicySnapshotView snapshot={v.snapshot} />
                  </details>
                </li>
              ))}
            </ul>
          </details>
        )}
        <details className="mt-4 print:hidden">
          <summary className="cursor-pointer text-xs text-ink/70">What was originally described</summary>
          <p className="mt-1 text-xs text-ink/70">{policy.your_input}</p>
        </details>

        <div className="mt-10 break-inside-avoid border-t border-ink/20 pt-4 text-sm text-ink/80 print:text-black">
          <div className="flex items-center justify-between print:hidden">
            <p className="font-medium">
              {policy.reviewed_at ? (
                <span className="text-sage-dark">✓ Reviewed {new Date(policy.reviewed_at).toLocaleDateString()}</span>
              ) : (
                <span className="text-amber-dark">Unreviewed draft</span>
              )}
            </p>
            {!policy.reviewed_at && (
              <form action={markPolicyReviewed}>
                <input type="hidden" name="id" value={policy.id} />
                <button type="submit" className="text-xs font-medium text-sage-dark hover:underline">
                  Mark as reviewed
                </button>
              </form>
            )}
          </div>
          <p className="mt-4 font-medium">Approval</p>
          <div className="mt-4 grid grid-cols-2 gap-x-8 gap-y-6">
            <div>
              <p className="border-b border-ink/40 pb-6"></p>
              <p className="mt-1 text-xs text-ink/70 print:text-black">Approved by (name)</p>
            </div>
            <div>
              <p className="border-b border-ink/40 pb-6"></p>
              <p className="mt-1 text-xs text-ink/70 print:text-black">Position / role</p>
            </div>
            <div>
              <p className="border-b border-ink/40 pb-6"></p>
              <p className="mt-1 text-xs text-ink/70 print:text-black">Signature</p>
            </div>
            <div>
              <p className="border-b border-ink/40 pb-6"></p>
              <p className="mt-1 text-xs text-ink/70 print:text-black">Date / next review date</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
