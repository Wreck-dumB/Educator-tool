import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPolicy } from "@/lib/supabase/policies";
import { getMyStaffRole } from "@/lib/supabase/staff";
import { snapshotOf } from "@/lib/policyEdits";
import PolicyEditor from "./PolicyEditor";

export const metadata: Metadata = { title: "Change policy wording · DR. SparkPlay" };

export default async function EditPolicyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [policy, role] = await Promise.all([getPolicy(id), getMyStaffRole()]);
  if (!policy) notFound();
  return (
    <div className="mx-auto max-w-3xl">
      <Link href={`/policies/${id}`} className="text-sm text-coral-dark hover:underline">← Back to the policy</Link>
      <h1 className="mt-2 font-display text-2xl font-semibold text-coral-dark">Change wording: {policy.title}</h1>
      <p className="mt-1 text-sm text-ink/70">
        For amendments to <strong>your</strong> policy: change a word, a sentence or a step without rewriting the whole thing.
      </p>
      <div className="mt-4">
        <PolicyEditor policyId={id} original={snapshotOf(policy)} version={policy.version ?? 1} canSaveNow={role === "director" || role === "2ic"} />
      </div>
    </div>
  );
}
