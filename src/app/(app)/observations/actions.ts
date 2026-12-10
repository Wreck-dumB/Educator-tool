"use server";

import { stripImageMetadata } from "@/lib/stripImageMetadata";
import { getChildPhotoConsentDetail } from "@/lib/supabase/photoConsent";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import { getCurrentServiceDeviceId } from "@/lib/devices";
import { safePath } from "@/lib/safePath";
import { ensureSaved } from "@/lib/actionError";

// returnTo can already carry its own query string (e.g. the program Today
// view's `?date=`), so a naive `${returnTo}?error=...` would produce a
// malformed double-`?` URL — append with `&` when one is already present.
function withErrorParam(returnTo: string, message: string): string {
  const separator = returnTo.includes("?") ? "&" : "?";
  return `${returnTo}${separator}error=${encodeURIComponent(message)}`;
}

export async function logObservation(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Support both single child_id (old form) and multiple child_ids (group observation)
  const childIds = (formData.getAll("child_id") as string[]).filter(Boolean);
  const activityId = (formData.get("activity_id") as string) || null;
  const programEntryId = (formData.get("program_entry_id") as string) || null;
  const noteText = (formData.get("note_text") as string)?.trim();
  const eylfCodes = formData.getAll("eylf_codes") as string[];
  const returnTo = safePath(formData.get("return_to"), "/observations");
  const photo = formData.get("photo") as File | null;
  const observationType = (formData.get("observation_type") as string) || "anecdotal";
  const observationTitle = (formData.get("observation_title") as string)?.trim() || null;
  const observationContext = (formData.get("observation_context") as string)?.trim() || null;

  if (childIds.length === 0 || !noteText) {
    redirect(withErrorParam(returnTo, "Please choose at least one child and write a note"));
  }

  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) {
    redirect(withErrorParam(returnTo, "No active service membership"));
  }

  // Defense-in-depth: RLS already scopes program_entries to this user's own
  // service, but explicitly re-verify the linked entry's program actually
  // belongs to this owner before trusting the client-supplied ID — mirrors
  // requireOwnerForProgram's pattern in programs/actions.ts. A mismatch is
  // dropped silently rather than failing the whole observation save.
  let verifiedProgramEntryId: string | null = null;
  if (programEntryId) {
    const { data: entry } = await supabase
      .from("program_entries")
      .select("program_id")
      .eq("id", programEntryId)
      .maybeSingle();
    if (entry) {
      const { data: program } = await supabase
        .from("programs")
        .select("id")
        .eq("id", entry.program_id)
        .eq("owner_user_id", ownerUserId)
        .maybeSingle();
      verifiedProgramEntryId = program ? programEntryId : null;
    }
  }

  // Upload photo once — shared across all child records
  let photoUrl: string | null = null;
  let photoFailed = false;
  let photoBlocked = false;
  let photoDeviceId: string | null = null;
  // Photos of children may only come from a registered service device
  // (National Law Part 6A). Personal phones save the note without the photo.
  // A photo is only kept when every child in it has current photo consent
  // (a parent withdrew / family said no / nothing recorded / over 12 months).
  let photoNoConsent: string | null = null;
  if (photo && photo.size > 0) {
    const consent = await getChildPhotoConsentDetail(childIds);
    const missing = childIds.filter((id) => consent.get(id)?.status !== "given");
    // A group photo is seen by every family in the group: each child needs group consent.
    const noGroup = childIds.length > 1 ? childIds.filter((id) => consent.get(id)?.status === "given" && !consent.get(id)?.group) : [];
    if (missing.length > 0 || noGroup.length > 0) {
      const { data: kids } = await supabase.from("children").select("id, first_name").in("id", [...missing, ...noGroup]);
      const name = (ids: string[]) => (kids ?? []).filter((k) => ids.includes(k.id)).map((k) => k.first_name).join(", ");
      photoNoConsent = [
        missing.length ? `no current photo consent for ${name(missing)}` : null,
        noGroup.length ? `no consent for group photos seen by other families for ${name(noGroup)} (blur them, or photograph separately)` : null,
      ].filter(Boolean).join("; ");
    }
  }
  if (photo && photo.size > 0 && !photoNoConsent) {
    photoDeviceId = await getCurrentServiceDeviceId(ownerUserId);
    if (!photoDeviceId) photoBlocked = true;
  }
  if (photo && photo.size > 0 && photoDeviceId) {
    const ext = photo.type === "image/png" ? "png" : photo.type === "image/webp" ? "webp" : "jpg";
    // Random name: a timestamp could be guessed from when the observation was made.
    const path = `${ownerUserId}/${crypto.randomUUID()}.${ext}`;
    // Strip GPS location, time taken and phone details before storing.
    let clean: Buffer | null = null;
    try {
      clean = (await stripImageMetadata(await photo.arrayBuffer(), photo.type)).data;
    } catch {
      clean = null;
    }
    const { error: uploadError } = clean
      ? await supabase.storage.from("observation-photos").upload(path, clean, { contentType: photo.type, upsert: false })
      : { error: new Error("unreadable photo") };

    if (uploadError) {
      console.error("Observation photo upload failed:", uploadError);
      photoFailed = true;
    } else {
      photoUrl = path;
    }
  }

  // Resolve EYLF outcome IDs once
  let eylfOutcomeIds: string[] = [];
  if (eylfCodes.length > 0) {
    const { data: outcomes } = await supabase
      .from("eylf_outcomes")
      .select("id, code")
      .in("code", eylfCodes);
    eylfOutcomeIds = (outcomes ?? []).map((o) => o.id);
  }

  // Insert one observation per child
  const { data: insertedObs, error } = await supabase
    .from("observations")
    .insert(
      childIds.map((childId) => ({
        owner_user_id: ownerUserId,
        child_id: childId,
        activity_id: activityId,
        program_entry_id: verifiedProgramEntryId,
        note_text: noteText,
        photo_url: photoUrl,
        photo_device_id: photoUrl ? photoDeviceId : null,
        observation_type: observationType,
        observation_title: observationTitle,
        observation_context: observationContext,
      })),
    )
    .select("id, child_id");

  if (error || !insertedObs || insertedObs.length === 0) {
    redirect(withErrorParam(returnTo, error?.message ?? "Could not save observation"));
  }

  if (eylfOutcomeIds.length > 0) {
    await supabase.from("observation_eylf_links").insert(
      insertedObs.flatMap((obs) =>
        eylfOutcomeIds.map((outcomeId) => ({ observation_id: obs.id, eylf_outcome_id: outcomeId })),
      ),
    );
  }

  revalidatePath("/observations");
  childIds.forEach((id) => revalidatePath(`/children/${id}`));
  if (activityId) revalidatePath(`/activities/${activityId}`);

  const obsIds = insertedObs.map((o) => o.id).join(",");
  const activityParam = activityId ? `&activity=${encodeURIComponent(activityId)}` : "";
  const savedUrl = `/observations/saved?obs=${obsIds}${activityParam}&from=${encodeURIComponent(returnTo)}`;

  if (photoNoConsent) {
    redirect(`${savedUrl}&error=${encodeURIComponent(`Observation saved without the photo: ${photoNoConsent}. Check their file (Children → their name → Photo consent).`)}`);
  }
  if (photoBlocked) {
    redirect(`${savedUrl}&error=${encodeURIComponent("Observation saved without the photo: photos of children can only be taken on a registered centre device (Compliance & Quality → Centre Devices)")}`);
  }
  if (photoFailed) {
    redirect(`${savedUrl}&error=${encodeURIComponent("Observation saved, but photo upload failed — try re-adding the photo from the observation log")}`);
  }
  redirect(savedUrl);
}

export async function shareObservation(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const id = formData.get("id") as string;
  if (!id) redirect("/observations");

  const { data: obs } = await supabase
    .from("observations")
    .update({ shared_with_parent_at: new Date().toISOString(), shared_by: user.id })
    .eq("id", id)
    .select("child_id")
    .single();

  // Notify linked parents
  if (obs?.child_id) {
    const { data: links } = await supabase
      .from("parent_child_links")
      .select("parent_user_id")
      .eq("child_id", obs.child_id);

    if (links && links.length > 0) {
      const { data: child } = await supabase
        .from("children")
        .select("first_name")
        .eq("id", obs.child_id)
        .maybeSingle();

      const childName = child?.first_name ?? "your child";

      // In-app notifications
      await supabase.from("parent_notifications").insert(
        links.map((l) => ({
          recipient_user_id: l.parent_user_id,
          type: "observation_shared",
          title: `New observation for ${childName}`,
          body: "Your educator shared a new learning observation.",
          href: "/parent/observations",
        })),
      );

      // Email (fires only if RESEND_API_KEY is set)
      const { sendEmail, observationSharedEmail } = await import("@/lib/email");
      const parentIds = links.map((l) => l.parent_user_id);
      const { data: parentEmails } = await supabase
        .from("profiles")
        .select("id")
        .in("id", parentIds);
      // Fetch emails from auth.users via admin client is not available here;
      // email is sent server-side via RESEND_API_KEY from stored contact info if available
      // For now, in-app notification is the primary path; email requires Resend setup.
      void sendEmail; void observationSharedEmail; void parentEmails;
    }
  }

  revalidatePath("/observations");
  const returnTo = safePath(formData.get("return_to"), "/observations");
  redirect(returnTo);
}

export async function unshareObservation(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const id = formData.get("id") as string;
  if (!id) redirect("/observations");

  await ensureSaved(await supabase
    .from("observations")
    .update({ shared_with_parent_at: null, shared_by: null })
    .eq("id", id).select("id"), { expectRows: true });

  revalidatePath("/observations");
  redirect("/observations");
}
