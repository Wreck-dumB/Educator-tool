"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStaffContext } from "@/lib/supabase/regulatory";

import { friendlyDbError } from "@/lib/actionError";
export async function respondToRequest(formData: FormData) {
  const ctx = await requireStaffContext();
  if (!ctx.isManager) redirect("/record-requests?error=Only+the+Director+or+2IC+can+respond");
  const id = formData.get("id") as string;
  const { data: req, error } = await ctx.supabase
    .from("record_access_requests")
    .update({
      status: formData.get("status") as "provided",
      response_notes: (formData.get("response_notes") as string)?.trim() || null,
      responded_at: new Date().toISOString(),
      responded_by_user_id: ctx.user.id,
    })
    .eq("id", id)
    .select("requested_by_user_id")
    .single();
  if (error) redirect(`/record-requests?error=${encodeURIComponent(friendlyDbError(error))}`);
  await ctx.supabase.from("parent_notifications").insert({
    recipient_user_id: req.requested_by_user_id,
    type: "enrolment_update_reviewed",
    title: "Your records request has a reply",
    href: "/parent/records",
  });
  revalidatePath("/record-requests");
}
