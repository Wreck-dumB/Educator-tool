import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import type { Database } from "@/lib/types/database.types";

type WallPost = Database["public"]["Tables"]["wall_posts"]["Row"];

export type { WallPost };

/** How many approved posts a wall shows (newest first). A centre posts most days, so the full history would grow without end. */
export const WALL_POSTS_SHOWN = 60;

export async function getWallPostsForEducator(): Promise<WallPost[]> {
  const supabase = await createClient();
  // Only this centre's wall (a staff member who is also a parent elsewhere
  // can see that centre's approved posts too, through the parent policy).
  const ownerId = await getMyServiceOwnerId();
  if (!ownerId) return [];
  // Everything waiting for a decision, plus the newest approved posts.
  const [{ data: waiting }, { data: approved }] = await Promise.all([
    supabase
      .from("wall_posts")
      .select("*")
      .eq("educator_user_id", ownerId)
      .neq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("wall_posts")
      .select("*")
      .eq("educator_user_id", ownerId)
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(WALL_POSTS_SHOWN),
  ]);
  return [...(waiting ?? []), ...(approved ?? [])];
}

export async function getApprovedWallPosts(educatorUserId: string): Promise<WallPost[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("wall_posts")
    .select("*")
    .eq("educator_user_id", educatorUserId)
    .eq("status", "approved")
    .order("created_at", { ascending: false })
    .limit(WALL_POSTS_SHOWN);
  return data ?? [];
}
