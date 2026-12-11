import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isRegisteredServiceDevice } from "@/lib/devices";
import type { Database } from "@/lib/types/database.types";

// "We tried it!" posts: a family tells the centre they tried a SparkPlay at
// Home idea, with a note and maybe one photo (see migration 0108).

export type HomeLearningTry = Database["public"]["Tables"]["home_learning_tries"]["Row"];
export type TryWithPhoto = HomeLearningTry & { photo_url: string | null; photo_hidden: boolean };

export const TRY_BUCKET = "home-learning-photos";
export const TRY_NOTE_MAX = 1000;
export const TRY_REPLY_MAX = 500;

/**
 * Signs a try photo with the service key. Families and staff have no storage
 * access of their own: only call this with rows the caller's own
 * (row-level-secured) query returned, which is what proves they may see it.
 * The path must sit in the centre's folder.
 */
async function signTryPhoto(path: string | null, ownerUserId: string): Promise<string | null> {
  if (!path || !path.startsWith(`${ownerUserId}/`) || path.includes("..")) return null;
  try {
    const { data } = await createAdminClient().storage.from(TRY_BUCKET).createSignedUrl(path, 3600);
    return data?.signedUrl ?? null;
  } catch {
    return null;
  }
}

/**
 * Posts for some ideas, oldest first, with photos signed.
 * `as` = "staff": photos only show on a registered centre device, the same
 * rule as every other child photo; elsewhere they're marked hidden.
 */
export async function getTriesForIdeas(ideaIds: string[], as: "family" | "staff"): Promise<TryWithPhoto[]> {
  if (ideaIds.length === 0) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("home_learning_tries")
    .select("*")
    .in("idea_id", ideaIds)
    .order("created_at", { ascending: true })
    .limit(200);
  const rows = data ?? [];
  const canShow = as === "family" || (await isRegisteredServiceDevice());
  return Promise.all(
    rows.map(async (t) => ({
      ...t,
      photo_url: canShow ? await signTryPhoto(t.photo_path, t.owner_user_id) : null,
      photo_hidden: !canShow && !!t.photo_path,
    })),
  );
}

/** Recent posts across the centre (staff "From home" page), newest first. */
export async function getRecentTries(limit = 60): Promise<(HomeLearningTry & { idea_title: string; child_first_name: string })[]> {
  const supabase = await createClient();
  const { data: tries } = await supabase
    .from("home_learning_tries")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (!tries || tries.length === 0) return [];
  const [{ data: ideas }, { data: children }] = await Promise.all([
    supabase.from("home_learning_ideas").select("id, title").in("id", [...new Set(tries.map((t) => t.idea_id))]),
    supabase.from("children").select("id, first_name").in("id", [...new Set(tries.map((t) => t.child_id))]),
  ]);
  const titleById = new Map((ideas ?? []).map((i) => [i.id, i.title]));
  const nameById = new Map((children ?? []).map((c) => [c.id, c.first_name]));
  return tries.map((t) => ({
    ...t,
    idea_title: titleById.get(t.idea_id) ?? "A play idea",
    child_first_name: nameById.get(t.child_id) ?? "Child",
  }));
}

/** Removes a stored photo (after its post is deleted or its save failed). */
export async function removeTryPhoto(path: string | null): Promise<void> {
  if (!path) return;
  try {
    await createAdminClient().storage.from(TRY_BUCKET).remove([path]);
  } catch (e) {
    console.error("[removeTryPhoto]", (e as Error).message);
  }
}
