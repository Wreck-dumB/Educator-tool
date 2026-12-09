import { revalidatePath } from "next/cache";
import type { createClient } from "@/lib/supabase/server";
import type { PolicySnapshot } from "@/lib/types/database.types";
import { snapshotOf } from "@/lib/policyEdits";
import { friendlyDbError } from "@/lib/actionError";

/** Shared by "save now" and accepting a discussed proposal. */
export async function applyPolicySnapshot(
  supabase: Awaited<ReturnType<typeof createClient>>,
  current: { id: string; owner_user_id: string; version: number; title: string; purpose: string | null; scope: string | null; procedure_steps: PolicySnapshot["procedure_steps"]; related_legislation: string[] },
  next: PolicySnapshot,
  note: string | null,
): Promise<{ ok: true } | { error: string }> {
  const { error: vErr } = await supabase.from("policy_versions").insert({
    policy_id: current.id,
    owner_user_id: current.owner_user_id,
    snapshot: snapshotOf(current),
    change_note: note,
  });
  if (vErr) return { error: friendlyDbError(vErr) };
  const { data, error } = await supabase
    .from("policies")
    .update({
      ...next,
      version: (current.version ?? 1) + 1,
      updated_at: new Date().toISOString(),
      // Changed wording needs looking over again before it counts as reviewed.
      reviewed_at: null,
    })
    .eq("id", current.id)
    .eq("version", current.version ?? 1)
    .select("id");
  if (error) return { error: friendlyDbError(error) };
  if (!data?.length) return { error: "Someone else changed this policy at the same moment. Reload and try again." };
  revalidatePath(`/policies/${current.id}`);
  revalidatePath("/policies");
  return { ok: true };
}

