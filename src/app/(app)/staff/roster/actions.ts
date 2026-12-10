"use server";

import { todayInCentre } from "@/lib/dates";
import { noticeDays } from "@/lib/awardRules";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import { getMyStaffRole } from "@/lib/supabase/staff";

import { friendlyDbError } from "@/lib/actionError";
export async function addShift(formData: FormData): Promise<{ error?: string; notice?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const myRole = await getMyStaffRole();
  if (myRole !== "director" && myRole !== "2ic") return { error: "Only Director or 2IC can manage the roster" };

  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) return { error: "No active service" };

  const staffUserId = formData.get("staff_user_id") as string;
  const rosterDate = formData.get("roster_date") as string;
  const shiftStart = formData.get("shift_start") as string;
  const shiftEnd = formData.get("shift_end") as string;
  const notes = (formData.get("notes") as string)?.trim() || null;
  const roomId = ((formData.get("room_id") as string) || "").trim() || null;

  if (!staffUserId || !rosterDate || !shiftStart || !shiftEnd) return { error: "Staff member, date, start and end time are all required" };
  if (shiftStart >= shiftEnd) return { error: "End time must be after start time" };

  // A regulator suspension/prohibition, or a barred/cancelled WWCC, means
  // this person must not work (National Law, 27 Feb 2026).
  const { data: barred } = await supabase.rpc("staff_barred_on", { _owner_user_id: ownerUserId, _user: staffUserId, _date: rosterDate });
  if (barred) return { error: "This person can't be rostered: a regulator notice or WWCC status bars them from working on that date (see Staff page)." };

  // Regs 145–147 / 176B: a verified, current WWCC is needed before they start.
  const { data: wwcc } = await supabase
    .from("staff_compliance")
    .select("verified_at, expiry_date, wwcc_status")
    .eq("owner_user_id", ownerUserId)
    .eq("staff_user_id", staffUserId)
    .eq("compliance_type", "wwcc");
  const validWwcc = (wwcc ?? []).some(
    (w) => w.verified_at && (!w.expiry_date || w.expiry_date >= rosterDate) && (!w.wwcc_status || w.wwcc_status === "current"),
  );
  if (!validWwcc) {
    return { error: "No verified, current WWCC on file for this person. Record and verify it on the Compliance Tracker before rostering them." };
  }

  const { error } = await supabase.from("staff_roster").insert({
    owner_user_id: ownerUserId,
    staff_user_id: staffUserId,
    roster_date: rosterDate,
    shift_start: shiftStart,
    shift_end: shiftEnd,
    room_id: roomId,
    notes,
  });

  if (error) return { error: friendlyDbError(error) };
  revalidatePath("/staff/roster");
  // Award cl 21.7: 7 days' notice of roster changes, unless the employee agrees (recorded) or it's an emergency.
  const days = noticeDays(rosterDate, todayInCentre());
  if (days >= 0 && days < 7) {
    return { notice: `Shift added with ${days === 0 ? "no" : days === 1 ? "1 day's" : `${days} days'`} notice. Under the award, changes need 7 days' notice unless the employee agrees (record it in the shift notes) or it's an emergency; otherwise overtime applies until 7 days have passed (cl 21.7).` };
  }
  return {};
}

export async function deleteShift(id: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) return { error: "No active service" };

  const myRole = await getMyStaffRole();
  if (myRole !== "director" && myRole !== "2ic") return { error: "Insufficient permission" };

  const { error } = await supabase.from("staff_roster").delete().eq("id", id).eq("owner_user_id", ownerUserId);
  if (error) return { error: friendlyDbError(error) };
  revalidatePath("/staff/roster");
  return {};
}
