import { cardClass, inputClass, secondaryButtonClass } from "@/lib/ui";
import Link from "next/link";
import { replyToTry, saveTryAsObservation } from "@/app/(app)/home-learning/actions";
import type { TryWithPhoto } from "@/lib/supabase/homeLearningTries";

// One family "We tried it!" post as educators see it, with the seen / reply
// form. Photos only show on a registered centre device (child photo rule).
export default function FromHomePost({
  post,
  childName,
  heading,
  returnTo,
}: {
  post: TryWithPhoto;
  childName: string;
  heading?: React.ReactNode;
  returnTo: string;
}) {
  const date = new Date(post.created_at).toLocaleDateString("en-AU", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Australia/Sydney",
  });
  return (
    <article className={`p-4 ${cardClass}`} data-testid="from-home-post">
      {heading}
      <p className="text-xs font-medium text-ink/70">
        {childName}&apos;s family · {date}
        {!post.staff_seen_at && <span className="ml-2 rounded-full bg-coral-dark px-2 py-0.5 text-white">New</span>}
      </p>
      {post.photo_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={post.photo_url} alt={`Photo from ${childName}'s family`} className="mt-2 max-h-80 rounded-xl" />
      )}
      {post.photo_hidden && (
        <p className="mt-2 rounded-xl bg-cream px-3 py-2 text-xs text-ink/70">
          📷 The family added a photo. Children&apos;s photos only open on a registered centre device.
        </p>
      )}
      {post.note && <p className="mt-2 whitespace-pre-line text-sm text-ink">{post.note}</p>}

      {post.staff_reply ? (
        <p className="mt-3 rounded-xl bg-sage-light/60 px-3 py-2 text-sm text-sage-dark">
          <strong>Your reply:</strong> {post.staff_reply}
        </p>
      ) : (
        <form action={replyToTry} className="mt-3 space-y-2">
          <input type="hidden" name="try_id" value={post.id} />
          <input type="hidden" name="idea_id" value={post.idea_id} />
          <input type="hidden" name="returnTo" value={returnTo} />
          <label className="block text-sm font-medium text-ink">
            Reply to the family <span className="font-normal text-ink/70">(optional)</span>
            <textarea
              name="reply"
              rows={2}
              maxLength={500}
              placeholder={`e.g. Thank you! ${childName} told us all about it at morning group.`}
              className={inputClass}
            />
          </label>
          <button type="submit" className={secondaryButtonClass}>
            {post.staff_seen_at ? "Send reply" : "Mark seen / send reply"}
          </button>
        </form>
      )}

      {post.observation_id ? (
        <p className="mt-3 text-sm font-medium text-sage-dark">
          ✓ In {childName}&apos;s learning record ·{" "}
          <Link
            href={`/observations/saved?obs=${post.observation_id}&from=${encodeURIComponent(returnTo)}`}
            className="text-coral-dark underline"
          >
            View
          </Link>
        </p>
      ) : (
        <details className="mt-3 rounded-xl border border-coral-light/70 px-3 py-2">
          <summary className="cursor-pointer text-sm font-semibold text-coral-dark">📒 Save to learning record</summary>
          <form action={saveTryAsObservation} className="mt-2 space-y-2">
            <input type="hidden" name="try_id" value={post.id} />
            <input type="hidden" name="returnTo" value={returnTo} />
            <p className="text-xs text-ink/70">
              Becomes a learning story for {childName} with the family&apos;s words and the idea&apos;s EYLF outcomes.
            </p>
            <label className="block text-sm font-medium text-ink">
              Your reflection <span className="font-normal text-ink/70">(optional: what it shows, what&apos;s next)</span>
              <textarea name="reflection" rows={2} maxLength={2000} className={inputClass} />
            </label>
            {post.photo_path && (
              <label className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" name="include_photo" defaultChecked className="h-4 w-4" />
                Include the family&apos;s photo (needs {childName}&apos;s photo consent)
              </label>
            )}
            <button type="submit" className={secondaryButtonClass}>
              Save to {childName}&apos;s learning record
            </button>
          </form>
        </details>
      )}
    </article>
  );
}
