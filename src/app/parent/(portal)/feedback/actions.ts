"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/actionError";

/** A family sends a compliment, idea, question or concern to the centre. */
export async function sendFeedback(formData: FormData) {
  const supabase = await createClient();
  const childId = String(formData.get("child_id") ?? "");
  const category = String(formData.get("category") ?? "");
  const body = String(formData.get("body") ?? "").trim().slice(0, 2000);
  if (!/^[0-9a-f-]{36}$/i.test(childId)) redirect("/parent/feedback?error=Choose+your+child.");
  if (!["compliment", "idea", "question", "concern"].includes(category)) redirect("/parent/feedback?error=Choose+what+kind+of+feedback+it+is.");
  if (!body) redirect("/parent/feedback?error=Write+your+feedback+first.");
  const { error } = await supabase.from("meeting_suggestions").insert({
    child_id: childId,
    category: category as "compliment" | "idea" | "question" | "concern",
    body,
  });
  if (error) redirect(`/parent/feedback?error=${encodeURIComponent(friendlyDbError(error))}`);
  revalidatePath("/parent/feedback");
  redirect("/parent/feedback?sent=1");
}
