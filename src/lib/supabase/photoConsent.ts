import { createClient } from "@/lib/supabase/server";

export type PhotoConsentStatus = "given" | "withdrawn" | "refused" | "expired" | "unknown";

export const PHOTO_CONSENT_LABEL: Record<PhotoConsentStatus, string> = {
  given: "Photo consent given",
  withdrawn: "Photo consent withdrawn",
  refused: "No photos (family said no)",
  expired: "Photo consent needs renewing (over 12 months)",
  unknown: "No photo consent recorded",
};

export interface PhotoConsentDetail {
  status: PhotoConsentStatus;
  /** May appear in group photos other families in the group see (enforced). */
  group: boolean;
  /** May be shown on displays inside the centre. */
  display: boolean;
  /** May be used on the website, social media or marketing. */
  public: boolean;
}

const NONE: PhotoConsentDetail = { status: "unknown", group: false, display: false, public: false };

/** Effective photo consent and scopes per child (database function child_photo_consent, migrations 0098/0101). */
export async function getChildPhotoConsentDetail(childIds: string[]): Promise<Map<string, PhotoConsentDetail>> {
  const out = new Map<string, PhotoConsentDetail>();
  if (childIds.length === 0) return out;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("child_photo_consent", { _child_ids: childIds });
  if (error) console.error("[photoConsent]", error.message);
  for (const r of data ?? []) {
    out.set(r.child_id, { status: r.status as PhotoConsentStatus, group: !!r.group_ok, display: !!r.display_ok, public: !!r.public_ok });
  }
  // Anything the function didn't return (not visible to this user) counts as no consent.
  for (const id of childIds) if (!out.has(id)) out.set(id, NONE);
  return out;
}

/** Status only. */
export async function getChildPhotoConsent(childIds: string[]): Promise<Map<string, PhotoConsentStatus>> {
  const d = await getChildPhotoConsentDetail(childIds);
  return new Map([...d].map(([k, v]) => [k, v.status]));
}
