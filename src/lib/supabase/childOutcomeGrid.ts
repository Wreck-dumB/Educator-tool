import { createClient } from "@/lib/supabase/server";
import { allRows, inBatches } from "@/lib/supabase/allRows";

export interface ChildOutcomeRow {
  childId: string;
  name: string;
  roomId: string | null;
  /** Observations linked to each EYLF outcome 1-5 in the window. */
  byOutcome: [number, number, number, number, number];
  total: number;
  lastObserved: string | null;
}

/**
 * Per enrolled child: observations in the window by EYLF outcome, so the
 * educational leader can see who hasn't been observed, or not against an
 * outcome, before planning (Reg 74, NQS 1.3.1). Uses allRows: a busy centre
 * passes the 1,000-row page limit within weeks.
 */
export async function getChildOutcomeGrid(windowDays: number): Promise<ChildOutcomeRow[]> {
  const supabase = await createClient();
  const since = new Date(Date.now() - windowDays * 86400000).toISOString();
  const [{ data: kids }, { data: obs }, { data: outcomes }] = await Promise.all([
    supabase.from("children").select("id, first_name, room_id").is("enrolment_ended_at", null).order("first_name"),
    allRows<{ id: string; child_id: string; observed_at: string }>((from, to) =>
      supabase.from("observations").select("id, child_id, observed_at").gte("observed_at", since).order("id").range(from, to),
    ),
    supabase.from("eylf_outcomes").select("id, outcome_number"),
  ]);
  const { data: links } = await inBatches(obs.map((o) => o.id), (b) =>
    supabase.from("observation_eylf_links").select("observation_id, eylf_outcome_id").in("observation_id", b),
  );
  const outcomeNum = new Map((outcomes ?? []).map((o) => [o.id, o.outcome_number]));
  const outcomesByObs = new Map<string, Set<number>>();
  for (const l of links) {
    const n = outcomeNum.get(l.eylf_outcome_id);
    if (!n) continue;
    const set = outcomesByObs.get(l.observation_id) ?? new Set<number>();
    set.add(n);
    outcomesByObs.set(l.observation_id, set);
  }
  const rows = new Map<string, ChildOutcomeRow>(
    (kids ?? []).map((k) => [k.id, { childId: k.id, name: k.first_name, roomId: k.room_id, byOutcome: [0, 0, 0, 0, 0], total: 0, lastObserved: null }]),
  );
  for (const o of obs) {
    const r = rows.get(o.child_id);
    if (!r) continue;
    r.total++;
    if (!r.lastObserved || o.observed_at > r.lastObserved) r.lastObserved = o.observed_at;
    for (const n of outcomesByObs.get(o.id) ?? []) if (n >= 1 && n <= 5) r.byOutcome[n - 1]++;
  }
  return [...rows.values()];
}
