import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getMyLinkedChildren } from "@/lib/supabase/children";
import { cardClass, inputClass, primaryButtonClass, errorBannerClass, successBannerClass } from "@/lib/ui";
import { requestRecords } from "./actions";

export const metadata: Metadata = { title: "Your child's records · DR. SparkPlay" };

const STATUS: Record<string, string> = { open: "Waiting", provided: "Provided", partly_provided: "Partly provided", refused: "Not provided" };

export default async function ParentRecordsPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const { error, ok } = await searchParams;
  const supabase = await createClient();
  const children = await getMyLinkedChildren();
  const { data: reqs } = await supabase.from("record_access_requests").select("*").order("created_at", { ascending: false });
  const nameOf = new Map(children.map((c) => [c.id, c.first_name]));

  return (
    <div>
      <h1 className="font-display text-3xl font-semibold text-coral-dark">Your child&apos;s records</h1>
      <p className="mt-1 text-sm text-ink/70">
        You can ask to see the records the service keeps about your child, such as attendance, incident, medication
        and health records (Regulation 177). The service may need to remove other people&apos;s information, and
        some access can be limited by a court order.
      </p>
      {error && <p className={errorBannerClass}>{error}</p>}
      {ok && <p className={successBannerClass}>Request sent. The service will reply here.</p>}
      <form action={requestRecords} className={`mt-6 space-y-3 p-5 ${cardClass}`}>
        <label htmlFor="records-child" className="block text-sm font-medium text-ink/70">Child</label>
        <select id="records-child" name="child_id" required className={inputClass}>
          {children.map((c) => <option key={c.id} value={c.id}>{c.first_name}</option>)}
        </select>
        <label htmlFor="records-what" className="block text-sm font-medium text-ink/70">Which records would you like?</label>
        <textarea id="records-what" name="records_requested" rows={3} required placeholder="e.g. All incident records from this year, and the medication record for March" className={inputClass} />
        <button className={primaryButtonClass}>Send request</button>
      </form>
      <div className="mt-6 space-y-2">
        {(reqs ?? []).map((r) => (
          <div key={r.id} className={`p-4 text-sm ${cardClass}`}>
            <p className="font-medium text-ink">{nameOf.get(r.child_id) ?? "Child"} · {STATUS[r.status]}</p>
            <p className="text-ink/70">{r.records_requested}</p>
            <p className="text-xs text-ink/70">Asked {new Date(r.created_at).toLocaleDateString("en-AU")}</p>
            {r.response_notes && <p className="mt-1 rounded-lg bg-cream p-2 text-ink/80">{r.response_notes}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
