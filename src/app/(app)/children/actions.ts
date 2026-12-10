"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import { encryptField } from "@/lib/encryption";
import { safePath } from "@/lib/safePath";
import { ensureSaved, friendlyDbError } from "@/lib/actionError";

export async function createChild(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const firstName = (formData.get("first_name") as string)?.trim();
  const dateOfBirth = (formData.get("date_of_birth") as string) || null;
  const currentInterests = (formData.get("current_interests") as string)?.trim() || null;
  const additionalNeeds = (formData.get("additional_needs") as string)?.trim() || null;

  if (!firstName) {
    redirect("/children?error=Please enter a first name");
  }

  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) {
    redirect("/children?error=No active service membership");
  }

  const { error } = await supabase.from("children").insert({
    owner_user_id: ownerUserId,
    first_name: firstName,
    date_of_birth: dateOfBirth,
    current_interests: currentInterests,
    additional_needs: encryptField(additionalNeeds),
  });

  if (error) {
    redirect(`/children?error=${encodeURIComponent(friendlyDbError(error))}`);
  }

  revalidatePath("/children");
  redirect("/children");
}

export async function updateChild(formData: FormData) {
  const supabase = await createClient();

  const id = formData.get("id") as string;
  const firstName = (formData.get("first_name") as string)?.trim();
  const dateOfBirth = (formData.get("date_of_birth") as string) || null;
  const currentInterests = (formData.get("current_interests") as string)?.trim() || null;
  const additionalNeeds = (formData.get("additional_needs") as string)?.trim() || null;

  if (!firstName) {
    redirect(`/children/${id}?error=Please enter a first name`);
  }

  const { error } = await supabase
    .from("children")
    .update({
      first_name: firstName,
      date_of_birth: dateOfBirth,
      current_interests: currentInterests,
      additional_needs: encryptField(additionalNeeds),
    })
    .eq("id", id);

  if (error) {
    redirect(`/children/${id}?error=${encodeURIComponent(friendlyDbError(error))}`);
  }

  revalidatePath("/children");
  revalidatePath(`/children/${id}`);
  redirect(`/children/${id}`);
}

export async function deleteChild(formData: FormData) {
  const supabase = await createClient();
  const id = formData.get("id") as string;

  const { error } = await supabase.from("children").delete().eq("id", id);
  if (error) redirect(`/children/${id}?error=${encodeURIComponent(friendlyDbError(error))}`);

  revalidatePath("/children");
  redirect("/children");
}

export async function createChildInvite(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const childId = formData.get("child_id") as string;
  const invitedEmail = (formData.get("invited_email") as string)?.trim();

  if (!invitedEmail) {
    redirect(`/children/${childId}?error=Please enter the family's email`);
  }

  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) {
    redirect(`/children/${childId}?error=No active service membership`);
  }

  // RLS re-checks ownership of childId server-side -- a forged child_id for
  // someone else's child simply fails to insert (zero rows affected), not
  // a leak. educator_user_id is always the Director's id (the service's
  // identity for the parent-trust model), never the acting staff member's.
  const { error } = await supabase.from("child_invites").insert({
    child_id: childId,
    educator_user_id: ownerUserId,
    invited_email: invitedEmail,
  });

  if (error) {
    redirect(`/children/${childId}?error=${encodeURIComponent(friendlyDbError(error))}`);
  }

  revalidatePath(`/children/${childId}`);
  redirect(`/children/${childId}`);
}

export async function revokeChildInvite(formData: FormData) {
  const supabase = await createClient();
  const inviteId = formData.get("invite_id") as string;
  const childId = formData.get("child_id") as string;

  await ensureSaved(await supabase.from("child_invites").update({ status: "revoked" }).eq("id", inviteId).select("id"), { expectRows: true });

  revalidatePath(`/children/${childId}`);
  redirect(`/children/${childId}`);
}

// Remove an already-linked family's access (a family that accepted their invite).
// This only revokes the family's login/view access — every record about the child
// (observations, incidents, medical history) is left exactly as it was.
export async function removeFamilyAccess(formData: FormData) {
  const supabase = await createClient();
  const childId = formData.get("child_id") as string;
  const inviteId = formData.get("invite_id") as string;

  // Delete the access grant. RLS ("Educator can delete links for own children")
  // ensures only the child's owning service can do this; a forged id affects zero rows.
  await ensureSaved(await supabase
    .from("parent_child_links")
    .delete()
    .eq("child_id", childId)
    .eq("created_via_invite_id", inviteId));

  // Mark the originating invite revoked so the old accept-link can't be reused to rejoin.
  await ensureSaved(await supabase.from("child_invites").update({ status: "revoked" }).eq("id", inviteId).select("id"), { expectRows: true });

  revalidatePath(`/children/${childId}`);
  redirect(`/children/${childId}`);
}

export async function updateChildEnrolment(formData: FormData) {
  const supabase = await createClient();
  const id = formData.get("id") as string;

  const field = (name: string) => (formData.get(name) as string)?.trim() || null;

  const { error } = await supabase
    .from("children")
    .update({
      address: field("address"),
      medical_practice_name: field("medical_practice_name"),
      medical_practice_phone: field("medical_practice_phone"),
      medicare_number: field("medicare_number"),
      medical_conditions: field("medical_conditions"),
      is_anaphylaxis_risk: formData.get("is_anaphylaxis_risk") === "on",
      medical_management_plan: field("medical_management_plan"),
      dietary_restrictions: field("dietary_restrictions"),
      home_language: field("home_language"),
      cultural_background: field("cultural_background"),
      atsi_status: (field("atsi_status") as "not_stated" | null) ?? null,
      court_orders_held: formData.get("court_orders_held") === "on",
      court_order_details: encryptField(field("court_order_details")),
      cwa_confirmed_at: field("cwa_confirmed_on") ? new Date(field("cwa_confirmed_on")! + "T00:00:00").toISOString() : null,
      cwa_confirmed_by_name: field("cwa_confirmed_by_name"),
      cwa_reference: field("cwa_reference"),
    })
    .eq("id", id);

  if (error) {
    redirect(`/children/${id}?error=${encodeURIComponent(friendlyDbError(error))}`);
  }

  revalidatePath(`/children/${id}`);
  redirect(`/children/${id}`);
}

export async function updateEnrolmentEndDate(formData: FormData) {
  const supabase = await createClient();
  const id = formData.get("id") as string;
  const raw = (formData.get("enrolment_ended_at") as string)?.trim();
  const enrolmentEndedAt = raw ? new Date(raw).toISOString() : null;

  const { error } = await supabase
    .from("children")
    .update({ enrolment_ended_at: enrolmentEndedAt })
    .eq("id", id);

  if (error) {
    redirect(`/children/${id}?error=${encodeURIComponent(friendlyDbError(error))}`);
  }

  revalidatePath(`/children/${id}`);
  redirect(`/children/${id}`);
}

export async function createChildContact(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const childId = formData.get("child_id") as string;
  const fullName = (formData.get("full_name") as string)?.trim();

  if (!fullName) {
    redirect(`/children/${childId}?error=Please enter the contact's name`);
  }

  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) {
    redirect(`/children/${childId}?error=No active service membership`);
  }

  const { error } = await supabase.from("child_contacts").insert({
    child_id: childId,
    owner_user_id: ownerUserId,
    full_name: fullName,
    relationship: (formData.get("relationship") as string)?.trim() || null,
    phone: (formData.get("phone") as string)?.trim() || null,
    email: (formData.get("email") as string)?.trim() || null,
    address: (formData.get("address") as string)?.trim() || null,
    is_parent_guardian: formData.get("is_parent_guardian") === "on",
    is_emergency_contact: formData.get("is_emergency_contact") === "on",
    is_authorised_nominee: formData.get("is_authorised_nominee") === "on",
    can_consent_medical_treatment: formData.get("can_consent_medical_treatment") === "on",
    can_authorise_medication: formData.get("can_authorise_medication") === "on",
    can_authorise_excursions: formData.get("can_authorise_excursions") === "on",
    can_authorise_transport: formData.get("can_authorise_transport") === "on",
  });

  if (error) {
    redirect(`/children/${childId}?error=${encodeURIComponent(friendlyDbError(error))}`);
  }

  revalidatePath(`/children/${childId}`);
  redirect(`/children/${childId}`);
}

export async function setAttendanceDays(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const childId = formData.get("child_id") as string;
  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId || !childId) redirect(`/children/${childId}`);

  // day_0 through day_4 — value is session_type or empty string (= not enrolled that day)
  const days: { day_of_week: number; session_type: string }[] = [];
  for (let d = 0; d <= 4; d++) {
    const val = (formData.get(`day_${d}`) as string) || "";
    if (val) days.push({ day_of_week: d, session_type: val });
  }

  // Replace all existing days for this child
  await ensureSaved(await supabase.from("child_attendance_days").delete().eq("child_id", childId));
  if (days.length > 0) {
    await ensureSaved(await supabase.from("child_attendance_days").insert(
      days.map((d) => ({
        child_id: childId,
        owner_user_id: ownerUserId,
        day_of_week: d.day_of_week,
        session_type: d.session_type as "full_day" | "morning" | "afternoon",
      })),
    ));
  }

  revalidatePath(`/children/${childId}`);
  revalidatePath("/day-plan");
  redirect(`/children/${childId}?saved=1`);
}

export async function updateChildInterests(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const childId = formData.get("child_id") as string;
  const interests = (formData.get("interests") as string)?.trim() || null;
  const returnTo = safePath(formData.get("return_to"), "/observations");

  await ensureSaved(await supabase.from("children").update({ current_interests: interests }).eq("id", childId).select("id"), { expectRows: true });

  revalidatePath(`/children/${childId}`);
  redirect(returnTo);
}

export async function updateImmunisationStatus(formData: FormData): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const childId = formData.get("child_id") as string;
  const status = formData.get("immunisation_status") as string;
  const checkedDate = (formData.get("immunisation_checked_date") as string) || null;
  const notes = (formData.get("immunisation_notes") as string)?.trim() || null;

  const validStatuses = ["up_to_date", "medical_exemption", "approved_catch_up", "not_sighted", "overdue"];
  if (!validStatuses.includes(status)) return { error: "Invalid status" };

  const { error } = await supabase
    .from("children")
    .update({ immunisation_status: status as never, immunisation_checked_date: checkedDate, immunisation_notes: notes })
    .eq("id", childId);
  if (error) return { error: friendlyDbError(error) };

  revalidatePath(`/children/${childId}`);
  return {};
}

// Reg 160 requires the service to record any court order/parenting order it's
// aware of restricting who may collect the child. Deliberately staff-only —
// a court order must be sighted by staff, never self-declared by a parent
// about another contact.
export async function setContactRestriction(formData: FormData) {
  const supabase = await createClient();
  const contactId = formData.get("contact_id") as string;
  const childId = formData.get("child_id") as string;

  const { error } = await supabase
    .from("child_contacts")
    .update({
      is_not_authorised_to_collect: formData.get("is_not_authorised_to_collect") === "on",
      restriction_notes: (formData.get("restriction_notes") as string)?.trim() || null,
    })
    .eq("id", contactId);

  if (error) {
    redirect(`/children/${childId}?error=${encodeURIComponent(friendlyDbError(error))}`);
  }

  revalidatePath(`/children/${childId}`);
  redirect(`/children/${childId}`);
}

// NSW Health's enrolment guidance exempts five categories of child from
// having to show immunisation proof BEFORE enrolling, given 12 weeks to
// provide it instead: out-of-home care, a guardianship order, Aboriginal/
// Torres Strait Islander, emergency care, or a declared state of emergency.
// Staff-only: applying an exemption is a legal judgement call, not
// something inferred from a parent's own submission.
export async function setEnrolmentProofExemption(formData: FormData): Promise<{ error?: string }> {
  const supabase = await createClient();
  const childId = formData.get("child_id") as string;
  const category = (formData.get("enrolment_proof_exemption_category") as string) || null;
  const deadline = (formData.get("enrolment_proof_exemption_deadline") as string) || null;

  const validCategories = ["out_of_home_care", "guardianship_order", "atsi", "emergency_care", "state_of_emergency"];
  if (category && !validCategories.includes(category)) return { error: "Invalid exemption category" };

  const { error } = await supabase
    .from("children")
    .update({
      enrolment_proof_exemption_category: category as never,
      enrolment_proof_exemption_deadline: category ? deadline : null,
    })
    .eq("id", childId);
  if (error) return { error: friendlyDbError(error) };

  revalidatePath(`/children/${childId}`);
  return {};
}

export async function deleteChildContact(formData: FormData) {
  const supabase = await createClient();
  const contactId = formData.get("contact_id") as string;
  const childId = formData.get("child_id") as string;

  await ensureSaved(await supabase.from("child_contacts").delete().eq("id", contactId).select("id"), { expectRows: true });

  revalidatePath(`/children/${childId}`);
  redirect(`/children/${childId}`);
}

// Immediately end a departed family's portal access (the daily job does it
// 14 days after the enrolment ends).
export async function revokeDepartedFamilyAccessNow(formData: FormData) {
  const supabase = await createClient();
  const id = formData.get("id") as string;
  const { error } = await supabase.from("parent_child_links").delete().eq("child_id", id);
  if (error) redirect(`/children/${id}?error=${encodeURIComponent(friendlyDbError(error))}`);
  await ensureSaved(await supabase.from("children").update({ family_access_revoked_at: new Date().toISOString() }).eq("id", id).select("id"), { expectRows: true });
  revalidatePath(`/children/${id}`);
  redirect(`/children/${id}`);
}

/** Director/2IC decide a parent's request to give another carer access. */
export async function decideCarerAccessRequest(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id"));
  const childId = String(formData.get("child_id"));
  const approve = formData.get("decision") === "approve";
  const back = `/children/${childId}`;
  const { data: req } = await supabase
    .from("carer_access_requests")
    .update({ status: approve ? "approved" : "declined" })
    .eq("id", id)
    .eq("status", "pending")
    .select("carer_email, owner_user_id")
    .maybeSingle();
  if (!req) {
    redirect(`${back}?failed=${encodeURIComponent("That request was already decided, or only the Director or 2IC can decide it.")}`);
  }
  if (approve) {
    await ensureSaved(
      await supabase.from("child_invites").insert({ child_id: childId, educator_user_id: req.owner_user_id, invited_email: req.carer_email }),
      { fallback: back },
    );
  }
  revalidatePath(back);
  redirect(back);
}
