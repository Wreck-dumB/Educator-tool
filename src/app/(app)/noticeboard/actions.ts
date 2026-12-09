"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

import { friendlyDbError } from "@/lib/actionError";
export async function takeCharge(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("take_charge");
  const back = (formData.get("back") as string) || "/dashboard";
  if (error) redirect(`${back}?error=${encodeURIComponent(friendlyDbError(error))}`);
  revalidatePath("/dashboard");
  revalidatePath("/noticeboard");
  redirect(back);
}

export async function endCharge(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("end_charge");
  const back = (formData.get("back") as string) || "/dashboard";
  if (error) redirect(`${back}?error=${encodeURIComponent(friendlyDbError(error))}`);
  revalidatePath("/dashboard");
  revalidatePath("/noticeboard");
  redirect(back);
}

export async function addComplianceHistory(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: owner } = await supabase.rpc("my_service_owner_id");
  const { error } = await supabase.from("service_compliance_history").insert({
    owner_user_id: owner as string,
    event_date: formData.get("event_date") as string,
    event_type: formData.get("event_type") as string,
    summary: (formData.get("summary") as string)?.trim(),
    issued_by: (formData.get("issued_by") as string)?.trim() || null,
    reference: (formData.get("reference") as string)?.trim() || null,
    resolved_on: (formData.get("resolved_on") as string) || null,
    recorded_by_user_id: user.id,
  });
  if (error) redirect(`/noticeboard?error=${encodeURIComponent(friendlyDbError(error))}`);
  revalidatePath("/noticeboard");
}
