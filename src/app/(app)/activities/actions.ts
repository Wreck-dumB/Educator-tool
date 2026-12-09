"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ensureSaved } from "@/lib/actionError";

export async function archiveActivity(formData: FormData) {
  const supabase = await createClient();
  const id = formData.get("id") as string;
  await ensureSaved(await supabase.from("generated_activities").update({ is_archived: true }).eq("id", id).select("id"), { expectRows: true });
  revalidatePath("/activities");
  revalidatePath(`/activities/${id}`);
}

export async function unarchiveActivity(formData: FormData) {
  const supabase = await createClient();
  const id = formData.get("id") as string;
  await ensureSaved(await supabase.from("generated_activities").update({ is_archived: false }).eq("id", id).select("id"), { expectRows: true });
  revalidatePath("/activities");
  revalidatePath(`/activities/${id}`);
}

export async function deleteActivity(formData: FormData) {
  const supabase = await createClient();
  const id = formData.get("id") as string;
  await ensureSaved(await supabase.from("generated_activities").delete().eq("id", id).select("id"), { expectRows: true });
  redirect("/activities");
}
