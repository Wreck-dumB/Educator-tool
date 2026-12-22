import { createClient } from "@/lib/supabase/server";

export interface StaffNotification {
  id: string;
  type: "material_order_alert" | "birthday_reminder" | "immunisation_overdue" | "broadcast_message" | "discussion_raised" | "discussion_decided" | "home_learning_tried" | "meeting_action" | "meeting_minutes" | "family_feedback";
  title: string;
  body: string | null;
  href: string | null;
  read_at: string | null;
  created_at: string;
}

export async function getUnreadStaffNotifications(): Promise<StaffNotification[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("staff_notifications")
    .select("id, type, title, body, href, read_at, created_at")
    .is("read_at", null)
    .order("created_at", { ascending: false })
    .limit(20);
  return (data ?? []) as StaffNotification[];
}

export async function markStaffNotificationsRead(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const supabase = await createClient();
  // Must report failure: Staff "Dismiss" silently did nothing until 0093.
  const { ensureSaved } = await import("@/lib/actionError");
  await ensureSaved(
    await supabase.from("staff_notifications").update({ read_at: new Date().toISOString() }).in("id", ids).select("id"),
    { expectRows: true },
  );
  // Without this the card stayed on screen after Dismiss until a reload.
  const { revalidatePath } = await import("next/cache");
  revalidatePath("/dashboard");
}

/**
 * Tells the rest of the team something was raised for discussion. Never
 * blocks the save: if the notification fails, the discussion still exists.
 */
export async function notifyTeamOfProposal(proposalId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("notify_team_of_proposal", { _proposal_id: proposalId });
  if (error) console.error("notify_team_of_proposal failed:", error.message);
}

export async function notifyProposalDecided(proposalId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("notify_proposal_decided", { _proposal_id: proposalId });
  if (error) console.error("notify_proposal_decided failed:", error.message);
}
