import { inBatches } from "@/lib/supabase/allRows";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isRegisteredServiceDevice } from "@/lib/devices";
import type { Observation } from "@/lib/types/domain";

export async function getSignedPhotoUrl(path: string): Promise<string | null> {
  // Staff only see children's photos on a registered service device.
  if (!(await isRegisteredServiceDevice())) return null;
  const supabase = await createClient();
  const { data } = await supabase.storage
    .from("observation-photos")
    .createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
}

/**
 * Signs a photo for the family view. Parents have no storage read policy on
 * observation-photos (only the centre's on-shift staff do), so this signs
 * with the service key. Only call it with a photo_url taken from
 * getSharedObservationsForParent() results: that RPC is what proves the
 * caller is a linked parent of a child the observation was shared for.
 */
/**
 * Signs a shared observation photo for a family with the admin key (families
 * have no storage access of their own). `ownerUserId` is the child's centre:
 * the photo must sit in that centre's folder, so a path typed into an
 * observation can never be used to open another centre's photo.
 */
export async function getSignedFamilyPhotoUrl(path: string, ownerUserId: string): Promise<string | null> {
  if (!ownerUserId || !path.startsWith(`${ownerUserId}/`) || path.includes("..")) return null;
  try {
    const admin = createAdminClient();
    const { data } = await admin.storage.from("observation-photos").createSignedUrl(path, 3600);
    return data?.signedUrl ?? null;
  } catch {
    return null;
  }
}

export interface ObservationWithDetails extends Observation {
  child_name: string;
  activity_title: string | null;
  eylf_codes: string[];
}

export interface SharedObservation {
  id: string;
  note_text: string;
  observed_at: string;
  photo_url: string | null;
  activity_title: string | null;
  eylf_codes: string[];
  shared_at: string;
}

export async function getSharedObservationsForParent(childId: string): Promise<SharedObservation[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("get_shared_observations", { _child_id: childId });
  return (data ?? []) as SharedObservation[];
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** How many observations there are (optionally for one child). */
export async function countObservations(childId?: string): Promise<number> {
  const supabase = await createClient();
  let query = supabase.from("observations").select("id", { count: "exact", head: true });
  if (childId) query = query.eq("child_id", childId);
  const { count } = await query;
  return count ?? 0;
}

export type ObservationQuery = {
  /** Only observations on or after this time (ISO). */
  since?: string;
  /** Newest first; at most this many. */
  limit?: number;
  /** Skip this many (for paging). */
  offset?: number;
  activityId?: string;
};

/**
 * Observations, newest first. Pass a limit wherever a page shows only some:
 * a busy centre logs thousands a year (load test 2026-12-10: 960 for 80
 * children made /observations a 4.8 MB page), and the database API returns
 * at most 1,000 rows per request anyway.
 */
export async function getObservations(childId?: string, opts: ObservationQuery = {}): Promise<ObservationWithDetails[]> {
  const supabase: Supabase = await createClient();
  let query = supabase.from("observations").select("*").order("observed_at", { ascending: false });
  if (childId) {
    query = query.eq("child_id", childId);
  }
  if (opts.activityId) query = query.eq("activity_id", opts.activityId);
  if (opts.since) query = query.gte("observed_at", opts.since);
  if (opts.limit) query = query.range(opts.offset ?? 0, (opts.offset ?? 0) + opts.limit - 1);
  const { data: observations } = await query;
  if (!observations || observations.length === 0) return [];

  const activityIds = [...new Set(observations.map((o) => o.activity_id).filter((id): id is string => !!id))];
  const [{ data: children }, { data: activities }, { data: links }, { data: outcomes }] =
    await Promise.all([
      supabase.from("children").select("id, first_name"),
      inBatches(activityIds, (b) => supabase.from("generated_activities").select("id, title").in("id", b)),
      inBatches(observations.map((o) => o.id), (b) =>
        supabase.from("observation_eylf_links").select("observation_id, eylf_outcome_id").in("observation_id", b),
      ),
      supabase.from("eylf_outcomes").select("id, code"),
    ]);

  const childNameById = new Map((children ?? []).map((c) => [c.id, c.first_name]));
  const activityTitleById = new Map((activities ?? []).map((a) => [a.id, a.title]));
  const codeById = new Map((outcomes ?? []).map((o) => [o.id, o.code]));

  const codesByObservation = new Map<string, string[]>();
  for (const link of links ?? []) {
    const code = codeById.get(link.eylf_outcome_id);
    if (!code) continue;
    const arr = codesByObservation.get(link.observation_id) ?? [];
    arr.push(code);
    codesByObservation.set(link.observation_id, arr);
  }

  return observations.map((o) => ({
    ...o,
    child_name: childNameById.get(o.child_id) ?? "Unknown",
    activity_title: o.activity_id ? activityTitleById.get(o.activity_id) ?? null : null,
    eylf_codes: (codesByObservation.get(o.id) ?? []).sort(),
  }));
}
