"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { PolicySnapshot, PolicyStep } from "@/lib/types/database.types";
import type { PolicyEdit } from "@/lib/anthropic";
import { applyPolicyEdits, changedLines } from "@/lib/policyEdits";
import TrackedChange from "@/components/TrackedChange";
import { inputClass, primaryButtonClass, secondaryButtonClass, errorBannerClass, cardClass } from "@/lib/ui";
import { savePolicyEdits, proposePolicyEdits } from "../../actions";

type SuggestedEdit = PolicyEdit & { before: string; keep: boolean };

function editLabel(e: PolicyEdit): string {
  const where =
    e.target === "step" ? `Procedure line ${e.number}` : e.target === "legislation" ? `Legislation line ${e.number}` : e.target[0].toUpperCase() + e.target.slice(1);
  if (e.action === "insert_after") return e.number === 0 ? `New line at the start of ${e.target === "step" ? "the procedure" : "legislation"}` : `New line after ${where.toLowerCase()}`;
  if (e.action === "delete") return `Remove ${where.toLowerCase()}`;
  return where;
}

export default function PolicyEditor({
  policyId,
  original,
  version,
  canSaveNow,
}: {
  policyId: string;
  original: PolicySnapshot;
  version: number;
  canSaveNow: boolean;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<PolicySnapshot>(original);
  const [instruction, setInstruction] = useState("");
  const [asking, setAsking] = useState(false);
  const [suggested, setSuggested] = useState<SuggestedEdit[] | null>(null);
  const [suggestedFor, setSuggestedFor] = useState<PolicySnapshot | null>(null);
  const [aiNotes, setAiNotes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);

  const changes = useMemo(() => changedLines(original, draft), [original, draft]);

  async function askAi() {
    if (!instruction.trim()) {
      setError("Say what you'd like changed first.");
      return;
    }
    setAsking(true);
    setError(null);
    setSuggested(null);
    setAiNotes([]);
    try {
      const res = await fetch(`/api/policies/${policyId}/amend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draft, instruction }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Something went wrong.");
      } else {
        setSuggested((data.edits as (PolicyEdit & { before: string })[]).map((e) => ({ ...e, keep: true })));
        setSuggestedFor(draft);
        setAiNotes(data.notes ?? []);
      }
    } catch {
      setError("Couldn't reach the server. Check the connection and try again.");
    } finally {
      setAsking(false);
    }
  }

  function useTicked() {
    if (!suggested || !suggestedFor) return;
    // Line numbers refer to the text the AI saw; if it was typed over meanwhile, start again.
    if (JSON.stringify(suggestedFor) !== JSON.stringify(draft)) {
      setError("The wording was changed while the AI was working. Ask again so the suggestions line up.");
      return;
    }
    setDraft(applyPolicyEdits(draft, suggested.filter((e) => e.keep)));
    setSuggested(null);
    setAiNotes([]);
    if (!note && instruction) setNote(instruction.slice(0, 300));
    setInstruction("");
  }

  const setStep = (i: number, patch: Partial<PolicyStep>) =>
    setDraft((d) => ({ ...d, procedure_steps: d.procedure_steps.map((s, j) => (j === i ? { ...s, ...patch } : s)) }));
  const insertStep = (after: number) =>
    setDraft((d) => {
      const near = d.procedure_steps[after] ?? d.procedure_steps[after - 1];
      const steps = [...d.procedure_steps];
      steps.splice(after + 1, 0, { type: near?.type === "heading" ? "paragraph" : near?.type ?? "paragraph", level: near?.level ?? 0, text: "" });
      return { ...d, procedure_steps: steps };
    });
  const removeStep = (i: number) => setDraft((d) => ({ ...d, procedure_steps: d.procedure_steps.filter((_, j) => j !== i) }));
  const setLeg = (i: number, text: string) => setDraft((d) => ({ ...d, related_legislation: d.related_legislation.map((l, j) => (j === i ? text : l)) }));

  const origStep = (i: number) => original.procedure_steps[i]?.text;
  const changedClass = (now: string | null | undefined, was: string | null | undefined) =>
    (now ?? "") !== (was ?? "") ? "border-sage-dark bg-sage-light/40" : "";

  async function saveNow() {
    setBusy(true);
    setError(null);
    const r = await savePolicyEdits(policyId, draft, note, version);
    setBusy(false);
    if ("error" in r) setError(r.error);
    else router.push(`/policies/${policyId}?ok=${encodeURIComponent("Policy updated. The old wording is saved in its version history.")}`);
  }

  async function sendForDiscussion() {
    setBusy(true);
    setError(null);
    const r = await proposePolicyEdits(policyId, draft, note, details, version);
    setBusy(false);
    if ("error" in r) setError(r.error);
    else router.push(`/discussions/${r.id}?ok=${encodeURIComponent("Sent to the team. They can comment here; the Director or 2IC makes the final decision.")}`);
  }

  return (
    <div className="space-y-6">
      {/* AI: small, targeted changes */}
      <section className={`p-4 ${cardClass}`}>
        <h2 className="font-semibold text-ink">Ask the AI to make a specific change</h2>
        <p className="mt-1 text-xs text-ink/70">
          It only changes what you ask for, keeps the rest of your policy word for word, and shows you every change before anything happens.
        </p>
        <label htmlFor="instruction" className="sr-only">What needs to change?</label>
        <textarea
          id="instruction"
          rows={3}
          maxLength={2000}
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          className={inputClass}
          placeholder={'e.g. Change "nominated supervisor" to "Responsible Person" everywhere\ne.g. Add that families are phoned within 30 minutes of any head injury'}
        />
        <button type="button" onClick={askAi} disabled={asking} className={`mt-2 ${secondaryButtonClass}`}>
          {asking ? "Working out the changes…" : "Suggest changes (1 credit)"}
        </button>

        {suggested && (
          <div className="mt-4">
            {suggested.length === 0 ? (
              <p className="text-sm text-ink/70">No changes suggested.</p>
            ) : (
              <>
                <p className="text-sm font-medium text-ink">Suggested changes: untick any you don&apos;t want</p>
                <ul className="mt-2 space-y-2">
                  {suggested.map((e, i) => (
                    <li key={i} className="rounded-xl border border-coral-light p-3">
                      <label className="flex items-start gap-2">
                        <input
                          type="checkbox"
                          checked={e.keep}
                          onChange={() => setSuggested((s) => s!.map((x, j) => (j === i ? { ...x, keep: !x.keep } : x)))}
                          className="mt-1"
                        />
                        <span className="flex-1">
                          <span className="block text-xs font-semibold text-ink/70">{editLabel(e)}</span>
                          <TrackedChange before={e.before} after={e.action === "delete" ? "" : e.new_text ?? ""} />
                          {e.reason && <span className="mt-1 block text-xs text-ink/70">Why: {e.reason}</span>}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {aiNotes.length > 0 && (
              <div className="mt-3 rounded-xl bg-amber-light p-3 text-sm text-amber-dark">
                <p className="font-medium">Not changed</p>
                <ul className="mt-1 list-disc pl-4">
                  {aiNotes.map((n, i) => <li key={i}>{n}</li>)}
                </ul>
              </div>
            )}
            <div className="mt-3 flex gap-2">
              {suggested.some((e) => e.keep) && (
                <button type="button" onClick={useTicked} className={primaryButtonClass}>Use ticked changes</button>
              )}
              <button type="button" onClick={() => { setSuggested(null); setAiNotes([]); }} className={secondaryButtonClass}>Discard</button>
            </div>
            <p className="mt-2 text-xs text-ink/70">Using them only updates the wording below. Nothing is saved until you choose an option at the bottom.</p>
          </div>
        )}
      </section>

      {/* Hand editing */}
      <section className={`p-4 ${cardClass}`}>
        <h2 className="font-semibold text-ink">Your policy wording</h2>
        <p className="mt-1 text-xs text-ink/70">Edit any line directly. Lines you&apos;ve changed are shaded green.</p>

        <label className="mt-3 block text-sm font-medium text-ink/70">
          Title
          <input value={draft.title} maxLength={300} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className={`${inputClass} ${changedClass(draft.title, original.title)}`} />
        </label>
        <label className="mt-3 block text-sm font-medium text-ink/70">
          Purpose
          <textarea rows={3} value={draft.purpose ?? ""} onChange={(e) => setDraft({ ...draft, purpose: e.target.value || null })} className={`${inputClass} ${changedClass(draft.purpose, original.purpose)}`} />
        </label>
        <label className="mt-3 block text-sm font-medium text-ink/70">
          Scope
          <textarea rows={2} value={draft.scope ?? ""} onChange={(e) => setDraft({ ...draft, scope: e.target.value || null })} className={`${inputClass} ${changedClass(draft.scope, original.scope)}`} />
        </label>

        <p className="mt-4 text-sm font-medium text-ink/70">Procedure</p>
        <ol className="mt-1 space-y-2">
          {draft.procedure_steps.map((s, i) => (
            <li key={i} className={s.level > 0 ? "pl-6" : ""}>
              <div className="flex items-center gap-2 text-xs text-ink/70">
                <span className="font-semibold">Line {i + 1}</span>
                <select
                  aria-label={`Line ${i + 1} type`}
                  value={s.type}
                  onChange={(e) => setStep(i, { type: e.target.value as PolicyStep["type"] })}
                  className="rounded border border-coral-light bg-white px-1 py-0.5"
                >
                  <option value="heading">Heading</option>
                  <option value="paragraph">Paragraph</option>
                  <option value="list_item">Bullet point</option>
                </select>
                <button type="button" onClick={() => insertStep(i)} className="text-sage-dark hover:underline">+ line below</button>
                <button type="button" onClick={() => removeStep(i)} className="text-coral-dark hover:underline">Remove</button>
              </div>
              <textarea
                aria-label={`Line ${i + 1}`}
                rows={s.type === "heading" ? 1 : Math.min(6, Math.max(2, Math.ceil(s.text.length / 90)))}
                value={s.text}
                onChange={(e) => setStep(i, { text: e.target.value })}
                className={`${inputClass} ${s.type === "heading" ? "font-semibold" : ""} ${changedClass(s.text, origStep(i))}`}
              />
            </li>
          ))}
        </ol>
        <button type="button" onClick={() => insertStep(draft.procedure_steps.length - 1)} className="mt-2 text-sm font-medium text-sage-dark hover:underline">
          + Add a line at the end
        </button>

        <p className="mt-4 text-sm font-medium text-ink/70">Related legislation / areas</p>
        <ul className="mt-1 space-y-1">
          {draft.related_legislation.map((l, i) => (
            <li key={i} className="flex gap-2">
              <input aria-label={`Legislation line ${i + 1}`} value={l} onChange={(e) => setLeg(i, e.target.value)} className={`${inputClass} ${changedClass(l, original.related_legislation[i])}`} />
              <button type="button" onClick={() => setDraft((d) => ({ ...d, related_legislation: d.related_legislation.filter((_, j) => j !== i) }))} className="mt-1 text-xs text-coral-dark hover:underline">
                Remove
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setDraft((d) => ({ ...d, related_legislation: [...d.related_legislation, ""] }))} className="mt-2 text-sm font-medium text-sage-dark hover:underline">
          + Add a line
        </button>
      </section>

      {/* Review + save */}
      <section className={`p-4 ${cardClass}`}>
        <h2 className="font-semibold text-ink">Your changes</h2>
        {changes.length === 0 ? (
          <p className="mt-1 text-sm text-ink/70">No changes yet.</p>
        ) : (
          <>
            <ul className="mt-2 space-y-3">
              {changes.map((c, i) => (
                <li key={i} className="border-l-4 border-coral-light pl-3">
                  <p className="text-xs font-semibold text-ink/70">{c.label}</p>
                  <TrackedChange before={c.before} after={c.after} />
                </li>
              ))}
            </ul>
            <label className="mt-4 block text-sm font-medium text-ink/70">
              Summary of the change (goes in the version history)
              <input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} className={inputClass} placeholder='e.g. "Updated wording to Responsible Person"' />
            </label>
            <label className="mt-3 block text-sm font-medium text-ink/70">
              Anything the team should know (only if sending for discussion)
              <textarea rows={2} maxLength={5000} value={details} onChange={(e) => setDetails(e.target.value)} className={inputClass} />
            </label>
          </>
        )}

        {error && <p className={errorBannerClass} role="alert">{error}</p>}

        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={sendForDiscussion} disabled={busy || changes.length === 0} className={canSaveNow ? secondaryButtonClass : primaryButtonClass}>
            Send to the team for discussion
          </button>
          {canSaveNow && (
            <button type="button" onClick={saveNow} disabled={busy || changes.length === 0} className={primaryButtonClass}>
              {busy ? "Saving…" : "Save changes now"}
            </button>
          )}
        </div>
        <p className="mt-2 text-xs text-ink/70">
          {canSaveNow
            ? "Saving now updates the policy straight away and marks it as needing review again. Sending for discussion lets the team comment first; you make the final call."
            : "The team can comment on your proposed change, then the Director or 2IC decides."}
        </p>
      </section>
    </div>
  );
}
