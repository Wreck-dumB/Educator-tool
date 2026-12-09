"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import { encryptField } from "@/lib/encryption";
import { ensureSaved, friendlyDbError } from "@/lib/actionError";

export async function addComplianceRecord(formData: FormData) {
  const supabase = await createClient();
  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) redirect("/dashboard");

  const staffUserId = formData.get("staff_user_id") as string;
  const complianceType = formData.get("compliance_type") as
    | "wwcc" | "first_aid" | "anaphylaxis" | "asthma"
    | "child_protection" | "child_safety_foundation" | "child_safety_advanced" | "fire_safety" | "food_safety" | "other";
  const label = (formData.get("label") as string)?.trim();
  const referenceNumber = (formData.get("reference_number") as string)?.trim() || null;
  const issuedDate = (formData.get("issued_date") as string) || null;
  let expiryDate = (formData.get("expiry_date") as string) || null;
  // Child protection / child safety training must be renewed every 2 years
  // (Regs 128B–128E): default the expiry if the certificate doesn't show one.
  if (!expiryDate && issuedDate && ["child_protection", "child_safety_foundation", "child_safety_advanced"].includes(complianceType)) {
    const d = new Date(issuedDate + "T00:00:00");
    d.setFullYear(d.getFullYear() + 2);
    expiryDate = d.toLocaleDateString("en-CA");
  }
  const verified = formData.get("verified") === "on";
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const notes = (formData.get("notes") as string)?.trim() || null;

  if (!staffUserId || !complianceType || !label) {
    redirect("/compliance?error=Missing+required+fields");
  }

  const { error } = await supabase.from("staff_compliance").insert({
    owner_user_id: ownerUserId,
    staff_user_id: staffUserId,
    compliance_type: complianceType,
    label,
    reference_number: encryptField(referenceNumber),
    issued_date: issuedDate,
    expiry_date: expiryDate,
    notes,
    ...(complianceType === "wwcc"
      ? {
          wwcc_status: "current" as const,
          verified_at: verified ? new Date().toISOString() : null,
          verified_by_user_id: verified ? user?.id ?? null : null,
          verification_method: verified ? ((formData.get("verification_method") as string)?.trim() || "Online check with the state screening agency") : null,
        }
      : {}),
  });

  if (error) redirect(`/compliance?error=${encodeURIComponent(friendlyDbError(error))}`);

  revalidatePath("/compliance");
  revalidatePath("/dashboard");
  redirect("/compliance");
}

export async function deleteComplianceRecord(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("staff_compliance").delete().eq("id", id);
  if (error) redirect(`/compliance?error=${encodeURIComponent(friendlyDbError(error))}`);
  revalidatePath("/compliance");
}

export async function verifyWwcc(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { error } = await supabase
    .from("staff_compliance")
    .update({
      verified_at: new Date().toISOString(),
      verified_by_user_id: user.id,
      verification_method: (formData.get("verification_method") as string)?.trim() || "Online check with the state screening agency",
      wwcc_status: "current",
    })
    .eq("id", formData.get("id") as string);
  if (error) redirect(`/compliance?error=${encodeURIComponent(friendlyDbError(error))}`);
  revalidatePath("/compliance");
}

// Regs 176B–176C: when a worker's WWCC is suspended, cancelled, barred or
// changes, the provider must tell the regulator within 24 hours. Recording
// the change opens that notification with its countdown.
export async function changeWwccStatus(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) redirect("/dashboard");
  const id = formData.get("id") as string;
  const status = formData.get("wwcc_status") as "current" | "pending" | "interim_bar" | "suspended" | "cancelled" | "expired";
  const { data: rec, error } = await supabase
    .from("staff_compliance")
    .update({ wwcc_status: status })
    .eq("id", id)
    .select("staff_user_id")
    .single();
  if (error || !rec) redirect(`/compliance?error=${encodeURIComponent(error?.message ?? "Not found")}`);
  if (status !== "current") {
    const { data: prof } = await supabase.from("profiles").select("display_name").eq("id", rec.staff_user_id).maybeSingle();
    const now = new Date();
    await ensureSaved(await supabase.from("regulatory_notifications").insert({
      owner_user_id: ownerUserId,
      kind: "wwcc_status_change",
      title: `WWCC ${status.replace("_", " ")}: ${prof?.display_name ?? "staff member"}`,
      details: "Recorded on the Compliance Tracker. The person must not work with children while barred, suspended or cancelled.",
      became_aware_at: now.toISOString(),
      due_at: new Date(now.getTime() + 24 * 3600000).toISOString(),
      notify_body: "Regulatory authority",
      created_by_user_id: user.id,
    }));
  }
  revalidatePath("/compliance");
  revalidatePath("/notifications");
  redirect(status === "current" ? "/compliance" : "/notifications?ok=WWCC+change+recorded.+Notify+the+regulator+within+24+hours.");
}
