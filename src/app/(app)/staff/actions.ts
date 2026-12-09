"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { StaffInviteRole, StaffRole, StaffMembershipStatus } from "@/lib/types/database.types";
import { sendEmail, staffInviteEmail } from "@/lib/email";
import { createAdminClient } from "@/lib/supabase/admin";
import { getMyServiceId } from "@/lib/supabase/billing";
import { getMyStaffRole } from "@/lib/supabase/staff";
import { logAuditEvent } from "@/lib/supabase/auditLog";
import { ensureSaved, friendlyDbError } from "@/lib/actionError";

const ROLE_LABELS: Record<string, string> = {
  "2ic": "2IC (Assistant Director)",
  staff: "Staff",
};

export async function createStaffInvite(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const serviceId = formData.get("service_id") as string;
  const invitedEmail = (formData.get("invited_email") as string)?.trim();
  const invitedRole = formData.get("invited_role") as StaffInviteRole;

  if (!invitedEmail) {
    redirect("/staff?error=Please enter an email");
  }

  // RLS's grant-ceiling check on staff_invites rejects a 2IC trying to
  // invite at 'director' role at the database level -- this isn't just a
  // UI restriction (the <select> below only offers valid options anyway).
  const { data: invite, error } = await supabase
    .from("staff_invites")
    .insert({
      service_id: serviceId,
      invited_email: invitedEmail,
      invited_role: invitedRole,
      invited_by: user.id,
    })
    .select("token")
    .single();

  if (error) {
    redirect(`/staff?error=${encodeURIComponent(friendlyDbError(error))}`);
  }

  // The invite row is already created regardless of whether the email goes
  // out, so on failure we still surface the accept link for manual sharing.
  let emailSent = false;
  try {
    const { data: service } = await supabase.from("services").select("name").eq("id", serviceId).maybeSingle();
    emailSent = await sendEmail(
      staffInviteEmail(invitedEmail, service?.name ?? "your service", ROLE_LABELS[invitedRole] ?? invitedRole, invite.token)
    );
  } catch (err) {
    console.error("Staff invite email failed (invite itself still created):", err);
  }

  revalidatePath("/staff");
  if (emailSent) {
    redirect(`/staff?invited=${encodeURIComponent(invitedEmail)}`);
  }
  redirect(`/staff?invited=${encodeURIComponent(invitedEmail)}&emailFailed=1&token=${invite.token}`);
}

export async function revokeStaffInvite(formData: FormData) {
  const supabase = await createClient();
  const id = formData.get("id") as string;

  await ensureSaved(await supabase.from("staff_invites").update({ status: "revoked" }).eq("id", id).select("id"), { expectRows: true });

  revalidatePath("/staff");
}

export async function updateStaffMemberRole(formData: FormData) {
  const supabase = await createClient();
  const id = formData.get("id") as string;
  const role = formData.get("role") as StaffRole;

  await ensureSaved(await supabase.from("staff_memberships").update({ role }).eq("id", id).select("id"), { expectRows: true });

  revalidatePath("/staff");
}

export async function setStaffMemberStatus(formData: FormData) {
  const supabase = await createClient();
  const id = formData.get("id") as string;
  const status = formData.get("status") as StaffMembershipStatus;

  await ensureSaved(await supabase
    .from("staff_memberships")
    .update({ status, removed_at: status === "removed" ? new Date().toISOString() : null })
    .eq("id", id).select("id"), { expectRows: true });

  revalidatePath("/staff");
}

// Director-only (RLS: "Director can update staff role/status for own
// service"). A Responsible Person can see children's and families'
// information outside their rostered shift; everyone else only while signed
// in for a shift (migration 0076).
export async function setResponsiblePerson(formData: FormData) {
  const supabase = await createClient();
  const id = formData.get("id") as string;
  const value = formData.get("value") === "true";

  await ensureSaved(await supabase.from("staff_memberships").update({ is_responsible_person: value }).eq("id", id).select("id"), { expectRows: true });

  revalidatePath("/staff");
}

/**
 * Lost phone: remove a team member's two-step login so they can log in with
 * their password and set it up again. The Director can reset anyone except
 * another Director; a 2IC can reset Staff. Directors are reset by DR.
 * SparkPlay support after checking it's really them.
 */
export async function resetStaffTwoStep(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id") ?? "");
  const [myRole, myServiceId] = await Promise.all([getMyStaffRole(), getMyServiceId()]);
  const { data: target } = await supabase
    .from("staff_memberships")
    .select("user_id, service_id, role")
    .eq("id", id)
    .maybeSingle();
  const allowed =
    !!target && target.service_id === myServiceId &&
    ((myRole === "director" && target.role !== "director") || (myRole === "2ic" && target.role === "staff"));
  if (!allowed) redirect("/staff?error=" + encodeURIComponent("You can't reset two-step login for this person."));

  const admin = createAdminClient();
  const { data } = await admin.auth.admin.mfa.listFactors({ userId: target!.user_id });
  for (const f of data?.factors ?? []) {
    await admin.auth.admin.mfa.deleteFactor({ id: f.id, userId: target!.user_id });
  }
  const { data: profile } = await admin.from("profiles").select("display_name").eq("id", target!.user_id).maybeSingle();
  await logAuditEvent("reset_two_step_login", { type: "staff", id: target!.user_id, label: profile?.display_name ?? "Staff member" });
  revalidatePath("/staff");
  redirect("/staff?reset=1");
}
