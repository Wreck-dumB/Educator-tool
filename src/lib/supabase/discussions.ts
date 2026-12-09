import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";

export const KIND_LABELS: Record<string, string> = {
  policy: "Policy wording",
  qip_item: "QIP item",
  qip_checkin: "QIP check-in",
  qip_general: "QIP",
};

export const STATUS_LABELS: Record<string, string> = {
  open: "Open for discussion",
  accepted: "Accepted",
  declined: "Declined",
  withdrawn: "Withdrawn",
};

/** Display names for a set of user ids (staff can read their colleagues' profiles). */
export async function namesFor(ids: (string | null | undefined)[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter((x): x is string => !!x))];
  if (!unique.length) return new Map();
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("id, display_name").in("id", unique);
  return new Map((data ?? []).map((p) => [p.id, p.display_name ?? "Team member"]));
}

export async function getOpenDiscussionCount(filter?: { policyId?: string; qip?: boolean }): Promise<number> {
  const supabase = await createClient();
  const owner = await getMyServiceOwnerId();
  if (!owner) return 0;
  let q = supabase.from("change_proposals").select("id", { count: "exact", head: true }).eq("owner_user_id", owner).eq("status", "open");
  if (filter?.policyId) q = q.eq("policy_id", filter.policyId);
  if (filter?.qip) q = q.in("kind", ["qip_item", "qip_checkin", "qip_general"]);
  const { count } = await q;
  return count ?? 0;
}
