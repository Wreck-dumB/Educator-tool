"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import { ensureSaved, failBack } from "@/lib/actionError";

export async function addNappyRecord(formData: FormData) {
  const supabase = await createClient();
  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) return failBack("Your account isn't linked to a centre right now, so nothing was saved. Try logging out and back in.");

  const childId = formData.get("child_id") as string;
  const date = formData.get("date") as string;
  const changedAt = formData.get("changed_at") as string;
  const nappyType = formData.get("nappy_type") as string;
  const notes = (formData.get("notes") as string).trim() || null;
  const secondAdult = ((formData.get("second_adult") as string) ?? "").trim().slice(0, 100) || null;

  await ensureSaved(await supabase.from("daily_nappy").insert({
    owner_user_id: ownerUserId,
    child_id: childId,
    date,
    changed_at: changedAt,
    nappy_type: nappyType as "wet" | "dirty" | "both" | "dry" | "na",
    notes,
    second_adult: secondAdult,
  }));

  revalidatePath(`/nappy?date=${date}`);
}

export async function deleteNappyRecord(formData: FormData) {
  const supabase = await createClient();
  const id = formData.get("id") as string;
  const date = formData.get("date") as string;

  await ensureSaved(await supabase.from("daily_nappy").delete().eq("id", id).select("id"), { expectRows: true });

  revalidatePath(`/nappy?date=${date}`);
}
