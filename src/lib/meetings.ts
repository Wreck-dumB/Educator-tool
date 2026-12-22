import { createClient } from "@/lib/supabase/server";
import { namesFor } from "@/lib/supabase/discussions";
import { CENTRE_TIME_ZONE, todayInCentre } from "@/lib/dates";
import type { Database } from "@/lib/types/database.types";

// Staff meetings: the agenda is drafted from what the centre has already
// recorded, so nobody has to piece it together. See migration 0110.

export type Meeting = Database["public"]["Tables"]["staff_meetings"]["Row"];
export type AgendaItem = Database["public"]["Tables"]["meeting_agenda_items"]["Row"];
export type MeetingAction = Database["public"]["Tables"]["meeting_actions"]["Row"];
export type Suggestion = Database["public"]["Tables"]["meeting_suggestions"]["Row"];
export type Section = AgendaItem["section"];

export const SECTIONS: { id: Section; title: string; blurb: string }[] = [
  { id: "actions", title: "Actions from last time", blurb: "Still open from earlier meetings. Done, keep going, or drop?" },
  { id: "goals", title: "Our goals (QIP)", blurb: "Where we are with what the centre has chosen to work on." },
  { id: "incidents", title: "Safety & incidents", blurb: "What happened since the last meeting, and what we learned." },
  { id: "family", title: "Family feedback", blurb: "What families have told us, and complaints." },
  { id: "staff", title: "Team input", blurb: "Ideas, questions and concerns from the team, and open discussions." },
  { id: "compliance", title: "Coming up & compliance", blurb: "Expiring checks, drills, policy reviews and child follow-ups." },
  { id: "general", title: "General business", blurb: "Anything else." },
];

export const CATEGORY_LABEL: Record<Suggestion["category"], string> = {
  idea: "Idea",
  concern: "Concern",
  compliment: "Compliment",
  question: "Question",
};

export function fmtDate(d: string | null | undefined, withDay = false): string {
  if (!d) return "";
  const date = d.length === 10 ? new Date(`${d}T00:00:00`) : new Date(d);
  return date.toLocaleDateString("en-AU", {
    ...(withDay ? { weekday: "short" } : {}),
    day: "numeric",
    month: "short",
    ...(d.length === 10 ? {} : { timeZone: CENTRE_TIME_ZONE }),
  });
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const clip = (s: string | null | undefined, n: number) => {
  const t = (s ?? "").replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

type Draft = Omit<Database["public"]["Tables"]["meeting_agenda_items"]["Insert"], "meeting_id">;

/**
 * Everything worth talking about since `coversFrom`, as agenda items, plus
 * the ids of the input (suggestions) it used. Runs as the Director/2IC, so
 * only what they may see goes in. Child incidents are summarised without
 * names: the whole team reads the agenda.
 */
export async function draftAgenda(ownerUserId: string, coversFrom: string, meetingDate: string): Promise<{ items: Draft[]; suggestionIds: string[] }> {
  const supabase = await createClient();
  const since = `${coversFrom}T00:00:00`;
  const today = todayInCentre();
  const in60 = addDays(today, 60);
  const yearAgo = addDays(today, -365);

  const [actions, qip, childInc, staffInc, drills, sugg, complaints, proposals, compliance, followUps, policies, lastDrill] = await Promise.all([
    supabase.from("meeting_actions").select("*").eq("owner_user_id", ownerUserId).eq("status", "open").order("due_date", { ascending: true, nullsFirst: false }).limit(40),
    supabase.from("qip_items").select("id, quality_area_number, description, success_measure, status, priority, timeframe, item_type").eq("owner_user_id", ownerUserId).neq("status", "achieved").eq("item_type", "improvement").limit(60),
    supabase.from("child_incident_reports").select("id, record_type, occurred_at, location, monitoring_plan, possible_harm_indicator, regulatory_authority_notified, director_signed_at").eq("owner_user_id", ownerUserId).gte("occurred_at", since).order("occurred_at").limit(200),
    supabase.from("staff_incident_reports").select("id, occurred_at, location, injury_description, corrective_actions, is_potentially_notifiable").eq("owner_user_id", ownerUserId).gte("occurred_at", since).order("occurred_at").limit(20),
    supabase.from("emergency_drills").select("id, drill_date, drill_type, issues, improvements, all_accounted_for").eq("owner_user_id", ownerUserId).gte("drill_date", coversFrom).order("drill_date").limit(10),
    supabase.from("meeting_suggestions").select("*").eq("owner_user_id", ownerUserId).eq("status", "open").order("created_at").limit(60),
    supabase.from("complaint_records").select("id, received_at, complainant_type, subject, status").eq("owner_user_id", ownerUserId).or(`received_at.gte.${since},status.in.(received,acknowledged,under_review,escalated)`).order("received_at").limit(20),
    supabase.from("change_proposals").select("id, title, kind, created_at").eq("owner_user_id", ownerUserId).eq("status", "open").order("created_at").limit(20),
    supabase.from("staff_compliance").select("id, staff_user_id, label, compliance_type, expiry_date").eq("owner_user_id", ownerUserId).not("expiry_date", "is", null).lte("expiry_date", in60).order("expiry_date").limit(40),
    supabase.from("child_follow_ups").select("id", { count: "exact", head: true }).eq("owner_user_id", ownerUserId).eq("status", "open"),
    supabase.from("policies").select("id, title, reviewed_at").eq("owner_user_id", ownerUserId).or(`reviewed_at.is.null,reviewed_at.lt.${yearAgo}`).order("reviewed_at", { ascending: true, nullsFirst: true }).limit(30),
    supabase.from("emergency_drills").select("drill_date").eq("owner_user_id", ownerUserId).order("drill_date", { ascending: false }).limit(1),
  ]);

  const names = await namesFor([
    ...(actions.data ?? []).map((a) => a.assigned_to),
    ...(sugg.data ?? []).filter((s) => s.author_kind === "staff" && s.show_name).map((s) => s.author_user_id),
    ...(compliance.data ?? []).map((c) => c.staff_user_id),
  ]);
  const meetingDates = new Map<string, string>();
  const actionMeetingIds = [...new Set((actions.data ?? []).map((a) => a.meeting_id))];
  if (actionMeetingIds.length) {
    const { data } = await supabase.from("staff_meetings").select("id, meeting_date").in("id", actionMeetingIds);
    for (const m of data ?? []) meetingDates.set(m.id, m.meeting_date);
  }

  const items: Draft[] = [];
  const add = (d: Draft) => items.push(d);

  // 1. Actions still open
  for (const a of actions.data ?? []) {
    const who = a.assigned_to ? names.get(a.assigned_to) ?? "Team member" : "Not assigned";
    const due = a.due_date ? `due ${fmtDate(a.due_date)}${a.due_date < meetingDate ? " (overdue)" : ""}` : "no due date";
    add({
      section: "actions",
      title: clip(a.description, 300),
      detail: `${who} · ${due} · from the ${fmtDate(meetingDates.get(a.meeting_id))} meeting`,
      source_type: "action",
      source_id: a.id,
      link: "/meetings#my-actions",
    });
  }

  // 2. Goals: the QIP improvements still being worked on, most important first
  const pri = { high: 0, medium: 1, low: 2 } as const;
  const goals = [...(qip.data ?? [])].sort(
    (x, y) => pri[x.priority as keyof typeof pri] - pri[y.priority as keyof typeof pri] || (x.status === "in_progress" ? -1 : 1),
  );
  for (const g of goals.slice(0, 8)) {
    add({
      section: "goals",
      title: clip(`QA${g.quality_area_number}: ${g.description}`, 300),
      detail: [
        g.status === "in_progress" ? "In progress" : "Not started yet",
        g.priority === "high" ? "high priority" : null,
        g.timeframe ? `timeframe ${g.timeframe}` : null,
        g.success_measure ? `Success looks like: ${clip(g.success_measure, 300)}` : null,
      ].filter(Boolean).join(" · "),
      source_type: "qip_item",
      source_id: g.id,
      link: "/qip",
    });
  }
  if (goals.length > 8) {
    add({ section: "goals", title: `${goals.length - 8} more QIP goals in progress`, detail: "Open the QIP to see them all.", source_type: "qip_more", link: "/qip" });
  }

  // 3. Safety & incidents
  const inc = childInc.data ?? [];
  if (inc.length > 0) {
    const byType = new Map<string, number>();
    const byPlace = new Map<string, number>();
    for (const r of inc) {
      byType.set(r.record_type, (byType.get(r.record_type) ?? 0) + 1);
      const place = (r.location ?? "").trim().toLowerCase();
      if (place) byPlace.set(place, (byPlace.get(place) ?? 0) + 1);
    }
    const topPlace = [...byPlace.entries()].sort((a, b) => b[1] - a[1])[0];
    const unsigned = inc.filter((r) => !r.director_signed_at).length;
    add({
      section: "incidents",
      title: `${inc.length} child ${inc.length === 1 ? "record" : "records"} since ${fmtDate(coversFrom)}: ${[...byType.entries()].map(([t, n]) => `${n} ${t}`).join(", ")}`,
      detail: [
        topPlace && topPlace[1] > 1 ? `Most often at: ${topPlace[0]} (${topPlace[1]}). Is there a pattern to fix?` : null,
        unsigned ? `${unsigned} not yet signed off by the Director.` : null,
      ].filter(Boolean).join(" ") || null,
      source_type: "incident_summary",
      link: "/incident-reports",
    });
    for (const r of inc.filter((r) => r.possible_harm_indicator || r.regulatory_authority_notified || r.record_type === "trauma").slice(0, 6)) {
      add({
        section: "incidents",
        title: clip(`Serious ${r.record_type}: ${fmtDate(r.occurred_at, true)}${r.location ? `, ${r.location}` : ""}`, 300),
        detail: [
          r.regulatory_authority_notified ? "Regulatory authority notified." : null,
          r.monitoring_plan ? "Has a monitoring plan: check it's working." : "No monitoring plan recorded yet.",
        ].filter(Boolean).join(" "),
        source_type: "child_incident",
        source_id: r.id,
        link: `/incident-reports/${r.id}`,
      });
    }
  }
  for (const r of staffInc.data ?? []) {
    add({
      section: "incidents",
      title: clip(`Staff incident: ${fmtDate(r.occurred_at, true)}${r.location ? `, ${r.location}` : ""}`, 300),
      detail: [
        r.is_potentially_notifiable ? "Possibly notifiable (WHS)." : null,
        r.corrective_actions ? `Corrective actions: ${clip(r.corrective_actions, 300)}` : "No corrective actions recorded yet.",
      ].filter(Boolean).join(" "),
      source_type: "staff_incident",
      source_id: r.id,
      link: "/incident-reports",
    });
  }
  for (const d of drills.data ?? []) {
    add({
      section: "incidents",
      title: clip(`${d.drill_type} drill on ${fmtDate(d.drill_date, true)}${d.all_accounted_for === false ? ": not everyone accounted for" : ""}`, 300),
      detail: [d.issues ? `Issues: ${clip(d.issues, 400)}` : null, d.improvements ? `To improve: ${clip(d.improvements, 400)}` : null].filter(Boolean).join(" ") || null,
      source_type: "drill",
      source_id: d.id,
      link: "/drills",
    });
  }

  // 4 & 5. Input from families and the team
  const usedSuggestions: string[] = [];
  for (const s of sugg.data ?? []) {
    usedSuggestions.push(s.id);
    const who = s.author_kind === "family" ? "a family" : s.show_name ? names.get(s.author_user_id) ?? "a team member" : "a team member";
    add({
      section: s.author_kind === "family" ? "family" : "staff",
      title: `${CATEGORY_LABEL[s.category]} from ${who}`,
      detail: clip(s.body, 2000),
      source_type: "suggestion",
      source_id: s.id,
      link: "/meetings#input",
    });
  }
  for (const c of complaints.data ?? []) {
    add({
      section: "family",
      title: clip(`Complaint (${c.complainant_type.replace("_", " ")}): ${c.subject}`, 300),
      detail: `Received ${fmtDate(c.received_at)} · ${c.status.replace("_", " ")}`,
      source_type: "complaint",
      source_id: c.id,
      link: "/complaints",
    });
  }
  for (const p of proposals.data ?? []) {
    add({
      section: "staff",
      title: clip(`For discussion: ${p.title}`, 300),
      detail: `Raised ${fmtDate(p.created_at)}. Still waiting for a decision.`,
      source_type: "proposal",
      source_id: p.id,
      link: `/discussions/${p.id}`,
    });
  }

  // 6. Coming up & compliance
  const comp = compliance.data ?? [];
  if (comp.length > 0) {
    add({
      section: "compliance",
      title: `${comp.length} staff ${comp.length === 1 ? "check or qualification" : "checks and qualifications"} expired or expiring in 60 days`,
      detail: comp
        .map((c) => `${c.label || c.compliance_type} (${names.get(c.staff_user_id) ?? "team member"}, ${c.expiry_date! < today ? "expired" : "expires"} ${fmtDate(c.expiry_date)})`)
        .join("; ")
        .slice(0, 2000),
      source_type: "compliance",
      link: "/staff",
    });
  }
  const last = lastDrill.data?.[0]?.drill_date ?? null;
  if (!last || last < addDays(meetingDate, -90)) {
    add({
      section: "compliance",
      title: "Emergency drill due",
      detail: last ? `The last drill was ${fmtDate(last)}. Drills are needed at least every 3 months.` : "No drills recorded yet. Drills are needed at least every 3 months.",
      source_type: "drill_due",
      link: "/drills",
    });
  }
  const pol = policies.data ?? [];
  if (pol.length > 0) {
    add({
      section: "compliance",
      title: `${pol.length} ${pol.length === 1 ? "policy" : "policies"} not reviewed in the last 12 months`,
      detail: pol.slice(0, 12).map((p) => p.title).join("; ") + (pol.length > 12 ? "; …" : ""),
      source_type: "policies_due",
      link: "/policies",
    });
  }
  if ((followUps.count ?? 0) > 0) {
    add({
      section: "compliance",
      title: `${followUps.count} child ${followUps.count === 1 ? "follow-up" : "follow-ups"} still open`,
      detail: "Check who is following up and by when.",
      source_type: "follow_ups",
      link: "/follow-ups",
    });
  }

  // Positions: section order, then the order above.
  const order = new Map(SECTIONS.map((s, i) => [s.id, i]));
  const counter = new Map<Section, number>();
  for (const it of items) {
    const n = (counter.get(it.section) ?? 0) + 1;
    counter.set(it.section, n);
    it.position = (order.get(it.section) ?? 9) * 1000 + n * 10;
  }
  return { items, suggestionIds: usedSuggestions };
}

/** The date the next meeting's agenda should look back to. */
export async function lastMeetingDate(ownerUserId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("staff_meetings")
    .select("meeting_date")
    .eq("owner_user_id", ownerUserId)
    .eq("status", "held")
    .order("meeting_date", { ascending: false })
    .limit(1);
  return data?.[0]?.meeting_date ?? null;
}

/** Active team members of a centre, for attendance and giving actions. */
export async function teamFor(ownerUserId: string): Promise<{ id: string; name: string; role: string }[]> {
  const supabase = await createClient();
  const { data: svc } = await supabase.from("services").select("id").eq("director_user_id", ownerUserId).maybeSingle();
  if (!svc) return [];
  const { data: members } = await supabase.from("staff_memberships").select("user_id, role").eq("service_id", svc.id).eq("status", "active");
  const names = await namesFor((members ?? []).map((m) => m.user_id));
  return (members ?? [])
    .map((m) => ({ id: m.user_id, name: names.get(m.user_id) ?? "Team member", role: m.role }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
