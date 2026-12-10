import { createClient } from "@/lib/supabase/server";

export type PhotoConsentStatus = "given" | "withdrawn" | "refused" | "expired" | "unknown";

export const PHOTO_CONSENT_LABEL: Record<PhotoConsentStatus, string> = {
  given: "Photo consent given",
  withdrawn: "Photo consent withdrawn",
  refused: "No photos (family said no)",
  expired: "Photo consent needs renewing (over 12 months)",
  unknown: "No photo consent recorded",
};

/** Effective photo consent per child (database function child_photo_consent, migration 0098). */
export async function getChildPhotoConsent(childIds: string[]): Promise<Map<string, PhotoConsentStatus>> {
  const out = new Map<string, PhotoConsentStatus>();
  if (childIds.length === 0) return out;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("child_photo_consent", { _child_ids: childIds });
  if (error) console.error("[photoConsent]", error.message);
  for (const r of data ?? []) out.set(r.child_id, r.status as PhotoConsentStatus);
  // Anything the function didn't return (not visible to this user) counts as no consent.
  for (const id of childIds) if (!out.has(id)) out.set(id, "unknown");
  return out;
}
