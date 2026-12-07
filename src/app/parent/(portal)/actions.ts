"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function markAllNotificationsRead() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  await supabase
    .from("parent_notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("recipient_user_id", user.id)
    .is("read_at", null);

  revalidatePath("/parent");
}

// SparkPlay at Home: a family saves an idea for later, or marks it "not for
// us". Goes through a narrow database function so families can only change
// these two flags on ideas sent to their own child, never the idea itself.
export async function setHomeIdeaState(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const ideaId = String(formData.get("idea_id") ?? "");
  const action = String(formData.get("action") ?? "");
  if (!ideaId || (action !== "save" && action !== "unsave" && action !== "dismiss")) return;

  const { error } = await supabase.rpc("set_home_learning_idea_family_state", {
    _idea_id: ideaId,
    _action: action,
  });
  if (error) console.error("set_home_learning_idea_family_state failed", error);

  revalidatePath("/parent");
}
