"use server";

import { redirect } from "next/navigation";
import { friendlyDbError } from "@/lib/actionError";
import { revalidatePath } from "next/cache";
import { requireStaffContext } from "@/lib/supabase/regulatory";

const back = (msg: string, key = "error") => redirect(`/transport?${key}=${encodeURIComponent(msg)}`);

export async function addTrip(formData: FormData) {
  const ctx = await requireStaffContext();
  const driver = (formData.get("driver_name") as string)?.trim();
  const children = Number(formData.get("children_count"));
  if (!driver || !children) back("Driver and number of children are required.");
  const { error } = await ctx.supabase.from("transport_trips").insert({
    owner_user_id: ctx.ownerUserId,
    trip_date: formData.get("trip_date") as string,
    purpose: (formData.get("purpose") as string)?.trim(),
    vehicle: (formData.get("vehicle") as string)?.trim(),
    driver_name: driver,
    risk_assessment_id: (formData.get("risk_assessment_id") as string) || null,
    children_count: children,
    notes: (formData.get("notes") as string)?.trim() || null,
    recorded_by_user_id: ctx.user.id,
  });
  if (error) back(friendlyDbError(error));
  revalidatePath("/transport");
}

// Reg 102B–102D: headcount on getting in and getting out, by an educator who
// is not the driver, and the vehicle checked empty at the end.
export async function recordHeadcount(formData: FormData) {
  const ctx = await requireStaffContext();
  const id = formData.get("id") as string;
  const stage = formData.get("stage") as "departure" | "arrival";
  const count = Number(formData.get("headcount"));
  const checker = (formData.get("checked_by") as string)?.trim() || ctx.myName;
  const { data: trip } = await ctx.supabase.from("transport_trips").select("driver_name, children_count").eq("id", id).single();
  if (!trip) back("Trip not found.");
  if (checker.toLowerCase() === trip!.driver_name.toLowerCase()) back("The headcount must be done by someone other than the driver.");
  const now = new Date().toISOString();
  const patch =
    stage === "departure"
      ? { departed_at: now, departure_headcount: count, departure_checked_by_name: checker }
      : {
          arrived_at: now,
          arrival_headcount: count,
          arrival_checked_by_name: checker,
          vehicle_checked_empty: formData.get("vehicle_checked_empty") === "on",
          vehicle_checked_by_name: formData.get("vehicle_checked_empty") === "on" ? checker : null,
        };
  const { error } = await ctx.supabase.from("transport_trips").update(patch).eq("id", id);
  if (error) back(friendlyDbError(error));
  revalidatePath("/transport");
  if (count !== trip!.children_count) back(`Headcount ${count} doesn't match the ${trip!.children_count} children on this trip. Find every child now.`);
  if (stage === "arrival" && formData.get("vehicle_checked_empty") !== "on") back("Check inside the whole vehicle, including under seats, and confirm it is empty.");
}
