"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import type { SafeWorkProcedureSuggestion } from "@/lib/types/domain";
import { ensureSaved } from "@/lib/actionError";

export async function saveSafeWorkProcedure(
  taskTitle: string,
  taskDescription: string,
  suggestion: SafeWorkProcedureSuggestion,
): Promise<{ id: string } | { error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Not authenticated" };
  }

  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) {
    return { error: "No active service membership" };
  }

  const { data, error } = await supabase
    .from("safe_work_procedures")
    .insert({
      owner_user_id: ownerUserId,
      task_title: taskTitle,
      task_description: taskDescription,
      ppe_required: suggestion.ppeRequired,
      steps: suggestion.steps,
      hazards: suggestion.hazards,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Could not save safe work procedure" };
  }

  revalidatePath("/safe-work-procedures");
  return { id: data.id };
}

export async function markSafeWorkProcedureReviewed(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const id = formData.get("id") as string;
  await ensureSaved(await supabase.from("safe_work_procedures").update({ reviewed_at: new Date().toISOString() }).eq("id", id).select("id"), { expectRows: true });
  revalidatePath(`/safe-work-procedures/${id}`);
  revalidatePath("/safe-work-procedures");
}
