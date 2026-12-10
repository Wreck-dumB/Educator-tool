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

/**
 * Records physical sleep checks (one child, or every ticked child in the room
 * at once). The time is always the server's clock: checks are recorded as
 * they happen, never back-filled.
 */
export async function recordSleepChecks(formData: FormData) {
  const supabase = await createClient();
  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) return failBack("Your account isn't linked to a centre right now, so nothing was saved. Try logging out and back in.", "/sleep");
  const back = (formData.get("back") as string) || "/sleep";
  const ids = formData.getAll("sleep_id").map(String).filter((id) => formData.get(`include_${id}`) === "on");
  if (ids.length === 0) return failBack("Tick at least one child you've just checked.", back);

  const { data: sleeps } = await supabase.from("daily_sleep").select("id, child_id, sleep_end").in("id", ids);
  const valid = (sleeps ?? []).filter((s) => !s.sleep_end);
  if (valid.length === 0) return failBack("Those children are no longer asleep. Refresh the page.", back);

  const rows = valid.map((s) => {
    const position = formData.get(`position_${s.id}`) as string;
    return {
      owner_user_id: ownerUserId,
      sleep_id: s.id,
      child_id: s.child_id,
      position: (["back", "side", "tummy", "upright"].includes(position) ? position : "back") as "back",
      breathing_ok: formData.get(`breathing_${s.id}`) === "on",
      skin_ok: formData.get(`skin_${s.id}`) === "on",
      note: ((formData.get(`note_${s.id}`) as string) ?? "").trim().slice(0, 500) || null,
    };
  });
  const missingPosition = valid.filter((s) => !["back", "side", "tummy", "upright"].includes(formData.get(`position_${s.id}`) as string));
  if (missingPosition.length > 0) return failBack("Choose the sleeping position for each child you checked.", back);

  await ensureSaved(await supabase.from("sleep_checks").insert(rows), { fallback: back });

  const concerns = rows.filter((r) => !r.breathing_ok || !r.skin_ok).map((r) => r.child_id);
  revalidatePath("/sleep");
  const sep = back.includes("?") ? "&" : "?";
  redirect(`${back}${sep}checked=${rows.length}${concerns.length ? `&concern=${concerns.join(",")}` : ""}#sleeping-now`);
}

/** Director: how often sleeping children must be checked (3-10 minutes). Centre settings are Director-only. */
export async function setSleepCheckInterval(formData: FormData) {
  const { requireStaffContext } = await import("@/lib/supabase/regulatory");
  const ctx = await requireStaffContext();
  if (!ctx.isDirector) return failBack("Only the Director can change the check interval.", "/sleep");
  const minutes = Number(formData.get("minutes"));
  if (!Number.isInteger(minutes) || minutes < 3 || minutes > 10) return failBack("Choose between 3 and 10 minutes.", "/sleep");
  await ensureSaved(
    await ctx.supabase.from("services").update({ sleep_check_minutes: minutes }).eq("director_user_id", ctx.ownerUserId).select("id"),
    { expectRows: true, fallback: "/sleep" },
  );
  revalidatePath("/sleep");
}
