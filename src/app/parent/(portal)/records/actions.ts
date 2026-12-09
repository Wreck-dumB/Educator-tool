"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendEmail, escapeHtml } from "@/lib/email";

import { friendlyDbError } from "@/lib/actionError";
export async function requestRecords(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const childId = formData.get("child_id") as string;
  const what = (formData.get("records_requested") as string)?.trim();
  if (!what) redirect("/parent/records?error=Tell+the+service+which+records+you+want");
  const { data: child } = await supabase.from("children").select("owner_user_id, first_name").eq("id", childId).maybeSingle();
  if (!child) redirect("/parent/records?error=Child+not+found");
  const { error } = await supabase.from("record_access_requests").insert({
    owner_user_id: child.owner_user_id,
    child_id: childId,
    requested_by_user_id: user.id,
    records_requested: what,
  });
  if (error) redirect(`/parent/records?error=${encodeURIComponent(friendlyDbError(error))}`);
  try {
    const admin = createAdminClient();
    const { data: dir } = await admin.auth.admin.getUserById(child.owner_user_id);
    if (dir.user?.email) {
      await sendEmail({
        to: dir.user.email,
        subject: "A family has asked for their child's records",
        html: `<p>A parent has requested records for ${escapeHtml(child.first_name)}. Open <strong>Compliance &amp; Quality → Record Requests</strong> in DR. SparkPlay to respond.</p>`,
      });
    }
  } catch (err) {
    console.error("Record request email failed (request saved):", err);
  }
  revalidatePath("/parent/records");
  redirect("/parent/records?ok=1");
}
