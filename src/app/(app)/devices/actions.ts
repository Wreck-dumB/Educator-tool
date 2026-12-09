"use server";

import { redirect } from "next/navigation";
import { friendlyDbError } from "@/lib/actionError";
import { revalidatePath } from "next/cache";
import { requireStaffContext, addMonths } from "@/lib/supabase/regulatory";
import { clearDeviceCookie, hashDeviceToken, newDeviceToken, setDeviceCookie } from "@/lib/devices";
import { todayInCentre } from "@/lib/dates";

const back = (msg: string, key = "error") => redirect(`/devices?${key}=${encodeURIComponent(msg)}`);

export async function registerThisDevice(formData: FormData) {
  const ctx = await requireStaffContext();
  if (!ctx.isManager) back("Only the Director or 2IC can register a centre device.");
  const label = (formData.get("label") as string)?.trim();
  const declaration = formData.get("setup_declaration") === "on";
  if (!label) back("Give the device a name, e.g. 'Joeys room iPad'.");
  if (!declaration) back("Tick the declaration: the device is owned by the service and set up under your devices policy.");

  const token = newDeviceToken();
  const { error } = await ctx.supabase.from("service_devices").insert({
    owner_user_id: ctx.ownerUserId,
    label,
    device_type: ((formData.get("device_type") as string) || "tablet") as "tablet",
    make_model: (formData.get("make_model") as string)?.trim() || null,
    serial_number: (formData.get("serial_number") as string)?.trim() || null,
    token_hash: hashDeviceToken(token),
    setup_declaration: true,
    registered_by_user_id: ctx.user.id,
    registered_by_name: ctx.myName,
  });
  if (error) back(friendlyDbError(error));
  await setDeviceCookie(token);
  revalidatePath("/devices");
  back("This browser is now a registered centre device.", "ok");
}

export async function revokeDevice(formData: FormData) {
  const ctx = await requireStaffContext();
  if (!ctx.isManager) back("Only the Director or 2IC can revoke devices.");
  const id = formData.get("id") as string;
  const reason = (formData.get("reason") as string)?.trim() || "Revoked";
  const { error } = await ctx.supabase
    .from("service_devices")
    .update({ revoked_at: new Date().toISOString(), revoked_by_user_id: ctx.user.id, revoked_reason: reason })
    .eq("id", id)
    .is("revoked_at", null);
  if (error) back(friendlyDbError(error));
  revalidatePath("/devices");
}

export async function forgetThisDevice() {
  await clearDeviceCookie();
  revalidatePath("/devices");
  back("This browser is no longer treated as a centre device.", "ok");
}

export async function addPersonalDeviceAuthorisation(formData: FormData) {
  const ctx = await requireStaffContext();
  if (!ctx.isManager) back("Only the Director or 2IC can authorise a personal device.");
  const startsOn = (formData.get("starts_on") as string) || todayInCentre();
  const purpose = (formData.get("purpose") as string)?.trim();
  if (!purpose) back("Describe why the personal device is needed.");
  const { error } = await ctx.supabase.from("personal_device_authorisations").insert({
    owner_user_id: ctx.ownerUserId,
    staff_user_id: formData.get("staff_user_id") as string,
    reason: formData.get("reason") as "emergency_communication",
    purpose,
    starts_on: startsOn,
    ends_on: (formData.get("ends_on") as string) || null,
    // NSW Devices Order: review at least every 3 months.
    review_due_on: addMonths(startsOn, 3),
    authorised_by_user_id: ctx.user.id,
    authorised_by_name: ctx.myName,
  });
  if (error) back(friendlyDbError(error));
  revalidatePath("/devices");
  back("Authorisation recorded. It never permits photos of children.", "ok");
}

export async function revokePersonalDeviceAuthorisation(formData: FormData) {
  const ctx = await requireStaffContext();
  if (!ctx.isManager) back("Only the Director or 2IC can revoke authorisations.");
  const { error } = await ctx.supabase
    .from("personal_device_authorisations")
    .update({
      revoked_at: new Date().toISOString(),
      revoked_by_user_id: ctx.user.id,
      revoked_reason: (formData.get("reason") as string)?.trim() || "No longer needed",
    })
    .eq("id", formData.get("id") as string);
  if (error) back(friendlyDbError(error));
  revalidatePath("/devices");
}

export async function reviewPersonalDeviceAuthorisation(formData: FormData) {
  const ctx = await requireStaffContext();
  if (!ctx.isManager) back("Only the Director or 2IC can review authorisations.");
  const { error } = await ctx.supabase
    .from("personal_device_authorisations")
    .update({ review_due_on: addMonths(todayInCentre(), 3) })
    .eq("id", formData.get("id") as string)
    .is("revoked_at", null);
  if (error) back(friendlyDbError(error));
  revalidatePath("/devices");
}
