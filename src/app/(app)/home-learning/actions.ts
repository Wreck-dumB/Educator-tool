"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyStaffRole } from "@/lib/supabase/staff";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import { ensureSaved, friendlyDbError } from "@/lib/actionError";

// SparkPlay Learning: an educator checks a drafted idea, edits it, and sends
// it to the child's families (or saves or discards it).

function lines(value: FormDataEntryValue | null, max = 8): string[] {
  return String(value ?? "")
    .split("\n")
    .map((l) => l.replace(/^[-•*\d.)\s]+/, "").trim())
    .filter(Boolean)
    .slice(0, max)
    .map((l) => l.slice(0, 300));
}

function text(value: FormDataEntryValue | null, max: number): string | null {
  const t = String(value ?? "").trim();
  return t ? t.slice(0, max) : null;
}

function safeReturn(value: FormDataEntryValue | null, fallback: string): string {
  const v = String(value ?? "");
  // Only allow in-app relative paths.
  return v.startsWith("/") && !v.startsWith("//") ? v : fallback;
}

export async function saveHomeIdea(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const id = String(formData.get("id") ?? "");
  const intent = String(formData.get("intent") ?? "save");
  const editUrl = `/home-learning/${id}`;
  if (!id) redirect("/follow-ups");

  const title = text(formData.get("title"), 120);
  const steps = lines(formData.get("steps"));
  if (!title || steps.length === 0) {
    redirect(`${editUrl}?error=${encodeURIComponent("Add a title and at least one step.")}`);
  }

  const update = {
    title,
    why_this_idea: text(formData.get("why_this_idea"), 500) ?? "",
    materials: lines(formData.get("materials")),
    steps,
    conversation_starters: lines(formData.get("conversation_starters"), 4),
    make_it_easier: text(formData.get("make_it_easier"), 300),
    make_it_harder: text(formData.get("make_it_harder"), 300),
    safety_note: text(formData.get("safety_note"), 300),
    updated_at: new Date().toISOString(),
  };

  // Ideas can only be edited while they're drafts; a sent idea is a record of
  // what the family received.
  const { data: idea, error } = await supabase
    .from("home_learning_ideas")
    .update(
      intent === "send"
        ? { ...update, status: "sent" as const, sent_at: new Date().toISOString(), sent_by: user.id }
        : update,
    )
    .eq("id", id)
    .eq("status", "draft")
    .select("id, child_id")
    .maybeSingle();

  if (error || !idea) {
    redirect(`${editUrl}?error=${encodeURIComponent("Couldn't save. It may already have been sent.")}`);
  }

  if (intent === "send") {
    const { data: links } = await supabase
      .from("parent_child_links")
      .select("parent_user_id")
      .eq("child_id", idea.child_id);

    if (links && links.length > 0) {
      const { data: child } = await supabase
        .from("children")
        .select("first_name")
        .eq("id", idea.child_id)
        .maybeSingle();
      const childName = child?.first_name ?? "your child";
      const { error: notifyError } = await supabase.from("parent_notifications").insert(
        links.map((l) => ({
          recipient_user_id: l.parent_user_id,
          type: "home_learning_idea" as const,
          title: `A new play idea for ${childName}`,
          body: `${title} — try it at home with SparkPlay at Home.`,
          href: "/parent#sparkplay-at-home",
        })),
      );
      if (notifyError) console.error("Home idea notification failed", notifyError);
    }

    revalidatePath(`/children/${idea.child_id}`);
    revalidatePath("/follow-ups");
    redirect(`${editUrl}?sent=1`);
  }

  revalidatePath(editUrl);
  redirect(`${editUrl}?saved=1`);
}

export async function discardHomeIdea(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id") ?? "");
  const returnTo = safeReturn(formData.get("returnTo"), "/follow-ups");
  if (id) {
    await ensureSaved(await supabase
      .from("home_learning_ideas")
      .update({ status: "discarded", updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("status", "draft"));
  }
  revalidatePath("/follow-ups");
  redirect(returnTo);
}

export async function saveLearningSettings(formData: FormData) {
  const role = await getMyStaffRole();
  if (role !== "director" && role !== "2ic") redirect("/dashboard");
  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) redirect("/dashboard");

  const int = (name: string, min: number, max: number, fallback: number) => {
    const n = Number.parseInt(String(formData.get(name) ?? ""), 10);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };

  const supabase = await createClient();
  const { error } = await supabase.from("sparkplay_learning_settings").upsert({
    owner_user_id: ownerUserId,
    enabled: formData.get("enabled") === "on",
    family_requests_enabled: formData.get("family_requests_enabled") === "on",
    family_weekly_limit: int("family_weekly_limit", 0, 20, 3),
    photos_allowed: formData.get("photos_allowed") === "on",
    credits_per_child_per_month: int("credits_per_child_per_month", 0, 50, 2),
    office_reserve_credits: int("office_reserve_credits", 0, 10000, 20),
    updated_at: new Date().toISOString(),
  });

  if (error) {
    redirect(`/settings/sparkplay-learning?error=${encodeURIComponent(friendlyDbError(error))}`);
  }
  revalidatePath("/settings/sparkplay-learning");
  redirect("/settings/sparkplay-learning?saved=1");
}

/**
 * An educator marks a family's "We tried it!" post as seen, optionally with
 * a short reply. A reply tells the family (in the app and on their phone).
 */
export async function replyToTry(formData: FormData) {
  const supabase = await createClient();
  const tryId = String(formData.get("try_id") ?? "");
  const ideaId = String(formData.get("idea_id") ?? "");
  const back = safeReturn(formData.get("returnTo"), `/home-learning/${ideaId}`);
  const reply = text(formData.get("reply"), 500);

  const { data, error } = await supabase
    .from("home_learning_tries")
    .update({ staff_seen_at: new Date().toISOString(), ...(reply !== null ? { staff_reply: reply } : {}) })
    .eq("id", tryId)
    .select("id, child_id, created_by, idea_id");
  await ensureSaved({ error, data }, { expectRows: true, fallback: back });
  const row = data![0];

  if (reply) {
    const { data: child } = await supabase.from("children").select("first_name").eq("id", row.child_id).maybeSingle();
    // The reply itself is saved; a family member who has since left the app
    // just isn't notified, so this doesn't fail the action.
    const { error: notifyError } = await supabase.from("parent_notifications").insert({
        recipient_user_id: row.created_by,
        type: "home_learning_reply" as const,
        title: `The centre replied about ${child?.first_name ?? "your child"}'s play at home`,
        body: reply.slice(0, 200),
        href: `/parent/ideas/${row.idea_id}#tried`,
    });
    if (notifyError) console.error("[replyToTry] notify failed", notifyError.message);
  }
  revalidatePath(`/home-learning/${row.idea_id}`);
  revalidatePath("/home-learning");
  redirect(`${back}${back.includes("?") ? "&" : "?"}replied=1#from-home`);
}
