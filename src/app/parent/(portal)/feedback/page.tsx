import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyLinkedChildren } from "@/lib/supabase/children";
import { cardClass, errorBannerClass, inputClass, primaryButtonClass, successBannerClass } from "@/lib/ui";
import { CATEGORY_LABEL, fmtDate } from "@/lib/meetings";
import { sendFeedback } from "./actions";

export const metadata: Metadata = { title: "Feedback for the centre · DR. SparkPlay" };

const STATUS = {
  open: "Sent: waiting to be read",
  on_agenda: "On the agenda for the next staff meeting",
  discussed: "Discussed at a staff meeting",
  closed: "Dealt with",
} as const;

// Families tell the centre what's working and what isn't. It reaches the
// Director/2IC straight away and goes onto the next staff meeting agenda.
export default async function FeedbackPage({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string }> }) {
  const { sent, error } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const children = await getMyLinkedChildren();
  const { data: mine } = await supabase
    .from("meeting_suggestions")
    .select("*")
    .eq("author_user_id", user.id)
    .eq("author_kind", "family")
    .order("created_at", { ascending: false })
    .limit(20);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-coral-dark">💌 Feedback for the centre</h1>
        <p className="mt-1 text-sm text-ink/70">
          Tell us what&apos;s working, what could be better, or say thanks to an educator. The Director reads every one,
          and it goes on the agenda for the next staff meeting so the whole team can act on it.
        </p>
        <p className="mt-2 rounded-xl bg-cream px-3 py-2 text-xs text-ink/70">
          Worried about your child&apos;s safety right now? Please call or speak to the Director straight away rather than
          writing here. For a formal complaint, you can also ask the centre for its complaints policy.
        </p>
      </div>

      {sent && <p className={successBannerClass}>Thank you. The centre has your feedback.</p>}
      {error && <p className={errorBannerClass}>{error}</p>}

      {children.length === 0 ? (
        <p className="text-sm text-ink/70">Your account isn&apos;t linked to a child yet.</p>
      ) : (
        <form action={sendFeedback} className={`space-y-4 p-4 ${cardClass}`} data-testid="family-feedback-form">
          {children.length === 1 ? (
            <input type="hidden" name="child_id" value={children[0].id} />
          ) : (
            <label className="block text-sm font-medium text-ink">
              About
              <select name="child_id" className={inputClass} required>
                {children.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.first_name}&apos;s care
                  </option>
                ))}
              </select>
            </label>
          )}
          <fieldset>
            <legend className="text-sm font-medium text-ink">What kind of feedback?</legend>
            <div className="mt-1 flex flex-wrap gap-3">
              {(["compliment", "idea", "question", "concern"] as const).map((c, i) => (
                <label key={c} className="flex items-center gap-1.5 text-sm text-ink">
                  <input type="radio" name="category" value={c} defaultChecked={i === 0} />
                  {CATEGORY_LABEL[c]}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block text-sm font-medium text-ink">
            Your feedback
            <textarea name="body" rows={4} maxLength={2000} required className={inputClass} />
          </label>
          <button type="submit" className={primaryButtonClass}>
            Send to the centre
          </button>
        </form>
      )}

      {(mine ?? []).length > 0 && (
        <section>
          <h2 className="font-display text-xl font-semibold text-ink">What you&apos;ve sent</h2>
          <ul className="mt-3 space-y-3">
            {(mine ?? []).map((s) => (
              <li key={s.id} className={`p-4 ${cardClass}`} data-testid="my-feedback">
                <p className="text-xs font-medium text-ink/70">
                  {CATEGORY_LABEL[s.category]} · {fmtDate(s.created_at)} · {STATUS[s.status]}
                </p>
                <p className="mt-1 whitespace-pre-line text-sm text-ink">{s.body}</p>
                {s.response && (
                  <p className="mt-2 rounded-xl bg-sage-light/60 px-3 py-2 text-sm text-sage-dark">
                    <strong>From the centre:</strong> {s.response}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
