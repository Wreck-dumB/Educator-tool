"use server";

import { redirect } from "next/navigation";
import { friendlyDbError } from "@/lib/actionError";
import { revalidatePath } from "next/cache";
import { requireStaffContext, NOTIFICATION_KINDS, notificationDueAt, centreLocalToDate } from "@/lib/supabase/regulatory";
import type { RegulatoryNotificationKind } from "@/lib/types/database.types";

const back = (msg: string, key = "error") => redirect(`/notifications?${key}=${encodeURIComponent(msg)}`);

export async function raiseNotification(formData: FormData) {
  const ctx = await requireStaffContext();
  const kind = formData.get("kind") as RegulatoryNotificationKind;
  const cfg = NOTIFICATION_KINDS[kind];
  if (!cfg) back("Choose what kind of notification this is.");
  const title = (formData.get("title") as string)?.trim();
  if (!title) back("Give the notification a short title.");
  const awareRaw = formData.get("became_aware_at") as string;
  // datetime-local is the centre's local time; interpret as Australia/Sydney.
  const aware = awareRaw ? centreLocalToDate(awareRaw) : new Date();
  if (isNaN(aware.getTime())) back("Check the date and time you became aware.");
  const due = notificationDueAt(kind, aware, ctx.service?.jurisdiction);

  const { error } = await ctx.supabase.from("regulatory_notifications").insert({
    owner_user_id: ctx.ownerUserId,
    kind,
    title,
    details: (formData.get("details") as string)?.trim() || null,
    became_aware_at: aware.toISOString(),
    due_at: due.toISOString(),
    notify_body: cfg.body,
    child_incident_id: (formData.get("child_incident_id") as string) || null,
    complaint_id: (formData.get("complaint_id") as string) || null,
    restricted: !!cfg.restricted,
    created_by_user_id: ctx.user.id,
  });
  if (error) back(friendlyDbError(error));
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
  back("Notification opened. The countdown is running.", "ok");
}

export async function recordLodgement(formData: FormData) {
  const ctx = await requireStaffContext();
  const id = formData.get("id") as string;
  const lodgedRaw = formData.get("lodged_at") as string;
  const { error } = await ctx.supabase
    .from("regulatory_notifications")
    .update({
      lodged_at: lodgedRaw ? centreLocalToDate(lodgedRaw).toISOString() : new Date().toISOString(),
      lodged_by_user_id: ctx.user.id,
      lodgement_reference: (formData.get("lodgement_reference") as string)?.trim() || null,
      lodgement_method: (formData.get("lodgement_method") as string)?.trim() || null,
      outcome_notes: (formData.get("outcome_notes") as string)?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) back(friendlyDbError(error));
  // Keep the incident's own "regulator notified" fields in step.
  const { data: n } = await ctx.supabase.from("regulatory_notifications").select("child_incident_id, lodged_at, lodgement_method").eq("id", id).maybeSingle();
  if (n?.child_incident_id) {
    await ctx.supabase
      .from("child_incident_reports")
      .update({
        regulatory_authority_notified: true,
        regulatory_authority_notified_at: n.lodged_at,
        regulatory_authority_notification_method: n.lodgement_method ?? "NQA IT System",
      })
      .eq("id", n.child_incident_id);
  }
  revalidatePath("/notifications");
  revalidatePath("/dashboard");
  back("Lodgement recorded.", "ok");
}
