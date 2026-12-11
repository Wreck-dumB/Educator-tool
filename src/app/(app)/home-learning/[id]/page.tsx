import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getShiftAccess } from "@/lib/supabase/shiftAccess";
import ShiftLockedNotice from "@/components/ShiftLockedNotice";
import {
  cardClass,
  errorBannerClass,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
  successBannerClass,
} from "@/lib/ui";
import { discardHomeIdea, saveHomeIdea } from "../actions";
import HomeIdeaCard from "@/components/HomeIdeaCard";
import FromHomePost from "@/components/FromHomePost";
import { getTriesForIdeas } from "@/lib/supabase/homeLearningTries";

export const metadata: Metadata = { title: "SparkPlay Learning idea · DR. SparkPlay" };

export default async function HomeLearningIdeaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; saved?: string; sent?: string; replied?: string }>;
}) {
  const { id } = await params;
  const { error, saved, sent, replied } = await searchParams;

  const access = await getShiftAccess();
  if (access.restricted && !access.allowed) return <ShiftLockedNotice />;

  const supabase = await createClient();
  const { data: idea } = await supabase.from("home_learning_ideas").select("*").eq("id", id).maybeSingle();
  if (!idea || idea.status === "discarded") notFound();

  const [{ data: child }, { count: familyCount }] = await Promise.all([
    supabase.from("children").select("id, first_name").eq("id", idea.child_id).maybeSingle(),
    supabase
      .from("parent_child_links")
      .select("parent_user_id", { count: "exact", head: true })
      .eq("child_id", idea.child_id),
  ]);
  const childName = child?.first_name ?? "this child";
  const hasFamily = (familyCount ?? 0) > 0;

  if (idea.status === "sent") {
    const posts = await getTriesForIdeas([idea.id], "staff");
    return (
      <div className="mx-auto max-w-2xl">
        <Link href={`/children/${idea.child_id}`} className="text-sm text-coral-dark hover:underline">
          ← {childName}
        </Link>
        <h1 className="mt-2 font-display text-3xl font-semibold text-coral-dark">Sent to {childName}&apos;s family</h1>
        {sent && <p className={successBannerClass}>Sent. {childName}&apos;s family has been notified.</p>}
        <p className="mt-2 text-sm text-ink/70">
          Sent {idea.sent_at ? new Date(idea.sent_at).toLocaleDateString("en-AU", { day: "numeric", month: "long" }) : ""}.
          {idea.family_saved_at && " The family saved it for later."}
          {idea.family_dismissed_at && " The family marked it as not for them."}
        </p>
        <section id="from-home" className="mt-6 rounded-3xl bg-coral-light/30 p-5">
          <h2 className="font-display text-2xl font-semibold text-coral-dark">📸 From home</h2>
          {replied && <p className={successBannerClass}>Saved. The family can see it.</p>}
          {posts.length === 0 ? (
            <p className="mt-2 text-sm text-ink/70">
              Nothing yet. When {childName}&apos;s family taps <strong>We tried it!</strong>, their note and photo show
              here and you&apos;ll get a notification.
            </p>
          ) : (
            <div className="mt-3 space-y-3">
              {posts.map((p) => (
                <FromHomePost key={p.id} post={p} childName={childName} returnTo={`/home-learning/${idea.id}`} />
              ))}
            </div>
          )}
        </section>
        <div className="mt-6">
          <HomeIdeaCard idea={idea} childName={childName} open />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link href={`/children/${idea.child_id}`} className="text-sm text-coral-dark hover:underline">
        ← {childName}
      </Link>
      <h1 className="mt-2 font-display text-3xl font-semibold text-coral-dark">Check this idea for {childName}</h1>
      <p className="mt-1 text-sm text-ink/70">
        The app wrote this draft from what educators have recorded. Edit anything, then send it to{" "}
        {childName}&apos;s family. They&apos;ll see it under <strong>SparkPlay at Home</strong>.
      </p>

      {error && <p className={errorBannerClass}>{error}</p>}
      {saved && <p className={successBannerClass}>Draft saved.</p>}
      {!hasFamily && (
        <p className={errorBannerClass}>
          No family member has joined the parent app for {childName} yet, so nobody will see this until they do. Invite
          them from {childName}&apos;s profile.
        </p>
      )}

      <form action={saveHomeIdea} className={`mt-6 space-y-4 p-5 ${cardClass}`}>
        <input type="hidden" name="id" value={idea.id} />

        <label className="block text-sm font-medium text-ink">
          Title
          <input name="title" defaultValue={idea.title} required maxLength={120} className={inputClass} />
        </label>

        <label className="block text-sm font-medium text-ink">
          Why this idea <span className="font-normal text-ink/70">(what the family reads first)</span>
          <textarea name="why_this_idea" defaultValue={idea.why_this_idea} rows={2} maxLength={500} className={inputClass} />
        </label>

        <label className="block text-sm font-medium text-ink">
          What you need <span className="font-normal text-ink/70">(one per line)</span>
          <textarea name="materials" defaultValue={idea.materials.join("\n")} rows={4} className={inputClass} />
        </label>

        <label className="block text-sm font-medium text-ink">
          How to play <span className="font-normal text-ink/70">(one step per line)</span>
          <textarea name="steps" defaultValue={idea.steps.join("\n")} rows={5} required className={inputClass} />
        </label>

        <label className="block text-sm font-medium text-ink">
          Things to say and ask <span className="font-normal text-ink/70">(one per line)</span>
          <textarea
            name="conversation_starters"
            defaultValue={idea.conversation_starters.join("\n")}
            rows={3}
            className={inputClass}
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-ink">
            Make it easier
            <textarea name="make_it_easier" defaultValue={idea.make_it_easier ?? ""} rows={2} className={inputClass} />
          </label>
          <label className="block text-sm font-medium text-ink">
            Make it harder
            <textarea name="make_it_harder" defaultValue={idea.make_it_harder ?? ""} rows={2} className={inputClass} />
          </label>
        </div>

        <label className="block text-sm font-medium text-ink">
          Safety note <span className="font-normal text-ink/70">(leave blank if none is needed)</span>
          <textarea name="safety_note" defaultValue={idea.safety_note ?? ""} rows={2} className={inputClass} />
        </label>

        <p className="rounded-xl bg-sage-light/50 px-3 py-2 text-xs text-sage-dark">
          Before sending, check: it suits {childName}&apos;s age, avoids their allergies and dietary needs, and talks
          about what they&apos;re enjoying or practising, never about concerns.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button type="submit" name="intent" value="send" className={primaryButtonClass}>
            Send to {childName}&apos;s family
          </button>
          <button type="submit" name="intent" value="save" className={secondaryButtonClass}>
            Save draft
          </button>
        </div>
      </form>

      <form action={discardHomeIdea} className="mt-4">
        <input type="hidden" name="id" value={idea.id} />
        <input type="hidden" name="returnTo" value={`/children/${idea.child_id}`} />
        <button type="submit" className="text-sm font-medium text-ink/70 hover:text-coral-dark hover:underline">
          Discard this idea
        </button>
      </form>
    </div>
  );
}
