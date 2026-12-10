"use client";

import { useState } from "react";
import type { PolicySuggestion } from "@/lib/types/domain";
import { inputClass, primaryButtonClass, secondaryButtonClass, errorBannerClass } from "@/lib/ui";
import PolicySteps from "@/components/PolicySteps";
import { savePolicy } from "./actions";

const STARTERS: { label: string; category: string; text: string }[] = [
  {
    label: "Using AI tools",
    category: "Use of Artificial Intelligence (AI) Tools",
    text:
      "Educators may use the AI features in our planning app to draft activities, observations wording, policies and family updates. " +
      "AI drafts are always written from the educator's own notes and the child's own words, and an educator reads, edits and takes responsibility for anything before it is used or shared. " +
      "Children's photos, full names, health or family details are never put into AI tools. Personal or free AI accounts are not used for anything about children. " +
      "Anything shared with families that was drafted with AI help is labelled as AI-assisted. Families can ask how AI is used and can ask for it not to be used for their child's records. " +
      "The Director reviews this policy each year and when tools change.",
  },
  {
    label: "Photos, media and devices",
    category: "Photography, Media and Personal Devices",
    text:
      "Only service-owned devices are used to take photos or video of children; personal phones are kept in lockers during work hours (National Model Code). " +
      "Photos are taken only for documenting learning and sharing with that child's family, and only where the family has given current consent. Families choose separately whether their child can appear in group photos seen by other families, on centre displays, and on our website or social media. " +
      "Photos are uploaded to the app, location data is stripped, and nothing is kept on device storage. Consent is reviewed yearly and can be withdrawn at any time.",
  },
];

export default function PolicyForm() {
  const [category, setCategory] = useState("");
  const [userInput, setUserInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<PolicySuggestion | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);

  async function handleGenerate() {
    if (!category.trim() || !userInput.trim()) {
      setError("Give the policy a category and describe your service's situation first.");
      return;
    }
    setLoading(true);
    setError(null);
    setDraft(null);
    setSavedId(null);
    try {
      const res = await fetch("/api/policy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, userInput }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Something went wrong");
      else setDraft(data);
    } catch {
      setError("Could not reach the server");
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    if (!draft) return;
    setSaving(true);
    const result = await savePolicy(category, userInput, draft);
    if ("error" in result) {
      setError(result.error);
    } else {
      setSavedId(result.id);
      setDraft(null);
      setCategory("");
      setUserInput("");
    }
    setSaving(false);
  }

  return (
    <div className="rounded-2xl border border-coral-light bg-white p-5 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="text-ink/70">Start from:</span>
        {STARTERS.map((st) => (
          <button
            key={st.label}
            type="button"
            onClick={() => {
              setCategory(st.category);
              setUserInput(st.text);
            }}
            className="rounded-full border border-coral-light px-3 py-1 font-semibold text-coral-dark hover:bg-coral-light"
          >
            {st.label}
          </button>
        ))}
        <span className="text-ink/70">then edit it to match how your centre really works.</span>
      </div>
      <div>
        <label htmlFor="category" className="block text-sm font-medium text-ink/70">
          Policy category
        </label>
        <input
          id="category"
          type="text"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          placeholder="e.g. Incident, Injury, Trauma and Illness"
          className={inputClass}
        />
      </div>
      <div className="mt-3">
        <label htmlFor="user_input" className="block text-sm font-medium text-ink/70">
          Describe your service&apos;s situation and approach
        </label>
        <textarea
          id="user_input"
          rows={5}
          value={userInput}
          onChange={(e) => setUserInput(e.target.value)}
          placeholder="e.g. We're a 40-place long day care centre. When a child is injured, the educator who witnessed it completes a paper incident form, the nominated supervisor is notified immediately, and families are told at pickup or by phone for anything serious..."
          className={inputClass}
        />
        <p className="mt-1 text-xs text-ink/70">
          The more specific you are about how things actually work at your service, the better the
          draft — and the more useful the gap-check below will be.
        </p>
      </div>

      {error && <p className={errorBannerClass}>{error}</p>}
      {savedId && <p className="mt-3 text-sm font-medium text-sage-dark">Saved — view it below.</p>}

      {!draft && (
        <button type="button" onClick={handleGenerate} disabled={loading} className={`mt-4 ${primaryButtonClass}`}>
          {loading ? "Drafting…" : "Draft policy"}
        </button>
      )}

      {draft && (
        <div className="mt-4">
          <h3 className="font-display text-lg font-semibold text-ink">{draft.title}</h3>
          {draft.purpose && (
            <p className="mt-2 text-sm text-ink/80">
              <span className="font-medium">Purpose:</span> {draft.purpose}
            </p>
          )}
          {draft.scope && (
            <p className="mt-2 text-sm text-ink/80">
              <span className="font-medium">Scope:</span> {draft.scope}
            </p>
          )}
          {draft.procedureSteps.length > 0 && (
            <>
              <p className="mt-3 text-sm font-medium text-ink/80">Procedure</p>
              <PolicySteps steps={draft.procedureSteps} />
            </>
          )}
          {Array.isArray(draft.relatedLegislation) && draft.relatedLegislation.length > 0 && (
            <p className="mt-3 text-xs text-ink/70">
              <span className="font-medium">Related legislation/areas:</span> {draft.relatedLegislation.join("; ")}
            </p>
          )}

          {draft.suggestedAdditions.length > 0 && (
            <div className="mt-4 rounded-xl bg-amber-light p-3">
              <p className="text-sm font-medium text-amber-dark">Worth considering — things your description didn&apos;t cover</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-sm text-amber-dark/90">
                {draft.suggestedAdditions.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-4 flex gap-3">
            <button type="button" onClick={handleSave} disabled={saving} className={primaryButtonClass}>
              {saving ? "Saving…" : "Save policy draft"}
            </button>
            <button type="button" onClick={() => setDraft(null)} className={secondaryButtonClass}>
              Discard
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
