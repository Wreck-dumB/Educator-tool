/**
 * Child-safe recruitment and induction checklist.
 * Sources: QLD Early Childhood "Recruitment and induction" (updated Dec 2026)
 * and ACECQA's National Model Code for Recruitment in ECEC (Feb 2026,
 * voluntary best practice). WWCC verification, first aid and child safety
 * training live in staff_compliance (/compliance).
 */
export const SCREENING_CHECKS = [
  { key: "identity", title: "Identity confirmed", hint: "Photo ID sighted at interview and matched to the WWCC and qualification." },
  { key: "prohibition", title: "Prohibited persons / suspended educators register checked", hint: "In the NQA IT System. The Worker Register also flags possible matches." },
  { key: "declarations", title: "Declarations signed", hint: "Prohibition notice declaration and compliance history statement (ACECQA forms)." },
  { key: "qualification", title: "Qualification checked", hint: "On ACECQA's approved list, and genuine: USI transcript matches, the RTO was registered when issued, QR code works." },
  { key: "interview", title: "Interview held, including child safety questions", hint: "Ask about gaps in employment, past disciplinary matters, and how they keep children safe." },
  { key: "worker_register", title: "Added to the Worker Register", hint: "Within 14 days of starting (Regs 154A–154B)." },
] as const;

export const REFEREE_TOPICS = [
  { key: "employment", label: "Employment dates and role" },
  { key: "conduct", label: "Conduct, performance, any disciplinary concerns" },
  { key: "child_safety", label: "Attitude to child safety, suitability to work with children" },
  { key: "practice", label: "Play-based practice with children" },
] as const;

export const INDUCTION_ITEMS = [
  { key: "policies", title: "Policies and procedures introduced, incl. child safe code of conduct", before: true },
  { key: "reporting", title: "How to identify and report concerns about a child or a staff member (mandatory reporting)", before: true },
  { key: "interactions", title: "Expected interactions with children; behaviour guidance; what is inappropriate discipline", before: true },
  { key: "medical", title: "Children with medical needs, their plans, and where emergency medication is kept", before: true },
  { key: "supervision", title: "Children who need extra supervision; behaviour support plans", before: true },
  { key: "court_orders", title: "Children with parenting or court orders, and who may collect each child", before: true },
  { key: "emergency", title: "Evacuation and lockdown procedures and their role in them", before: true },
  { key: "risk", title: "Site risk assessments (incl. sleep and rest, excursions)", before: true },
  { key: "devices", title: "Device rules: no personal phones for photos of children", before: true },
  { key: "philosophy", title: "Service philosophy and educational program", before: false },
  { key: "buddy", title: "Observed, supervised and given feedback before working on their own", before: false },
] as const;

export type ScreeningCheck = { done_on: string; by: string; note?: string };
export type Referee = { name: string; relationship: string; recent_supervisor: boolean; method: "verbal" | "written"; contacted_on: string; topics: string[]; concerns: string; by: string };

export function screeningProgress(row: { checks: Record<string, ScreeningCheck>; referees: Referee[]; induction: Record<string, ScreeningCheck> } | null | undefined) {
  const checks = SCREENING_CHECKS.filter((c) => row?.checks?.[c.key]?.done_on).length;
  const refs = (row?.referees ?? []).length;
  const recentSupervisor = (row?.referees ?? []).some((r) => r.recent_supervisor);
  const before = INDUCTION_ITEMS.filter((i) => i.before);
  const beforeDone = before.filter((i) => row?.induction?.[i.key]?.done_on).length;
  const allInduction = INDUCTION_ITEMS.filter((i) => row?.induction?.[i.key]?.done_on).length;
  const complete = checks === SCREENING_CHECKS.length && refs >= 2 && recentSupervisor && allInduction === INDUCTION_ITEMS.length;
  const readyForChildren = checks >= SCREENING_CHECKS.length - 1 && refs >= 2 && beforeDone === before.length; // Worker Register may follow within 14 days
  return { checks, checksTotal: SCREENING_CHECKS.length, refs, recentSupervisor, beforeDone, beforeTotal: before.length, allInduction, inductionTotal: INDUCTION_ITEMS.length, complete, readyForChildren };
}
