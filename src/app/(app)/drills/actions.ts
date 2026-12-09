"use server";

import { redirect } from "next/navigation";
import { friendlyDbError } from "@/lib/actionError";
import { revalidatePath } from "next/cache";
import { requireStaffContext } from "@/lib/supabase/regulatory";

const back = (msg: string, key = "error") => redirect(`/drills?${key}=${encodeURIComponent(msg)}`);
const num = (v: FormDataEntryValue | null) => (v && String(v).trim() !== "" ? Number(v) : null);

export async function recordDrill(formData: FormData) {
  const ctx = await requireStaffContext();
  const drillDate = formData.get("drill_date") as string;
  const conductedBy = (formData.get("conducted_by_name") as string)?.trim() || ctx.myName;
  if (!drillDate) back("Enter the date of the drill.");
  const { error } = await ctx.supabase.from("emergency_drills").insert({
    owner_user_id: ctx.ownerUserId,
    drill_date: drillDate,
    drill_type: (formData.get("drill_type") as "evacuation") || "evacuation",
    scenario: (formData.get("scenario") as string)?.trim() || null,
    start_time: (formData.get("start_time") as string) || null,
    duration_minutes: num(formData.get("duration_minutes")),
    children_present: num(formData.get("children_present")),
    staff_present: num(formData.get("staff_present")),
    all_accounted_for: formData.get("all_accounted_for") !== "no",
    issues: (formData.get("issues") as string)?.trim() || null,
    improvements: (formData.get("improvements") as string)?.trim() || null,
    conducted_by_name: conductedBy,
    recorded_by_user_id: ctx.user.id,
  });
  if (error) back(friendlyDbError(error));
  revalidatePath("/drills");
  revalidatePath("/dashboard");
  back("Drill recorded.", "ok");
}

export async function markProceduresReviewed(formData: FormData) {
  const ctx = await requireStaffContext();
  if (!ctx.isDirector || !ctx.serviceId) back("Only the Director can confirm the review.");
  const day = new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" });
  const patch =
    formData.get("field") === "floor_plan" ? { emergency_floor_plan_displayed_on: day } : { emergency_procedures_reviewed_on: day };
  const { error } = await ctx.supabase
    .from("services")
    .update(patch)
    .eq("id", ctx.serviceId!);
  if (error) back(friendlyDbError(error));
  revalidatePath("/drills");
}
