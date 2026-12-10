"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaffContext } from "@/lib/supabase/regulatory";
import { ensureSaved, failBack } from "@/lib/actionError";
import { todayInCentre } from "@/lib/dates";

const BACK = "/fees";
const UNITS = ["day", "half_day", "hour", "week", "session"];

export async function addFeeRate(formData: FormData) {
  const ctx = await requireStaffContext();
  if (!ctx.isManager) return failBack("Only the Director or 2IC can change fees.", BACK);
  const feeName = String(formData.get("fee_name") ?? "").trim().slice(0, 120);
  const unit = String(formData.get("unit") ?? "day");
  const amount = Number(String(formData.get("amount") ?? "").replace(/[$,\s]/g, ""));
  const effectiveFrom = String(formData.get("effective_from") ?? "");
  const notified = String(formData.get("families_notified_on") ?? "");
  if (!feeName) return failBack("Give the fee a name (e.g. Long day – Nursery).", BACK);
  if (!UNITS.includes(unit)) return failBack("Choose what the fee is charged per.", BACK);
  if (!Number.isFinite(amount) || amount < 0 || amount > 100000) return failBack("Enter the fee in dollars, e.g. 142.50.", BACK);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom)) return failBack("Choose the date families are first charged this fee.", BACK);
  if (notified && (!/^\d{4}-\d{2}-\d{2}$/.test(notified) || notified > todayInCentre())) return failBack("The 'families told on' date can't be in the future.", BACK);
  await ensureSaved(
    await ctx.supabase.from("fee_rates").insert({
      owner_user_id: ctx.ownerUserId,
      fee_name: feeName,
      unit: unit as "day",
      amount_cents: Math.round(amount * 100),
      effective_from: effectiveFrom,
      families_notified_on: notified || null,
      notes: String(formData.get("notes") ?? "").trim().slice(0, 500) || null,
    }),
    { fallback: BACK },
  );
  revalidatePath(BACK);
  redirect(`${BACK}?saved=1`);
}

export async function markFamiliesNotified(formData: FormData) {
  const ctx = await requireStaffContext();
  if (!ctx.isManager) return failBack("Only the Director or 2IC can change fees.", BACK);
  const on = String(formData.get("on") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(on) || on > todayInCentre()) return failBack("Choose the date families were told (not in the future).", BACK);
  await ensureSaved(
    await ctx.supabase.from("fee_rates").update({ families_notified_on: on }).eq("id", String(formData.get("id"))).select("id"),
    { expectRows: true, fallback: BACK },
  );
  revalidatePath(BACK);
  redirect(`${BACK}?saved=1`);
}

export async function removeFutureFeeRate(formData: FormData) {
  const ctx = await requireStaffContext();
  if (!ctx.isManager) return failBack("Only the Director or 2IC can change fees.", BACK);
  await ensureSaved(
    await ctx.supabase.from("fee_rates").delete().eq("id", String(formData.get("id"))).select("id"),
    { expectRows: true, fallback: BACK, nothingChanged: "Only a rate that hasn't started yet can be removed." },
  );
  revalidatePath(BACK);
  redirect(`${BACK}?saved=1`);
}

export async function setReceivesWrp(formData: FormData) {
  const ctx = await requireStaffContext();
  if (!ctx.isDirector) return failBack("Only the Director can change this.", BACK);
  await ensureSaved(
    await ctx.supabase.from("services").update({ receives_wrp: formData.get("value") === "true" }).eq("director_user_id", ctx.ownerUserId).select("id"),
    { expectRows: true, fallback: BACK },
  );
  revalidatePath(BACK);
  redirect(BACK);
}
