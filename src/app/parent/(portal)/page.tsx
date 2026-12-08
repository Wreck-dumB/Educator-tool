import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyLinkedChildren } from "@/lib/supabase/children";
import { cardClass } from "@/lib/ui";
import { markAllNotificationsRead, setHomeIdeaState } from "./actions";
import { getSentIdeasForParent } from "@/lib/supabase/homeLearning";
import HomeIdeaCard from "@/components/HomeIdeaCard";

const NOTIF_ICONS: Record<string, string> = {
  daily_summary: "📋",
  home_learning_idea: "✨",
  observation_shared: "👁️",
  new_message: "💬",
  permission_slip: "✍️",
  wall_post_approved: "📌",
  absence_acknowledged: "✅",
  broadcast_message: "📢",
  incident_update: "⚠️",
};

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

  return (
    <div className="space-y-6">
      {/* SparkPlay at Home: play ideas from educators, the first thing families see */}
      <section id="sparkplay-at-home" className="rounded-3xl bg-coral-light/30 p-5">
        <h2 className="font-display text-2xl font-semibold text-coral-dark">✨ SparkPlay at Home</h2>
        <p className="mt-1 text-sm text-ink/70">
          Simple play ideas from your child&apos;s educators, based on what they&apos;ve been loving and learning.
        </p>
        {ideasByChild.length === 0 ? (
          <p className="mt-4 text-sm text-ink/60">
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
                              className="rounded-full px-3 py-1 text-xs font-medium text-ink/50 hover:text-coral-dark"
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
                <span className="ml-2 inline-flex items-center rounded-full bg-coral px-2 py-0.5 text-xs font-bold text-white">
                  {unread.length} new
                </span>
              )}
            </h2>
            {unread.length > 0 && (
              <form action={markAllNotificationsRead}>
                <button
                  type="submit"
                  className="text-xs font-medium text-ink/40 hover:text-coral-dark"
                >
                  Mark all read
                </button>
              </form>
            )}
          </div>

          <ul className="space-y-2">
            {(notifications ?? []).map((n) => {
              const isUnread = !n.read_at;
              const inner = (
                <li
                  key={n.id}
                  className={`flex items-start gap-3 rounded-2xl border p-4 transition-colors ${
                    isUnread
                      ? "border-coral-light bg-coral-light/20"
                      : "border-coral-light/40 bg-white"
                  }`}
                >
                  <span className="mt-0.5 text-xl leading-none" aria-hidden>
                    {NOTIF_ICONS[n.type] ?? "🔔"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm font-semibold ${isUnread ? "text-ink" : "text-ink/70"}`}>
                      {n.title}
                    </p>
                    {n.body && (
                      <p className="mt-0.5 text-xs text-ink/50">{n.body}</p>
                    )}
                    <p className="mt-1 text-[10px] text-ink/30">
                      {new Date(n.created_at).toLocaleDateString("en-AU", {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  {n.href && (
                    <span className="shrink-0 text-xs font-medium text-coral-dark">View →</span>
                  )}
                </li>
              );

              return n.href ? (
                <Link key={n.id} href={n.href}>
                  {inner}
                </Link>
              ) : (
                inner
              );
            })}
          </ul>
        </div>
      )}

      {/* Children */}
      <div>
        <h1 className="font-display text-3xl font-semibold text-coral-dark">Your children</h1>
        <p className="mt-1 text-sm text-ink/60">
          Linked profiles for the children your account has been invited to.
        </p>

        {children.length === 0 ? (
          <p className={`mt-4 p-5 text-sm text-ink/50 ${cardClass}`}>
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
                      <p className="mt-1 text-sm text-ink/60">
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
