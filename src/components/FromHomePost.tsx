import { cardClass, inputClass, secondaryButtonClass } from "@/lib/ui";
import { replyToTry } from "@/app/(app)/home-learning/actions";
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
    </article>
  );
}
