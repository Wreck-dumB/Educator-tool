"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import { ensureSaved, failBack, friendlyDbError } from "@/lib/actionError";

export async function addSleepRecord(formData: FormData) {
  const supabase = await createClient();
  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) return failBack("Your account isn't linked to a centre right now, so nothing was saved. Try logging out and back in.");

  const childId = formData.get("child_id") as string;
  const date = formData.get("date") as string;
  const sleepStart = formData.get("sleep_start") as string;
  const sleepEnd = (formData.get("sleep_end") as string).trim() || null;
  const notes = (formData.get("notes") as string).trim() || null;

  await ensureSaved(await supabase.from("daily_sleep").insert({
    owner_user_id: ownerUserId,
    child_id: childId,
    date,
    sleep_start: sleepStart,
    sleep_end: sleepEnd,
    notes,
  }));

  revalidatePath(`/sleep?date=${date}`);
}

export async function updateSleepEnd(formData: FormData) {
  const supabase = await createClient();
  const id = formData.get("id") as string;
  const date = formData.get("date") as string;
  const sleepEnd = (formData.get("sleep_end") as string).trim() || null;

  await ensureSaved(await supabase.from("daily_sleep").update({ sleep_end: sleepEnd }).eq("id", id).select("id"), { expectRows: true });

  revalidatePath(`/sleep?date=${date}`);
}

export async function deleteSleepRecord(formData: FormData) {
  const supabase = await createClient();
  const id = formData.get("id") as string;
  const date = formData.get("date") as string;

  const { error } = await supabase.from("daily_sleep").delete().eq("id", id);
  // Sleep checks older than a day are kept by law; say so instead of failing silently.
  if (error) redirect(`/sleep?date=${encodeURIComponent(date)}&error=${encodeURIComponent(friendlyDbError(error))}`);

  revalidatePath(`/sleep?date=${date}`);
}
