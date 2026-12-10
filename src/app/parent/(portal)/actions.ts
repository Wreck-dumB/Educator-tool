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

/** Ask the centre to give another carer app access (Director/2IC approve). */
export async function requestCarerAccess(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const back = "/parent/file#carer-access";
  const name = String(formData.get("carer_name") ?? "").trim().slice(0, 120);
  const email = String(formData.get("carer_email") ?? "").trim().toLowerCase().slice(0, 254);
  const relationship = String(formData.get("relationship") ?? "").trim().slice(0, 60);
  if (!name || !relationship || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    redirect(`/parent/file?carer=${encodeURIComponent("Fill in their name, email and how they're related.")}#carer-access`);
  }
  if (email === (user.email ?? "").toLowerCase()) {
    redirect(`/parent/file?carer=${encodeURIComponent("That's your own email. Enter the other carer's email.")}#carer-access`);
  }
  const { error } = await supabase.from("carer_access_requests").insert({
    child_id: String(formData.get("child_id")),
    carer_name: name,
    carer_email: email,
    relationship,
  });
  if (error) {
    const msg = error.code === "23505" ? "You've already asked for this person. The centre will check it soon." : "That request couldn't be sent. Please try again.";
    redirect(`/parent/file?carer=${encodeURIComponent(msg)}#carer-access`);
  }
  revalidatePath("/parent/file");
  redirect(`/parent/file?carer=sent#carer-access`);
}

export async function cancelCarerAccessRequest(formData: FormData) {
  const supabase = await createClient();
  await supabase.from("carer_access_requests").delete().eq("id", String(formData.get("id"))).eq("status", "pending");
  revalidatePath("/parent/file");
  redirect("/parent/file#carer-access");
}
