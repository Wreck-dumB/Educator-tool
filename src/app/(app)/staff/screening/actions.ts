"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaffContext } from "@/lib/supabase/regulatory";
import { ensureSaved, failBack } from "@/lib/actionError";
import { todayInCentre } from "@/lib/dates";
import { INDUCTION_ITEMS, REFEREE_TOPICS, SCREENING_CHECKS, type Referee, type ScreeningCheck } from "@/lib/staffScreening";

async function load(staffUserId: string) {
  const ctx = await requireStaffContext();
  const back = `/staff/screening?user=${encodeURIComponent(staffUserId)}`;
  if (!ctx.isManager) return { ctx, back, row: null, denied: true as const };
  const { data: member } = await ctx.supabase.from("staff_memberships").select("user_id").eq("service_id", ctx.serviceId ?? "").eq("user_id", staffUserId).maybeSingle();
  if (!member) return { ctx, back, row: null, denied: true as const };
  const { data: row } = await ctx.supabase.from("staff_screening").select("*").eq("owner_user_id", ctx.ownerUserId).eq("staff_user_id", staffUserId).maybeSingle();
  return { ctx, back, row, denied: false as const };
}

function dateOk(d: string, today: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= today;
}

async function save(ctx: Awaited<ReturnType<typeof requireStaffContext>>, staffUserId: string, patch: Record<string, unknown>, back: string) {
  await ensureSaved(
    await ctx.supabase.from("staff_screening").upsert({ owner_user_id: ctx.ownerUserId, staff_user_id: staffUserId, ...patch }, { onConflict: "owner_user_id,staff_user_id" }).select("id"),
    { expectRows: true, fallback: back },
  );
  revalidatePath("/staff/screening");
  revalidatePath("/staff");
  // Clean URL: drops any earlier error message.
  redirect(`${back}&saved=1`);
}

/** Saves the screening checks and induction ticks in one go. */
export async function saveScreeningChecklist(formData: FormData) {
  const staffUserId = String(formData.get("staff_user_id") ?? "");
  const { ctx, back, row, denied } = await load(staffUserId);
  if (denied) return failBack("Only the Director or 2IC can record screening, for someone in this centre.", "/staff/screening");
  const today = todayInCentre();
  const merge = (items: readonly { key: string }[], prefix: string, prev: Record<string, ScreeningCheck>) => {
    const out: Record<string, ScreeningCheck> = {};
    for (const it of items) {
      const on = String(formData.get(`${prefix}_${it.key}`) ?? "");
      const note = String(formData.get(`${prefix}_${it.key}_note`) ?? "").trim().slice(0, 500);
      if (!on) continue;
      if (!dateOk(on, today)) throw new Error("bad date");
      const old = prev?.[it.key];
      out[it.key] = old && old.done_on === on ? { ...old, note: note || undefined } : { done_on: on, by: ctx.myName, note: note || undefined };
    }
    return out;
  };
  let checks, induction;
  try {
    checks = merge(SCREENING_CHECKS, "check", (row?.checks ?? {}) as Record<string, ScreeningCheck>);
    induction = merge(INDUCTION_ITEMS, "ind", (row?.induction ?? {}) as Record<string, ScreeningCheck>);
  } catch {
    return failBack("Dates can't be in the future.", back);
  }
  await save(ctx, staffUserId, { checks, induction }, back);
}

export async function addReferee(formData: FormData) {
  const staffUserId = String(formData.get("staff_user_id") ?? "");
  const { ctx, back, row, denied } = await load(staffUserId);
  if (denied) return failBack("Only the Director or 2IC can record referee checks.", "/staff/screening");
  const name = String(formData.get("name") ?? "").trim().slice(0, 120);
  const relationship = String(formData.get("relationship") ?? "").trim().slice(0, 200);
  const contactedOn = String(formData.get("contacted_on") ?? "");
  if (!name || !relationship) return failBack("Enter the referee's name and how they know the applicant.", back);
  if (!dateOk(contactedOn, todayInCentre())) return failBack("Enter the date you spoke to the referee (not in the future).", back);
  const referees = ((row?.referees ?? []) as Referee[]).slice(0, 9);
  referees.push({
    name,
    relationship,
    recent_supervisor: formData.get("recent_supervisor") === "on",
    method: formData.get("method") === "written" ? "written" : "verbal",
    contacted_on: contactedOn,
    topics: REFEREE_TOPICS.map((t) => t.key).filter((k) => formData.get(`topic_${k}`) === "on"),
    concerns: String(formData.get("concerns") ?? "").trim().slice(0, 1000),
    by: ctx.myName,
  });
  await save(ctx, staffUserId, { referees }, back);
}
