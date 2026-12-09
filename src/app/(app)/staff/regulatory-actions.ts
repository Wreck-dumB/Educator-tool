"use server";

import { todayInCentre } from "@/lib/dates";
import { friendlyDbError } from "@/lib/actionError";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStaffContext } from "@/lib/supabase/regulatory";

const back = (msg: string) => redirect(`/staff?error=${encodeURIComponent(msg)}`);

// Director-only via RLS ("Director can update staff role/status").
export async function setEducationalLeader(formData: FormData) {
  const ctx = await requireStaffContext();
  if (!ctx.isDirector) back("Only the Director can designate the educational leader.");
  const id = formData.get("id") as string;
  const value = formData.get("value") === "true";
  // Reg 148: one educational leader is designated for the service.
  if (value && ctx.serviceId) {
    await ctx.supabase.from("staff_memberships").update({ is_educational_leader: false }).eq("service_id", ctx.serviceId).neq("id", id);
  }
  const { error } = await ctx.supabase.from("staff_memberships").update({ is_educational_leader: value }).eq("id", id);
  if (error) back(friendlyDbError(error));
  revalidatePath("/staff");
  revalidatePath("/noticeboard");
}

export async function updateStaffEmployment(formData: FormData) {
  const ctx = await requireStaffContext();
  if (!ctx.isDirector) back("Only the Director can change employment details.");
  const { error } = await ctx.supabase
    .from("staff_memberships")
    .update({
      started_on: (formData.get("started_on") as string) || null,
      engagement_type: (formData.get("engagement_type") as "direct") || "direct",
    })
    .eq("id", formData.get("id") as string);
  if (error) back(friendlyDbError(error));
  revalidatePath("/staff");
  revalidatePath("/compliance");
}

export async function markWorkerRegisterUpdated() {
  const ctx = await requireStaffContext();
  if (!ctx.isDirector || !ctx.serviceId) back("Only the Director can confirm the worker register.");
  const { error } = await ctx.supabase.from("services").update({ worker_register_updated_at: new Date().toISOString() }).eq("id", ctx.serviceId!);
  if (error) back(friendlyDbError(error));
  revalidatePath("/staff");
  revalidatePath("/dashboard");
}

export async function addRegulatorNotice(formData: FormData) {
  const ctx = await requireStaffContext();
  if (!ctx.isDirector) back("Only the Director can record regulator notices.");
  const issuedOn = formData.get("issued_on") as string;
  const { error } = await ctx.supabase.from("staff_regulator_notices").insert({
    owner_user_id: ctx.ownerUserId,
    staff_user_id: formData.get("staff_user_id") as string,
    notice_type: formData.get("notice_type") as "suspension",
    issued_on: issuedOn,
    effective_from: (formData.get("effective_from") as string) || issuedOn,
    effective_to: (formData.get("effective_to") as string) || null,
    details: (formData.get("details") as string)?.trim() || null,
    recorded_by_user_id: ctx.user.id,
  });
  if (error) back(friendlyDbError(error));
  revalidatePath("/staff");
  revalidatePath("/staff/roster");
}

export async function endRegulatorNotice(formData: FormData) {
  const ctx = await requireStaffContext();
  if (!ctx.isDirector) back("Only the Director can change regulator notices.");
  const { error } = await ctx.supabase
    .from("staff_regulator_notices")
    .update({ effective_to: (formData.get("effective_to") as string) || todayInCentre() })
    .eq("id", formData.get("id") as string);
  if (error) back(friendlyDbError(error));
  revalidatePath("/staff");
}
