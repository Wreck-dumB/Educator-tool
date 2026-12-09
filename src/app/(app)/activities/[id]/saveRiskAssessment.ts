"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import type { RiskAssessmentSuggestion } from "@/lib/types/domain";
import { ensureSaved } from "@/lib/actionError";

export async function saveRiskAssessment(
  activityId: string,
  activityTitle: string,
  suggestion: RiskAssessmentSuggestion,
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
    .from("risk_assessments")
    .insert({
      owner_user_id: ownerUserId,
      activity_id: activityId,
      title: `Risk assessment: ${activityTitle}`,
      context_notes: suggestion.contextNotes,
      hazards: suggestion.hazards,
      involves_excursion: suggestion.involvesExcursion,
      involves_sleep_rest: suggestion.involvesSleepRest,
      involves_water: suggestion.involvesWater,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Could not save risk assessment" };
  }

  revalidatePath(`/activities/${activityId}`);
  revalidatePath("/risk-assessments");
  return { id: data.id };
}

export async function markRiskAssessmentReviewed(id: string, activityId: string | null) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await ensureSaved(await supabase.from("risk_assessments").update({ reviewed_at: new Date().toISOString() }).eq("id", id).select("id"), { expectRows: true });
  if (activityId) revalidatePath(`/activities/${activityId}`);
  revalidatePath("/risk-assessments");
}
