import Link from "next/link";
import { getIdeasForChild } from "@/lib/supabase/homeLearning";
import SuggestForHomeButton from "@/components/SuggestForHomeButton";
import { cardClass } from "@/lib/ui";

// SparkPlay Learning panel on a child's profile: suggest a new idea for the
// family, and see drafts and ideas already sent.
export default async function HomeLearningPanel({ childId, childName }: { childId: string; childName: string }) {
  const ideas = await getIdeasForChild(childId);
  const drafts = ideas.filter((i) => i.status === "draft");
  const sent = ideas.filter((i) => i.status === "sent");

  return (
    <div className={`mt-6 p-5 ${cardClass} print:hidden`}>
      <h2 className="font-display text-lg font-semibold text-ink">✨ SparkPlay Learning</h2>
      <p className="mb-4 text-xs text-ink/70">
        Play ideas for {childName}&apos;s family to try at home, built from {childName}&apos;s interests, shared
        observations and milestones. The family sees them under SparkPlay at Home.
      </p>

      <SuggestForHomeButton childId={childId} childName={childName} showSupportNeedsOption />

      {drafts.length > 0 && (
        <div className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-ink/70">Waiting to be checked</h3>
          <ul className="mt-2 space-y-1">
            {drafts.map((i) => (
              <li key={i.id}>
                <Link href={`/home-learning/${i.id}`} className="text-sm text-coral-dark hover:underline">
                  {i.title} → check and send
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {sent.length > 0 && (
        <div className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-ink/70">Sent to the family</h3>
          <ul className="mt-2 space-y-1">
            {sent.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 text-sm">
                <Link href={`/home-learning/${i.id}`} className="text-ink/80 hover:text-coral-dark hover:underline">
                  {i.title}
                </Link>
                <span className="shrink-0 text-xs text-ink/70">
                  {i.family_saved_at ? "Saved by family · " : i.family_dismissed_at ? "Not for them · " : ""}
                  {i.sent_at ? new Date(i.sent_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" }) : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
