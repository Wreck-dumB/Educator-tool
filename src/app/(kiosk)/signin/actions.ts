"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import type { HandoverInfo } from "./HandoverDialog";

import { friendlyDbError } from "@/lib/actionError";
// Signatures are small PNG data URLs from the kiosk pad.
function cleanSignature(sig: string | null | undefined): string | null {
  if (!sig || !sig.startsWith("data:image/png;base64,") || sig.length > 200_000) return null;
  return sig;
}

/** Refuse a collection by anyone flagged "not authorised to collect". */
async function blockedCollector(supabase: Awaited<ReturnType<typeof createClient>>, childId: string, name: string) {
  const { data } = await supabase
    .from("child_contacts")
    .select("full_name")
    .eq("child_id", childId)
    .eq("is_not_authorised_to_collect", true);
  // Compare loosely: "john  smith", "John Smith." and "JOHN SMITH" are the same person.
  const norm = (v: string) => v.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return (data ?? []).some((c) => norm(c.full_name) === norm(name));
}

/**
 * When the tap actually happened. The kiosk queues taps while offline and
 * sends them later, so it passes the original time; it is used only if it is
 * earlier today (Sydney) and not in the future, otherwise "now".
 */
function tapTime(at?: number): string {
  const now = Date.now();
  if (typeof at !== "number" || !Number.isFinite(at) || at > now + 60_000 || now - at > 12 * 3600_000) return new Date(now).toISOString();
  const day = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" });
  return day(at) === day(now) ? new Date(Math.min(at, now)).toISOString() : new Date(now).toISOString();
}

function todayDate(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" });
}

/**
 * A queued tap from an earlier day (kiosk offline overnight). Saving it would
 * put the child on TODAY's roll at the current time, which is wrong for the
 * legal attendance record and for ratios, so it is refused and shown on the
 * kiosk for staff to enter on Roll Call with the right date.
 */
function earlierDayTap(at?: number): string | null {
  if (typeof at !== "number" || !Number.isFinite(at)) return null;
  const day = new Date(at).toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" });
  if (day >= todayDate()) return null;
  const when = new Date(at).toLocaleString("en-AU", { timeZone: "Australia/Sydney", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  return `This was tapped offline on ${when} and not sent until today. It wasn't saved: enter it on Roll Call for that day.`;
}

// ── Children ──────────────────────────────────────────────────────────────────

export async function signInChild(childId: string, info?: HandoverInfo, at?: number): Promise<{ error?: string }> {
  const supabase = await createClient();
  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) return { error: "No active service" };
  const stale = earlierDayTap(at);
  if (stale) return { error: stale };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .maybeSingle();
  const staffName = profile?.display_name ?? user.email ?? "Staff";
  const signedInBy = info?.by && info.by !== "Educator on behalf of family" ? info.by : `${staffName} (educator)`;
  const inExtra = { signed_in_signature: cleanSignature(info?.signature), signed_in_relationship: info?.relationship ?? null };

  const date = todayDate();

  const { data: existing } = await supabase
    .from("attendance_records")
    .select("id, status")
    .eq("owner_user_id", ownerUserId)
    .eq("child_id", childId)
    .eq("date", date)
    .maybeSingle();

  if (!existing) {
    const { error } = await supabase.from("attendance_records").insert({
      owner_user_id: ownerUserId,
      child_id: childId,
      date,
      status: "signed_in",
      signed_in_at: tapTime(at),
      signed_in_by: signedInBy,
      ...inExtra,
    });
    if (error) return { error: "Couldn't sign this child in. Please try again." };
  } else if (existing.status === "signed_out" || existing.status === "absent") {
    // "absent" too: a child the family reported away can still turn up, and
    // must then be on the roll (ratios, evacuation headcount).
    const { error } = await supabase
      .from("attendance_records")
      .update({
        status: "signed_in",
        signed_in_at: tapTime(at),
        signed_in_by: signedInBy,
        ...inExtra,
        signed_out_at: null,
        signed_out_by: null,
        signed_out_signature: null,
        signed_out_relationship: null,
      })
      .eq("id", existing.id);
    if (error) return { error: "Couldn't sign this child in. Please try again." };
  }

  revalidatePath("/signin");
  revalidatePath("/onsite");
  revalidatePath("/attendance");
  return {};
}

export async function signOutChild(childId: string, info?: HandoverInfo, at?: number): Promise<{ error?: string }> {
  const supabase = await createClient();
  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) return { error: "No active service" };
  const stale = earlierDayTap(at);
  if (stale) return { error: stale };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .maybeSingle();
  const staffName = profile?.display_name ?? user.email ?? "Staff";
  const signedOutBy = info?.by && info.by !== "Educator on behalf of family" ? info.by : `${staffName} (educator)`;
  if (info?.by && (await blockedCollector(supabase, childId, info.by))) {
    return { error: `${info.by} is NOT authorised to collect this child. Do not release the child.` };
  }

  const date = todayDate();

  const { data: existing } = await supabase
    .from("attendance_records")
    .select("id, status")
    .eq("owner_user_id", ownerUserId)
    .eq("child_id", childId)
    .eq("date", date)
    .maybeSingle();

  if (existing?.status === "signed_in") {
    const { error } = await supabase
      .from("attendance_records")
      .update({
        status: "signed_out",
        signed_out_at: tapTime(at),
        signed_out_by: signedOutBy,
        signed_out_signature: cleanSignature(info?.signature),
        signed_out_relationship: info?.relationship ?? null,
      })
      .eq("id", existing.id);
    if (error) return { error: "Couldn't sign this child out. Please try again." };
  } else if (existing?.status !== "signed_out") {
    return { error: "This child isn't signed in today, so there's nothing to sign out." };
  }

  revalidatePath("/signin");
  revalidatePath("/onsite");
  revalidatePath("/attendance");
  return {};
}

// ── Staff ─────────────────────────────────────────────────────────────────────

export async function signInStaff(): Promise<{ error?: string }> {
  const supabase = await createClient();
  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) return { error: "No active service" };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const date = todayDate();

  const { data: barred } = await supabase.rpc("staff_barred_on", { _owner_user_id: ownerUserId, _user: user.id, _date: date });
  if (barred) return { error: "You can't sign in for a shift: a regulator notice or WWCC status bars you from working. Speak to the Director." };

  const { error } = await supabase.from("staff_attendance").upsert(
    {
      owner_user_id: ownerUserId,
      user_id: user.id,
      date,
      signed_in_at: new Date().toISOString(),
      signed_out_at: null,
    },
    { onConflict: "owner_user_id,user_id,date" }
  );

  if (error) {
    if (/cannot change a sign-in time/i.test(error.message)) return { error: "You're already signed in for today." };
    return { error: friendlyDbError(error) };
  }

  revalidatePath("/signin");
  revalidatePath("/onsite");
  return {};
}

export async function signOutStaff(staffUserId: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) return { error: "No active service" };

  const date = todayDate();

  const { error } = await supabase
    .from("staff_attendance")
    .update({ signed_out_at: new Date().toISOString() })
    .eq("owner_user_id", ownerUserId)
    .eq("user_id", staffUserId)
    .eq("date", date)
    .is("signed_out_at", null);

  if (error) return { error: friendlyDbError(error) };

  revalidatePath("/signin");
  revalidatePath("/onsite");
  return {};
}

// ── Visitors ──────────────────────────────────────────────────────────────────

export async function addVisitor(
  name: string,
  company: string,
  reason: string,
  at?: number,
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) return { error: "No active service" };
  const stale = earlierDayTap(at);
  if (stale) return { error: stale.replace("on Roll Call", "in the visitor log") };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  if (!name.trim()) return { error: "Name is required" };
  if (!reason.trim()) return { error: "Reason for visit is required" };

  const date = todayDate();

  const { error } = await supabase.from("visitors").insert({
    owner_user_id: ownerUserId,
    name: name.trim(),
    company: company.trim() || null,
    reason: reason.trim(),
    signed_in_by: user.id,
    date,
    // When they actually arrived, if this was queued while the kiosk was offline.
    signed_in_at: tapTime(at),
  });

  if (error) return { error: friendlyDbError(error) };

  revalidatePath("/signin");
  revalidatePath("/onsite");
  return {};
}

export async function signOutVisitor(visitorId: string, at?: number): Promise<{ error?: string }> {
  const supabase = await createClient();
  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) return { error: "No active service" };
  const stale = earlierDayTap(at);
  if (stale) return { error: stale.replace("on Roll Call", "in the visitor log") };

  const { error } = await supabase
    .from("visitors")
    .update({ signed_out_at: tapTime(at) })
    .eq("id", visitorId)
    .eq("owner_user_id", ownerUserId)
    .is("signed_out_at", null);

  if (error) return { error: friendlyDbError(error) };

  revalidatePath("/signin");
  revalidatePath("/onsite");
  return {};
}
