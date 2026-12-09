import type { PolicySnapshot, PolicyStep } from "@/lib/types/database.types";
import type { PolicyEdit } from "@/lib/anthropic";

/** The text an edit changes, as it is in `snap` (for the before/after view). */
export function editBeforeText(snap: PolicySnapshot, e: PolicyEdit): string {
  if (e.action === "insert_after") return "";
  if (e.target === "title") return snap.title;
  if (e.target === "purpose") return snap.purpose ?? "";
  if (e.target === "scope") return snap.scope ?? "";
  if (e.target === "step") return snap.procedure_steps[(e.number ?? 0) - 1]?.text ?? "";
  return snap.related_legislation[(e.number ?? 0) - 1] ?? "";
}

/** Is this edit about something that actually exists in the policy? (Drops AI edits pointing at made-up line numbers.) */
export function editIsValid(snap: PolicySnapshot, e: PolicyEdit): boolean {
  if (e.target === "step" || e.target === "legislation") {
    const len = e.target === "step" ? snap.procedure_steps.length : snap.related_legislation.length;
    const n = e.number ?? -1;
    if (e.action === "insert_after") return n >= 0 && n <= len && !!e.new_text;
    if (n < 1 || n > len) return false;
  }
  if (e.target === "title" && e.action !== "replace") return false;
  if (e.action === "replace") return !!e.new_text && e.new_text !== editBeforeText(snap, e);
  if (e.action === "insert_after") return !!e.new_text;
  return true;
}

/** Applies the chosen edits. Line numbers refer to `snap` as it was before any of them. */
export function applyPolicyEdits(snap: PolicySnapshot, edits: PolicyEdit[]): PolicySnapshot {
  const out: PolicySnapshot = {
    title: snap.title,
    purpose: snap.purpose,
    scope: snap.scope,
    procedure_steps: [],
    related_legislation: [],
  };
  for (const e of edits) {
    if (e.target === "title" && e.action === "replace" && e.new_text) out.title = e.new_text;
    if (e.target === "purpose") out.purpose = e.action === "delete" ? null : e.new_text ?? out.purpose;
    if (e.target === "scope") out.scope = e.action === "delete" ? null : e.new_text ?? out.scope;
  }

  const stepEdits = edits.filter((e) => e.target === "step");
  const insertsAfter = (n: number) => stepEdits.filter((e) => e.action === "insert_after" && e.number === n);
  const neighbour = (n: number): PolicyStep | undefined => snap.procedure_steps[Math.max(0, n - 1)];
  const pushInserts = (n: number) => {
    for (const e of insertsAfter(n)) {
      const near = neighbour(n);
      out.procedure_steps.push({
        type: e.new_type ?? (near?.type === "heading" ? "paragraph" : near?.type ?? "paragraph"),
        level: near?.level ?? 0,
        text: e.new_text!,
      });
    }
  };
  pushInserts(0);
  snap.procedure_steps.forEach((step, idx) => {
    const n = idx + 1;
    const mine = stepEdits.filter((e) => e.number === n && e.action !== "insert_after");
    if (!mine.some((e) => e.action === "delete")) {
      const rep = mine.find((e) => e.action === "replace" && e.new_text);
      out.procedure_steps.push(rep ? { ...step, text: rep.new_text! } : step);
    }
    pushInserts(n);
  });

  const legEdits = edits.filter((e) => e.target === "legislation");
  const legInserts = (n: number) => legEdits.filter((e) => e.action === "insert_after" && e.number === n).forEach((e) => out.related_legislation.push(e.new_text!));
  legInserts(0);
  snap.related_legislation.forEach((line, idx) => {
    const n = idx + 1;
    const mine = legEdits.filter((e) => e.number === n && e.action !== "insert_after");
    if (!mine.some((e) => e.action === "delete")) {
      const rep = mine.find((e) => e.action === "replace" && e.new_text);
      out.related_legislation.push(rep ? rep.new_text! : line);
    }
    legInserts(n);
  });
  return out;
}

export function snapshotOf(p: { title: string; purpose: string | null; scope: string | null; procedure_steps: PolicyStep[]; related_legislation: string[] }): PolicySnapshot {
  return {
    title: p.title,
    purpose: p.purpose,
    scope: p.scope,
    procedure_steps: p.procedure_steps,
    related_legislation: p.related_legislation,
  };
}

/** Cleans a snapshot that came from the browser before it is saved. */
export function cleanSnapshot(raw: unknown): PolicySnapshot | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const title = str(r.title, 300);
  if (!title) return null;
  const steps = (Array.isArray(r.procedure_steps) ? r.procedure_steps : [])
    .slice(0, 400)
    .map((s) => s as Record<string, unknown>)
    .map((s) => ({
      type: (["heading", "list_item", "paragraph"] as const).includes(s?.type as "heading") ? (s.type as PolicyStep["type"]) : "paragraph",
      level: s?.level === 1 ? 1 : 0,
      text: str(s?.text, 5000),
    }))
    .filter((s) => s.text.length > 0);
  return {
    title,
    purpose: str(r.purpose, 5000) || null,
    scope: str(r.scope, 5000) || null,
    procedure_steps: steps,
    related_legislation: (Array.isArray(r.related_legislation) ? r.related_legislation : []).slice(0, 60).map((l) => str(l, 500)).filter(Boolean),
  };
}

/** Lines that differ between two versions, for the side-by-side review. */
export interface ChangedLine {
  label: string;
  before: string;
  after: string;
}

export function changedLines(before: PolicySnapshot, after: PolicySnapshot): ChangedLine[] {
  const out: ChangedLine[] = [];
  if (before.title !== after.title) out.push({ label: "Title", before: before.title, after: after.title });
  if ((before.purpose ?? "") !== (after.purpose ?? "")) out.push({ label: "Purpose", before: before.purpose ?? "", after: after.purpose ?? "" });
  if ((before.scope ?? "") !== (after.scope ?? "")) out.push({ label: "Scope", before: before.scope ?? "", after: after.scope ?? "" });
  out.push(...alignLines(before.procedure_steps.map((s) => s.text), after.procedure_steps.map((s) => s.text), "Procedure"));
  out.push(...alignLines(before.related_legislation, after.related_legislation, "Legislation"));
  return out;
}

// Line-level LCS so an inserted line doesn't make every later line look changed.
function alignLines(a: string[], b: string[], label: string): ChangedLine[] {
  const lcs: Uint16Array[] = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const out: ChangedLine[] = [];
  let i = 0;
  let j = 0;
  const removed: string[] = [];
  const added: string[] = [];
  const flush = () => {
    // Pair removed/added lines up as "changed", leftovers as pure removals/additions.
    const n = Math.max(removed.length, added.length);
    for (let k = 0; k < n; k++) out.push({ label: `${label} (line ${j - added.length + k + 1})`, before: removed[k] ?? "", after: added[k] ?? "" });
    removed.length = 0;
    added.length = 0;
  };
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      flush();
      i++;
      j++;
    } else if (j >= b.length || (i < a.length && lcs[i + 1][j] >= lcs[i][j + 1])) {
      removed.push(a[i++]);
    } else {
      added.push(b[j++]);
    }
  }
  flush();
  return out;
}
