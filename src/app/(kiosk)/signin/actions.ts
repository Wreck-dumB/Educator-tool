"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import type { HandoverInfo } from "./HandoverDialog";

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
  return (data ?? []).some((c) => c.full_name.trim().toLowerCase() === name.trim().toLowerCase());
}

function todayDate(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" });
}

// ── Children ──────────────────────────────────────────────────────────────────

export async function signInChild(childId: string, info?: HandoverInfo): Promise<{ error?: string }> {
  const supabase = await createClient();
  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) return { error: "No active service" };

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
      signed_in_at: new Date().toISOString(),
      signed_in_by: signedInBy,
      ...inExtra,
    });
    if (error) return { error: "Couldn't sign this child in. Please try again." };
  } else if (existing.status === "signed_out") {
    const { error } = await supabase
      .from("attendance_records")
      .update({
        status: "signed_in",
        signed_in_at: new Date().toISOString(),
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

export async function signOutChild(childId: string, info?: HandoverInfo): Promise<{ error?: string }> {
  const supabase = await createClient();
  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) return { error: "No active service" };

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
        signed_out_at: new Date().toISOString(),
        signed_out_by: signedOutBy,
        signed_out_signature: cleanSignature(info?.signature),
        signed_out_relationship: info?.relationship ?? null,
      })
      .eq("id", existing.id);
    if (error) return { error: "Couldn't sign this child out. Please try again." };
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

  if (error) return { error: error.message };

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

  if (error) return { error: error.message };

  revalidatePath("/signin");
  revalidatePath("/onsite");
  return {};
}

// ── Visitors ──────────────────────────────────────────────────────────────────

export async function addVisitor(
  name: string,
  company: string,
  reason: string
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) return { error: "No active service" };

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
  });

  if (error) return { error: error.message };

  revalidatePath("/signin");
  revalidatePath("/onsite");
  return {};
}

export async function signOutVisitor(visitorId: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) return { error: "No active service" };

  const { error } = await supabase
    .from("visitors")
    .update({ signed_out_at: new Date().toISOString() })
    .eq("id", visitorId)
    .eq("owner_user_id", ownerUserId)
    .is("signed_out_at", null);

  if (error) return { error: error.message };

  revalidatePath("/signin");
  revalidatePath("/onsite");
  return {};
}
