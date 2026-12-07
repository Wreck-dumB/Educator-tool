import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getMyServiceId } from "@/lib/supabase/billing";
import type { Database } from "@/lib/types/database.types";

// SparkPlay Learning (families see "SparkPlay at Home"). Data helpers shared
// by the staff pages, the parent home screen and /api/home-learning/draft.

export type HomeLearningIdea = Database["public"]["Tables"]["home_learning_ideas"]["Row"];
export type SparkPlayLearningSettings = Database["public"]["Tables"]["sparkplay_learning_settings"]["Row"];

export const DEFAULT_LEARNING_SETTINGS: Omit<SparkPlayLearningSettings, "owner_user_id" | "updated_at"> = {
  enabled: true,
  family_requests_enabled: true,
  family_weekly_limit: 3,
  photos_allowed: true,
  credits_per_child_per_month: 2,
  office_reserve_credits: 20,
};

/** Settings row for a service, or the defaults if a manager hasn't saved any yet. */
export async function getLearningSettings(ownerUserId: string): Promise<SparkPlayLearningSettings> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("sparkplay_learning_settings")
    .select("*")
    .eq("owner_user_id", ownerUserId)
    .maybeSingle();
  return data ?? { owner_user_id: ownerUserId, updated_at: new Date(0).toISOString(), ...DEFAULT_LEARNING_SETTINGS };
}

/** First instant of the current calendar month in Sydney time, as an ISO string. */
export function monthStartSydney(now = new Date()): string {
  const ymd = now.toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" }); // YYYY-MM-DD
  const firstOfMonth = `${ymd.slice(0, 7)}-01`;
  // Work out Sydney's UTC offset on the 1st (handles AEST/AEDT).
  const probe = new Date(`${firstOfMonth}T12:00:00Z`);
  const sydneyNoon = new Date(probe.toLocaleString("en-US", { timeZone: "Australia/Sydney" }));
  const utcNoon = new Date(probe.toLocaleString("en-US", { timeZone: "UTC" }));
  const offsetMs = sydneyNoon.getTime() - utcNoon.getTime();
  return new Date(Date.parse(`${firstOfMonth}T00:00:00Z`) - offsetMs).toISOString();
}

export interface RoomBudget {
  roomId: string | null;
  roomName: string;
  enrolledChildren: number;
  limit: number;
  used: number;
}

/**
 * Educator-requested ideas allowed and used this month, per room. Children
 * with no room share one "No room yet" budget worked out the same way.
 */
export async function getRoomBudgets(ownerUserId: string, creditsPerChild: number): Promise<RoomBudget[]> {
  const supabase = await createClient();
  const [{ data: rooms }, { data: children }, { data: ideas }] = await Promise.all([
    supabase.from("rooms").select("id, name").eq("owner_user_id", ownerUserId),
    supabase
      .from("children")
      .select("id, room_id")
      .eq("owner_user_id", ownerUserId)
      .is("enrolment_ended_at", null),
    supabase
      .from("home_learning_ideas")
      .select("room_id")
      .eq("owner_user_id", ownerUserId)
      .eq("source", "educator")
      .gte("created_at", monthStartSydney()),
  ]);

  const enrolledByRoom = new Map<string | null, number>();
  for (const c of children ?? []) enrolledByRoom.set(c.room_id, (enrolledByRoom.get(c.room_id) ?? 0) + 1);
  const usedByRoom = new Map<string | null, number>();
  for (const i of ideas ?? []) usedByRoom.set(i.room_id, (usedByRoom.get(i.room_id) ?? 0) + 1);

  const budgets: RoomBudget[] = (rooms ?? []).map((r) => {
    const enrolled = enrolledByRoom.get(r.id) ?? 0;
    return {
      roomId: r.id,
      roomName: r.name,
      enrolledChildren: enrolled,
      limit: enrolled * creditsPerChild,
      used: usedByRoom.get(r.id) ?? 0,
    };
  });

  const unassigned = enrolledByRoom.get(null) ?? 0;
  if (unassigned > 0 || (usedByRoom.get(null) ?? 0) > 0) {
    budgets.push({
      roomId: null,
      roomName: "No room yet",
      enrolledChildren: unassigned,
      limit: unassigned * creditsPerChild,
      used: usedByRoom.get(null) ?? 0,
    });
  }
  return budgets;
}

/**
 * True when the service's remaining credits are down to the office reserve,
 * so SparkPlay Learning must stop spending. Mirrors checkAndConsumeCredit's
 * fail-open rules: no Stripe key, no plan, or any lookup error = not reached.
 * Uses the admin client because regular staff can't read service_access.
 */
export async function isOfficeReserveReached(reserve: number): Promise<boolean> {
  if (!process.env.STRIPE_SECRET_KEY || reserve <= 0) return false;
  try {
    const serviceId = await getMyServiceId();
    if (!serviceId) return false;
    const admin = createAdminClient();
    const { data } = await admin
      .from("service_access")
      .select("plan, credit_balance")
      .eq("service_id", serviceId)
      .maybeSingle();
    if (!data?.plan) return false;
    return (data.credit_balance ?? 0) <= reserve;
  } catch (err) {
    console.error("isOfficeReserveReached failed:", err);
    return false;
  }
}

/** All ideas for one child, newest first (staff view). */
export async function getIdeasForChild(childId: string): Promise<HomeLearningIdea[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("home_learning_ideas")
    .select("*")
    .eq("child_id", childId)
    .neq("status", "discarded")
    .order("created_at", { ascending: false })
    .limit(20);
  return data ?? [];
}

/** Drafts waiting for an educator to check and send, across the service. */
export async function getDraftIdeas(): Promise<(HomeLearningIdea & { child_first_name: string })[]> {
  const supabase = await createClient();
  const { data: ideas } = await supabase
    .from("home_learning_ideas")
    .select("*")
    .eq("status", "draft")
    .order("created_at", { ascending: false })
    .limit(30);
  if (!ideas || ideas.length === 0) return [];
  const { data: children } = await supabase
    .from("children")
    .select("id, first_name")
    .in("id", [...new Set(ideas.map((i) => i.child_id))]);
  const nameById = new Map((children ?? []).map((c) => [c.id, c.first_name]));
  return ideas.map((i) => ({ ...i, child_first_name: nameById.get(i.child_id) ?? "Child" }));
}

/** Sent ideas a family can see (RLS limits this to their own linked children). */
export async function getSentIdeasForParent(childIds: string[]): Promise<HomeLearningIdea[]> {
  if (childIds.length === 0) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("home_learning_ideas")
    .select("*")
    .in("child_id", childIds)
    .eq("status", "sent")
    .is("family_dismissed_at", null)
    .order("sent_at", { ascending: false })
    .limit(30);
  return data ?? [];
}

/** "about 3 years old" / "about 18 months old" from a date of birth. */
export function describeAge(dateOfBirth: string | null): string | null {
  if (!dateOfBirth) return null;
  const dob = new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) return null;
  const months = Math.floor((Date.now() - dob.getTime()) / (1000 * 60 * 60 * 24 * 30.44));
  if (months < 0) return null;
  if (months < 24) return `about ${months} months old`;
  return `about ${Math.floor(months / 12)} years old`;
}
