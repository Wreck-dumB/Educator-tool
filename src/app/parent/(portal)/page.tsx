import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyLinkedChildren } from "@/lib/supabase/children";
import { cardClass } from "@/lib/ui";
import { markAllNotificationsRead, setHomeIdeaState } from "./actions";
import { getSentIdeasForParent } from "@/lib/supabase/homeLearning";
import HomeIdeaCard from "@/components/HomeIdeaCard";
import PhoneNotifications from "@/components/PhoneNotifications";

const NOTIF_ICONS: Record<string, string> = {
  daily_summary: "📋",
  home_learning_idea: "✨",
  home_learning_reply: "📸",
  feedback_reply: "💌",
  observation_shared: "👁️",
  new_message: "💬",
  permission_slip: "✍️",
  wall_post_approved: "📌",
  absence_acknowledged: "✅",
  broadcast_message: "📢",
  incident_update: "⚠️",
};

const VISIBLE_UPDATES = 3;

export default async function ParentDashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [children, { data: notifications }] = await Promise.all([
    getMyLinkedChildren(),
    supabase
      .from("parent_notifications")
      .select("id, type, title, body, href, read_at, created_at")
      .eq("recipient_user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const unread = (notifications ?? []).filter((n) => !n.read_at);

  // SparkPlay at Home: ideas educators have sent, newest first, saved ones on top.
  const ideas = await getSentIdeasForParent(children.map((c) => c.id));
  const ideasByChild = children
    .map((child) => ({
      child,
      ideas: ideas
        .filter((i) => i.child_id === child.id)
        .sort((a, b) => Number(Boolean(b.family_saved_at)) - Number(Boolean(a.family_saved_at)))
        .slice(0, 4),
    }))
    .filter((group) => group.ideas.length > 0);

  // How many "We tried it!" posts each shown idea has (row-level rules: own child only).
  const shownIdeaIds = ideasByChild.flatMap((g) => g.ideas.map((i) => i.id));
  const triedCount = new Map<string, number>();
  if (shownIdeaIds.length > 0) {
    const { data: tries } = await supabase.from("home_learning_tries").select("idea_id").in("idea_id", shownIdeaIds);
    for (const t of tries ?? []) triedCount.set(t.idea_id, (triedCount.get(t.idea_id) ?? 0) + 1);
  }

  // A busy week can bring many updates; keep the newest few on top so the
  // children's cards stay near the top of the screen.
  const renderUpdate = (n: NonNullable<typeof notifications>[number]) => {
    const isUnread = !n.read_at;
    const content = (
      <div
        className={`flex items-start gap-3 rounded-2xl border p-4 transition-colors ${
          isUnread ? "border-coral-light bg-coral-light/20" : "border-coral-light/40 bg-white"
        }`}
      >
        <span className="mt-0.5 text-xl leading-none" aria-hidden>
          {NOTIF_ICONS[n.type] ?? "🔔"}
        </span>
        <div className="min-w-0 flex-1">
          <p className={`text-sm font-semibold ${isUnread ? "text-ink" : "text-ink/70"}`}>
            {isUnread && <span className="sr-only">New: </span>}
            {n.title}
          </p>
          {n.body && <p className="mt-0.5 text-xs text-ink/70">{n.body}</p>}
          <p className="mt-1 text-[11px] text-ink/70">
            {new Date(n.created_at).toLocaleDateString("en-AU", {
              timeZone: "Australia/Sydney",
              weekday: "short",
              day: "numeric",
              month: "short",
              hour: "numeric",
              minute: "2-digit",
            })}
          </p>
        </div>
        {n.href && <span className="shrink-0 text-xs font-medium text-coral-dark">View →</span>}
      </div>
    );
    return (
      <li key={n.id}>
        {n.href ? (
          <Link href={n.href} className="block">
            {content}
          </Link>
        ) : (
          content
        )}
      </li>
    );
  };

  return (
    <div className="space-y-6">
      {/* Shown only while this device has notifications off */}
      <PhoneNotifications compact />
      {/* SparkPlay at Home: play ideas from educators, the first thing families see */}
      <section id="sparkplay-at-home" className="rounded-3xl bg-coral-light/30 p-5">
        <h2 className="font-display text-2xl font-semibold text-coral-dark">✨ SparkPlay at Home</h2>
        <p className="mt-1 text-sm text-ink/70">
          Simple play ideas from your child&apos;s educators, based on what they&apos;ve been loving and learning.
        </p>
        <Link
          href="/parent/play"
          className="mt-3 inline-flex items-center gap-1 rounded-full border border-coral-light bg-white px-4 py-2 text-sm font-semibold text-coral-dark hover:bg-coral-light/40"
        >
          🖨️ Things to print and make at home →
        </Link>
        {ideasByChild.length === 0 ? (
          <p className="mt-4 text-sm text-ink/70">
            No ideas yet. When your child&apos;s educators send one, it will appear here.
          </p>
        ) : (
          <div className="mt-4 space-y-5">
            {ideasByChild.map(({ child, ideas: childIdeas }) => (
              <div key={child.id}>
                <h3 className="mb-2 font-display text-lg font-semibold text-ink">
                  Play together this week with {child.first_name}
                </h3>
                <div className="space-y-3">
                  {childIdeas.map((idea) => (
                    <HomeIdeaCard
                      key={idea.id}
                      idea={idea}
                      childName={child.first_name}
                      actions={
                        <>
                          <Link
                            href={`/parent/ideas/${idea.id}#tried`}
                            className="rounded-full bg-coral-dark px-3 py-1 text-xs font-semibold text-white hover:bg-coral"
                          >
                            {triedCount.get(idea.id) ? `📸 We tried it (${triedCount.get(idea.id)})` : "📸 We tried it!"}
                          </Link>
                          <form action={setHomeIdeaState}>
                            <input type="hidden" name="idea_id" value={idea.id} />
                            <input type="hidden" name="action" value={idea.family_saved_at ? "unsave" : "save"} />
                            <button
                              type="submit"
                              className="rounded-full border border-coral-light px-3 py-1 text-xs font-medium text-coral-dark hover:bg-coral-light"
                            >
                              {idea.family_saved_at ? "★ Saved" : "☆ Save for later"}
                            </button>
                          </form>
                          <form action={setHomeIdeaState}>
                            <input type="hidden" name="idea_id" value={idea.id} />
                            <input type="hidden" name="action" value="dismiss" />
                            <button
                              type="submit"
                              className="rounded-full px-3 py-1 text-xs font-medium text-ink/70 hover:text-coral-dark"
                            >
                              Not for us
                            </button>
                          </form>
                        </>
                      }
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Notifications */}
      {(notifications ?? []).length > 0 && (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-ink">
              Updates
              {unread.length > 0 && (
                <span className="ml-2 inline-flex items-center rounded-full bg-coral-dark px-2 py-0.5 text-xs font-bold text-white">
                  {unread.length} new
                </span>
              )}
            </h2>
            {unread.length > 0 && (
              <form action={markAllNotificationsRead}>
                <button
                  type="submit"
                  className="text-xs font-medium text-ink/70 hover:text-coral-dark"
                >
                  Mark all read
                </button>
              </form>
            )}
          </div>

          <ul className="space-y-2">
            {(notifications ?? []).slice(0, VISIBLE_UPDATES).map(renderUpdate)}
          </ul>
          {(notifications ?? []).length > VISIBLE_UPDATES && (
            <details className="mt-2">
              <summary className="cursor-pointer text-xs font-medium text-coral-dark">
                Show {(notifications ?? []).length - VISIBLE_UPDATES} older update
                {(notifications ?? []).length - VISIBLE_UPDATES === 1 ? "" : "s"}
              </summary>
              <ul className="mt-2 space-y-2">
                {(notifications ?? []).slice(VISIBLE_UPDATES).map(renderUpdate)}
              </ul>
            </details>
          )}
        </div>
      )}

      {/* Children */}
      <div>
        <h1 className="font-display text-3xl font-semibold text-coral-dark">Your children</h1>
        <p className="mt-1 text-sm text-ink/70">
          Linked profiles for the children your account has been invited to.
        </p>

        {children.length === 0 ? (
          <p className={`mt-4 p-5 text-sm text-ink/70 ${cardClass}`}>
            No children are linked to your account yet. Ask your child&apos;s educator for an invite
            link to get started.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {children.map((child) => (
              <li key={child.id} className={`p-4 ${cardClass}`}>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-display text-lg font-semibold text-ink">
                      🧒 {child.first_name}
                    </p>
                    {child.current_interests && (
                      <p className="mt-1 text-sm text-ink/70">
                        Interests: {child.current_interests}
                      </p>
                    )}
                  </div>
                  <Link
                    href={`/parent/diary?child=${child.id}`}
                    className="shrink-0 rounded-full border border-coral-light px-3 py-1 text-xs font-medium text-coral-dark hover:bg-coral-light"
                  >
                    Today&apos;s diary →
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
