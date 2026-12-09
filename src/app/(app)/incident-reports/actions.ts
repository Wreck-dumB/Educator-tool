"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import { getMyStaffRole } from "@/lib/supabase/staff";
import type { IncidentRecordType } from "@/lib/types/database.types";
import { ensureSaved, friendlyDbError } from "@/lib/actionError";

function field(formData: FormData, name: string): string | null {
  return (formData.get(name) as string)?.trim() || null;
}

export async function createChildIncidentReport(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const childId = formData.get("child_id") as string;
  const occurredAt = formData.get("occurred_at") as string;
  const description = field(formData, "description");
  const completedByName = field(formData, "completed_by_name");

  if (!childId || !occurredAt || !description || !completedByName) {
    redirect("/incident-reports?error=Child, date/time, description, and completed-by name are required");
  }

  const parentNotifiedAt = formData.get("parent_notified_at") as string;

  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) {
    redirect("/incident-reports?error=No active service membership");
  }

  // Verify child belongs to this service before inserting
  const { data: childCheck } = await supabase
    .from("children")
    .select("id")
    .eq("id", childId)
    .eq("owner_user_id", ownerUserId)
    .maybeSingle();
  if (!childCheck) {
    redirect("/incident-reports?error=Child not found in this service");
  }

  const possibleHarm = formData.get("possible_harm_indicator") === "1";
  const reportMade = formData.get("mandatory_report_made") === "1";
  const reportAt = formData.get("mandatory_report_at") as string;
  const reg176 = formData.get("regulatory_authority_notified") === "1";
  const reg176At = formData.get("regulatory_authority_notified_at") as string;

  const submitterTypedName = field(formData, "submitter_typed_name");
  const submitterConfirmed = formData.get("submitter_sign_confirmed") === "1";

  const { error } = await supabase.from("child_incident_reports").insert({
    owner_user_id: ownerUserId,
    created_by_user_id: user.id,
    child_id: childId,
    record_type: formData.get("record_type") as IncidentRecordType,
    occurred_at: new Date(occurredAt).toISOString(),
    location: field(formData, "location"),
    description,
    action_taken: field(formData, "action_taken"),
    parent_notified_at: parentNotifiedAt ? new Date(parentNotifiedAt).toISOString() : null,
    parent_notification_method: field(formData, "parent_notification_method"),
    nominated_supervisor_notified: formData.get("nominated_supervisor_notified") === "on",
    monitoring_plan: field(formData, "monitoring_plan"),
    witness_name: field(formData, "witness_name"),
    completed_by_name: completedByName,
    completed_by_role: field(formData, "completed_by_role"),
    possible_harm_indicator: possibleHarm,
    mandatory_report_made: reportMade ? true : null,
    mandatory_report_at: reportMade && reportAt ? new Date(reportAt).toISOString() : null,
    mandatory_report_by: reportMade ? user.id : null,
    regulatory_authority_notified: reg176,
    regulatory_authority_notified_at: reg176 && reg176At ? new Date(reg176At).toISOString() : null,
    regulatory_authority_notification_method: field(formData, "regulatory_authority_notification_method"),
    submitter_confirmed_at: submitterConfirmed ? new Date().toISOString() : null,
    submitter_typed_name: submitterConfirmed ? submitterTypedName : null,
  });

  if (error) {
    redirect(`/incident-reports?error=${encodeURIComponent(friendlyDbError(error))}`);
  }

  revalidatePath("/incident-reports");
  redirect("/incident-reports");
}

export async function deleteChildIncidentReport(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const myRole = await getMyStaffRole();
  if (myRole !== "director") {
    redirect("/incident-reports?error=Only the Director can delete incident records");
  }

  const id = formData.get("id") as string;
  const { error } = await supabase.from("child_incident_reports").delete().eq("id", id);
  if (error) redirect(`/incident-reports?error=${encodeURIComponent(friendlyDbError(error))}`);
  revalidatePath("/incident-reports");
}

export async function createStaffIncidentReport(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const staffName = field(formData, "staff_name");
  const occurredAt = formData.get("occurred_at") as string;
  const description = field(formData, "description");
  const completedByName = field(formData, "completed_by_name");

  if (!staffName || !occurredAt || !description || !completedByName) {
    redirect("/incident-reports?error=Staff name, date/time, description, and completed-by name are required");
  }

  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) {
    redirect("/incident-reports?error=No active service membership");
  }

  const submitterTypedName = field(formData, "submitter_typed_name");
  const submitterConfirmed = formData.get("submitter_sign_confirmed") === "1";

  const { error } = await supabase.from("staff_incident_reports").insert({
    owner_user_id: ownerUserId,
    created_by_user_id: user.id,
    staff_name: staffName,
    staff_role: field(formData, "staff_role"),
    occurred_at: new Date(occurredAt).toISOString(),
    location: field(formData, "location"),
    description,
    injury_description: field(formData, "injury_description"),
    first_aid_provided: formData.get("first_aid_provided") === "on",
    medical_treatment_sought: formData.get("medical_treatment_sought") === "on",
    is_potentially_notifiable: formData.get("is_potentially_notifiable") === "on",
    witness_name: field(formData, "witness_name"),
    immediate_actions: field(formData, "immediate_actions"),
    corrective_actions: field(formData, "corrective_actions"),
    completed_by_name: completedByName,
    completed_by_role: field(formData, "completed_by_role"),
    submitter_confirmed_at: submitterConfirmed ? new Date().toISOString() : null,
    submitter_typed_name: submitterConfirmed ? submitterTypedName : null,
  });

  if (error) {
    redirect(`/incident-reports?error=${encodeURIComponent(friendlyDbError(error))}`);
  }

  revalidatePath("/incident-reports");
  redirect("/incident-reports");
}

export async function notifyParentOfIncident(formData: FormData): Promise<{ error?: string; count?: number }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) return { error: "No active service" };

  const incidentId = formData.get("incident_id") as string;
  const method = (formData.get("method") as string)?.trim() || "in-app";

  const { data: report } = await supabase
    .from("child_incident_reports")
    .select("id, child_id, description, occurred_at")
    .eq("id", incidentId)
    .eq("owner_user_id", ownerUserId)
    .single();
  if (!report) return { error: "Incident not found" };

  // Find linked parents for this child
  const { data: links } = await supabase
    .from("parent_child_links")
    .select("parent_user_id")
    .eq("child_id", report.child_id);

  if (!links || links.length === 0) return { error: "No linked parents found for this child" };

  const occurredDate = new Date(report.occurred_at).toLocaleDateString("en-AU");
  const notifications = links.map((l) => ({
    recipient_user_id: l.parent_user_id,
    type: "incident_update" as never,
    title: "Incident report filed",
    body: `An incident was recorded on ${occurredDate}. Please contact the service for details.`,
    href: null,
  }));

  const { error: insertError } = await supabase.from("parent_notifications").insert(notifications);
  if (insertError) return { error: friendlyDbError(insertError) };

  // Mark the incident as parent-notified
  await ensureSaved(await supabase
    .from("child_incident_reports")
    .update({
      parent_notified_at: new Date().toISOString(),
      parent_notification_method: method,
    })
    .eq("id", incidentId).select("id"), { expectRows: true });

  revalidatePath("/incident-reports");
  return { count: links.length };
}

export async function directorCountersignIncident(formData: FormData): Promise<void> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const myRole = await getMyStaffRole();
  if (myRole !== "director" && myRole !== "2ic") redirect("/incident-reports");

  const id = formData.get("id") as string;
  const typedName = (formData.get("director_typed_name") as string)?.trim();
  const notes = (formData.get("director_notes") as string)?.trim() || null;
  const table = (formData.get("table") as string) === "staff" ? "staff_incident_reports" : "child_incident_reports";

  if (!id || !typedName) redirect("/incident-reports");

  await supabase
    .from(table as "child_incident_reports")
    .update({
      director_signed_by: user.id,
      director_signed_at: new Date().toISOString(),
      director_typed_name: typedName,
      director_notes: notes,
    })
    .eq("id", id);

  revalidatePath("/incident-reports");
  redirect("/incident-reports");
}

export async function recordParentAcknowledgement(formData: FormData): Promise<void> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const id = formData.get("id") as string;
  const parentName = (formData.get("parent_acknowledged_by_name") as string)?.trim();
  const method = formData.get("parent_acknowledgement_method") as string;

  if (!id || !parentName || !method) redirect("/incident-reports");

  await ensureSaved(await supabase
    .from("child_incident_reports")
    .update({
      parent_acknowledged_at: new Date().toISOString(),
      parent_acknowledged_by_name: parentName,
      parent_acknowledgement_method: method,
    })
    .eq("id", id).select("id"), { expectRows: true });

  revalidatePath("/incident-reports");
  redirect("/incident-reports");
}

export async function deleteStaffIncidentReport(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const myRole = await getMyStaffRole();
  if (myRole !== "director") {
    redirect("/incident-reports?error=Only the Director can delete incident records");
  }

  const id = formData.get("id") as string;
  const { error } = await supabase.from("staff_incident_reports").delete().eq("id", id);
  if (error) redirect(`/incident-reports?error=${encodeURIComponent(friendlyDbError(error))}`);
  revalidatePath("/incident-reports");
}
