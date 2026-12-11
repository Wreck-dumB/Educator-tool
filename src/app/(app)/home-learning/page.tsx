import Link from "next/link";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getShiftAccess } from "@/lib/supabase/shiftAccess";
import ShiftLockedNotice from "@/components/ShiftLockedNotice";
import FromHomePost from "@/components/FromHomePost";
import { successBannerClass } from "@/lib/ui";
import { getTriesForIdeas, getRecentTries } from "@/lib/supabase/homeLearningTries";

export const metadata: Metadata = { title: "From Home · DR. SparkPlay" };

const ninetyDaysAgo = () => new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();

// "From Home": what families tell the centre after trying a SparkPlay at
// Home idea. Evidence of partnerships with families (NQS Quality Area 6).
export default async function FromHomePage({ searchParams }: { searchParams: Promise<{ replied?: string }> }) {
  const { replied } = await searchParams;
  const access = await getShiftAccess();
  if (access.restricted && !access.allowed) return <ShiftLockedNotice />;

  const supabase = await createClient();
  const since = ninetyDaysAgo();
  const [recent, { count: sentCount }] = await Promise.all([
    getRecentTries(60),
    supabase
      .from("home_learning_ideas")
      .select("id", { count: "exact", head: true })
      .eq("status", "sent")
      .gte("sent_at", since),
  ]);
  const withPhotos = await getTriesForIdeas([...new Set(recent.map((r) => r.idea_id))], "staff");
  const photoById = new Map(withPhotos.map((p) => [p.id, p]));
  const last90 = recent.filter((r) => r.created_at >= since);
  const ideasTried = new Set(last90.map((r) => r.idea_id)).size;
  const familiesTried = new Set(last90.map((r) => r.created_by)).size;
  const unseen = recent.filter((r) => !r.staff_seen_at).length;
  const recorded = last90.filter((r) => r.observation_id).length;

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-3xl font-semibold text-coral-dark">📸 From Home</h1>
      <p className="mt-1 text-sm text-ink/70">
        When families try a <strong>SparkPlay at Home</strong> idea, they tap <strong>We tried it!</strong> and tell you
        how it went. Reply to keep the conversation going, and use it as evidence of partnerships with families (NQS
        Quality Area 6).
      </p>
      {replied && <p className={successBannerClass}>Saved. The family can see it.</p>}

      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5" data-testid="from-home-stats">
        {[
          ["Ideas sent", sentCount ?? 0],
          ["Ideas tried", ideasTried],
          ["Families joined in", familiesTried],
          ["In learning records", recorded],
          ["Waiting for you", unseen],
        ].map(([label, n]) => (
          <div key={label} className="rounded-2xl border border-coral-light bg-white px-4 py-3">
            <dt className="text-xs font-medium text-ink/70">{label}</dt>
            <dd className="font-display text-2xl font-semibold text-coral-dark">{n}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-1 text-xs text-ink/70">Last 90 days.</p>

      {recent.length === 0 ? (
        <p className="mt-6 text-sm text-ink/70">
          Nothing from home yet. Send a play idea from a child&apos;s profile (✨ SparkPlay at Home) and families can
          reply here.
        </p>
      ) : (
        <div className="mt-6 space-y-3">
          {recent.map((r) => {
            const post = photoById.get(r.id) ?? { ...r, photo_url: null, photo_hidden: !!r.photo_path };
            return (
              <FromHomePost
                key={r.id}
                post={post}
                childName={r.child_first_name}
                returnTo="/home-learning"
                heading={
                  <Link href={`/home-learning/${r.idea_id}`} className="mb-1 block font-display text-lg font-semibold text-ink hover:text-coral-dark">
                    🎈 {r.idea_title}
                  </Link>
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
