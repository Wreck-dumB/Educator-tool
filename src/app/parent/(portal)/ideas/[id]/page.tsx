import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import HomeIdeaCard from "@/components/HomeIdeaCard";
import { cardClass, errorBannerClass, inputClass, primaryButtonClass, successBannerClass } from "@/lib/ui";
import { getTriesForIdeas, TRY_NOTE_MAX } from "@/lib/supabase/homeLearningTries";
import { addTry, removeTry } from "../actions";
import TriedPhotoInput from "./TriedPhotoInput";

export const metadata: Metadata = { title: "Play idea · DR. SparkPlay" };

const when = (iso: string) =>
  new Date(iso).toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short", timeZone: "Australia/Sydney" });

export default async function ParentIdeaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; posted?: string; removed?: string }>;
}) {
  const { id } = await params;
  const { error, posted, removed } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Row-level rules: only ideas sent for this family's own child come back.
  const { data: idea } = await supabase.from("home_learning_ideas").select("*").eq("id", id).eq("status", "sent").maybeSingle();
  if (!idea) notFound();

  const [{ data: child }, tries, { data: settings }] = await Promise.all([
    supabase.from("children").select("first_name").eq("id", idea.child_id).maybeSingle(),
    getTriesForIdeas([idea.id], "family"),
    // Families can't read their centre's settings table; these two switches aren't private.
    createAdminClient()
      .from("sparkplay_learning_settings")
      .select("enabled, photos_allowed")
      .eq("owner_user_id", idea.owner_user_id)
      .maybeSingle(),
  ]);
  const childName = child?.first_name ?? "your child";
  const enabled = settings?.enabled ?? true;
  const photosAllowed = settings?.photos_allowed ?? true;

  return (
    <div className="space-y-6">
      <Link href="/parent#sparkplay-at-home" className="text-sm font-medium text-coral-dark hover:underline">
        ← SparkPlay at Home
      </Link>

      <HomeIdeaCard idea={idea} childName={childName} open />

      <section id="tried" className="rounded-3xl bg-coral-light/30 p-5" data-testid="we-tried-it">
        <h2 className="font-display text-2xl font-semibold text-coral-dark">📸 We tried it!</h2>
        <p className="mt-1 text-sm text-ink/70">
          Tell {childName}&apos;s educators how it went. They love seeing learning carry on at home, and they can build
          on it at the centre. Only {childName}&apos;s educators and your family see this, never other families.
        </p>

        {posted && <p className={successBannerClass}>Sent! {childName}&apos;s educators have been told.</p>}
        {removed && <p className={successBannerClass}>Removed.</p>}
        {error && <p className={errorBannerClass}>{error}</p>}

        {tries.length > 0 && (
          <ul className="mt-4 space-y-3">
            {tries.map((t) => (
              <li key={t.id} className={`p-4 ${cardClass}`}>
                <p className="text-xs font-medium text-ink/70">
                  {t.created_by === user.id ? "You" : "Your family"} · {when(t.created_at)}
                </p>
                {t.photo_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.photo_url} alt={`Photo of ${childName} trying the idea`} className="mt-2 max-h-80 rounded-xl" />
                )}
                {t.note && <p className="mt-2 whitespace-pre-line text-sm text-ink">{t.note}</p>}
                {t.staff_reply ? (
                  <p className="mt-3 rounded-xl bg-sage-light/60 px-3 py-2 text-sm text-sage-dark">
                    <strong>From the centre:</strong> {t.staff_reply}
                  </p>
                ) : t.staff_seen_at ? (
                  <p className="mt-2 text-xs font-medium text-sage-dark">✓ Seen by the centre</p>
                ) : null}
                {t.observation_id && (
                  <p className="mt-2 text-xs font-medium text-sage-dark">
                    📒 Added to {childName}&apos;s learning record. Removing this post won&apos;t remove it from there:
                    ask the centre if you&apos;d like it taken out.
                  </p>
                )}
                {t.created_by === user.id && (
                  <form action={removeTry} className="mt-2">
                    <input type="hidden" name="try_id" value={t.id} />
                    <input type="hidden" name="idea_id" value={idea.id} />
                    <button type="submit" className="text-xs font-medium text-ink/70 hover:text-coral-dark hover:underline">
                      Remove
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}

        {enabled ? (
          <form action={addTry} className={`mt-4 space-y-4 p-4 ${cardClass}`}>
            <input type="hidden" name="idea_id" value={idea.id} />
            <label className="block text-sm font-medium text-ink">
              How did it go?
              <textarea
                name="note"
                rows={3}
                maxLength={TRY_NOTE_MAX}
                placeholder={`e.g. ${childName} counted all the spoons and wanted to do it again!`}
                className={inputClass}
              />
            </label>
            {photosAllowed && <TriedPhotoInput />}
            <button type="submit" className={primaryButtonClass}>
              Send to {childName}&apos;s educators
            </button>
          </form>
        ) : (
          <p className="mt-4 text-sm text-ink/70">Your centre has paused SparkPlay at Home for now.</p>
        )}
      </section>
    </div>
  );
}
