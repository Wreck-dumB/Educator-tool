"use client";

import { useState, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { PolicySuggestion } from "@/lib/types/domain";
import { saveReviewedPolicy, type QipSuggestionInput } from "@/app/(app)/import/actions";
import { inputClass, primaryButtonClass, secondaryButtonClass, errorBannerClass } from "@/lib/ui";
import PolicySteps from "@/components/PolicySteps";

interface ReviewResult {
  filename: string;
  truncated: boolean;
  document_type_detected: string;
  quality_score: number;
  summary: string;
  strengths: string[];
  gaps: string[];
  nqs_alignment: string[];
  suggestions: string[];
  import_recommendation: "ready" | "minor_edits" | "major_rewrite";
}

interface RegenerateResponse {
  policy: PolicySuggestion;
  qipSuggestion: QipSuggestionInput | null;
}

const CATEGORIES = [
  { value: "policy", label: "Policy" },
  { value: "form", label: "Form / Template" },
  { value: "procedure", label: "Safe Work Procedure" },
  { value: "risk_assessment", label: "Risk Assessment" },
  { value: "other", label: "Other" },
];

const RECOMMENDATION_LABELS: Record<ReviewResult["import_recommendation"], { text: string; color: string }> = {
  ready: { text: "Ready to import", color: "text-sage-dark bg-sage-light" },
  minor_edits: { text: "Minor edits needed", color: "text-amber-dark bg-amber-light" },
  major_rewrite: { text: "Major rewrite needed", color: "text-coral-dark bg-coral-light" },
};

function QualityDots({ score }: { score: number }) {
  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: 10 }, (_, i) => (
        <span
          key={i}
          className={`h-2.5 w-2.5 rounded-full ${i < score ? "bg-coral" : "bg-coral-light"}`}
        />
      ))}
      <span className="ml-1.5 text-xs font-semibold text-ink/70">{score}/10</span>
    </div>
  );
}

export default function DocumentReviewForm({ canManage }: { canManage: boolean }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [category, setCategory] = useState("policy");
  const [result, setResult] = useState<ReviewResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  const [amendmentNotes, setAmendmentNotes] = useState("");
  // Default: only the changes the educator typed. Fixing every gap the review found rewrote whole policies.
  const [fixGapsToo, setFixGapsToo] = useState(false);
  const [regenerating, startRegenerating] = useTransition();
  const [regenError, setRegenError] = useState<string | null>(null);
  const [regenerated, setRegenerated] = useState<RegenerateResponse | null>(null);
  const [logToQip, setLogToQip] = useState(true);
  const [saving, setSaving] = useState(false);

  function handleFile(f: File | null) {
    if (!f) return;
    const ok = f.name.toLowerCase().endsWith(".pdf") || f.name.toLowerCase().endsWith(".docx");
    if (!ok) {
      setError("Only PDF and DOCX files are supported");
      return;
    }
    if (f.size > 20 * 1024 * 1024) {
      setError("File is too large (max 20 MB)");
      return;
    }
    setFile(f);
    setError(null);
    setResult(null);
    setRegenerated(null);
    setRegenError(null);
    setAmendmentNotes("");
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    handleFile(e.dataTransfer.files[0] ?? null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setError(null);
    setResult(null);
    setRegenerated(null);
    setRegenError(null);

    startTransition(async () => {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("category", category);

      try {
        const res = await fetch("/api/document-review", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? "Review failed");
          return;
        }
        setResult(data as ReviewResult);
      } catch {
        setError("Network error — please try again");
      }
    });
  }

  function handleRegenerate() {
    if (!file || !result) return;
    setRegenError(null);
    setRegenerated(null);

    startRegenerating(async () => {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("category", category);
      fd.append("amendmentNotes", amendmentNotes);
      fd.append("mode", fixGapsToo ? "fix_gaps" : "only_my_changes");
      fd.append(
        "priorReview",
        JSON.stringify({
          documentTypeDetected: result.document_type_detected,
          gaps: result.gaps,
          suggestions: result.suggestions,
          nqsAlignment: result.nqs_alignment,
        }),
      );

      try {
        const res = await fetch("/api/document-review/regenerate", { method: "POST", body: fd });
        const data = await res.json();
        if (!res.ok) {
          setRegenError(data.error ?? "Could not generate an updated policy");
          return;
        }
        setRegenerated(data as RegenerateResponse);
        setLogToQip(Boolean((data as RegenerateResponse).qipSuggestion));
      } catch {
        setRegenError("Network error — please try again");
      }
    });
  }

  async function handleSave() {
    if (!regenerated) return;
    setSaving(true);
    setRegenError(null);
    const saveResult = await saveReviewedPolicy(
      category,
      amendmentNotes,
      regenerated.policy,
      logToQip ? regenerated.qipSuggestion : null,
    );
    if ("error" in saveResult) {
      setRegenError(saveResult.error);
      setSaving(false);
      return;
    }
    router.push(`/policies/${saveResult.policyId}`);
  }

  const rec = result ? RECOMMENDATION_LABELS[result.import_recommendation] : null;

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Drop zone */}
        <div
          onDrop={handleDrop}
          onDragOver={(e) => e.preventDefault()}
          onClick={() => inputRef.current?.click()}
          className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-coral-light bg-white px-6 py-10 text-center transition-colors hover:border-coral hover:bg-coral-light/20"
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
          />
          <span className="text-3xl">📄</span>
          {file ? (
            <div>
              <p className="text-sm font-semibold text-ink">{file.name}</p>
              <p className="text-xs text-ink/70">{(file.size / 1024).toFixed(0)} KB — click to change</p>
            </div>
          ) : (
            <div>
              <p className="text-sm font-semibold text-ink">Drop a file here, or click to browse</p>
              <p className="text-xs text-ink/70 mt-0.5">PDF or DOCX, up to 20 MB</p>
            </div>
          )}
        </div>

        {/* Category */}
        <div>
          <label className="block text-sm font-medium text-ink/70">Document type</label>
          <select aria-label="Document type"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="mt-1 block w-full rounded-xl border border-coral-light bg-white px-3 py-2 text-sm text-ink shadow-sm focus:border-coral focus:outline-none focus:ring-1 focus:ring-coral"
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </div>

        {error && (
          <p className="rounded-xl bg-coral-light px-4 py-3 text-sm text-coral-dark">{error}</p>
        )}

        <button
          type="submit"
          disabled={!file || isPending}
          className="rounded-full bg-coral-dark px-6 py-2.5 text-sm font-semibold text-white hover:bg-coral-deep transition-colors disabled:opacity-50"
        >
          {isPending ? "Reviewing… this may take a moment" : "Review with AI"}
        </button>
      </form>

      {result && (
        <div className="space-y-5">
          {/* Header */}
          <div className="rounded-2xl border border-coral-light bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-ink/70">
                  {result.document_type_detected}
                </p>
                <p className="mt-0.5 text-sm text-ink/70">{result.filename}</p>
              </div>
              {rec && (
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${rec.color}`}>
                  {rec.text}
                </span>
              )}
            </div>
            <p className="mt-3 text-sm text-ink/80">{result.summary}</p>
            <div className="mt-3">
              <p className="mb-1.5 text-xs font-medium text-ink/70">Overall quality</p>
              <QualityDots score={result.quality_score} />
            </div>
            {result.truncated && (
              <p className="mt-3 text-xs text-amber-dark">
                ⚠ This document was very large, so only the earlier portion was analysed and there may be gaps not reflected above. For an unusually long manual, consider splitting it into its individual policies and reviewing each one separately.
              </p>
            )}
          </div>

          {/* Strengths */}
          {result.strengths.length > 0 && (
            <section className="rounded-2xl border border-coral-light bg-white p-5">
              <h3 className="font-display text-sm font-semibold text-ink">What&apos;s working well</h3>
              <ul className="mt-3 space-y-2">
                {result.strengths.map((s, i) => (
                  <li key={i} className="flex gap-2 text-sm text-ink/80">
                    <span className="mt-0.5 shrink-0 text-sage-dark">✓</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Gaps */}
          {result.gaps.length > 0 && (
            <section className="rounded-2xl border border-coral-light bg-white p-5">
              <h3 className="font-display text-sm font-semibold text-ink">Gaps &amp; issues</h3>
              <ul className="mt-3 space-y-2">
                {result.gaps.map((g, i) => (
                  <li key={i} className="flex gap-2 text-sm text-ink/80">
                    <span className="mt-0.5 shrink-0 text-coral-dark">•</span>
                    <span>{g}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* NQS alignment */}
          {result.nqs_alignment.length > 0 && (
            <section className="rounded-2xl border border-coral-light bg-white p-5">
              <h3 className="font-display text-sm font-semibold text-ink">NQS alignment</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {result.nqs_alignment.map((code, i) => (
                  <span
                    key={i}
                    className="rounded-full bg-sage-light px-3 py-1 text-xs font-medium text-sage-dark"
                  >
                    {code}
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* Suggestions */}
          {result.suggestions.length > 0 && (
            <section className="rounded-2xl border border-coral-light bg-white p-5">
              <h3 className="font-display text-sm font-semibold text-ink">Suggested improvements</h3>
              <ul className="mt-3 space-y-2">
                {result.suggestions.map((s, i) => (
                  <li key={i} className="flex gap-2 rounded-xl bg-sage-light px-3 py-2.5 text-sm text-ink/80">
                    <span className="shrink-0 font-bold text-sage-dark">{i + 1}.</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <p className="text-xs text-ink/70">
            AI-generated — use as a starting point for your professional review, not a replacement for it.
          </p>

          {canManage && (
            <section className="rounded-2xl border border-coral-light bg-white p-5">
              <h3 className="font-display text-sm font-semibold text-ink">Generate an updated policy</h3>
              <p className="mt-1 text-xs text-ink/70">
                Describe what you&apos;d like added or amended. DR. SparkPlay keeps your document&apos;s
                wording and changes only what you ask for (tick the box below to also fix the gaps above).
                Saving takes you to the full document, where you can keep changing the wording, print it or
                download it as an editable Word file.
              </p>
              <textarea
                rows={3}
                value={amendmentNotes}
                onChange={(e) => setAmendmentNotes(e.target.value)}
                placeholder="e.g. Add a step for notifying the nominated supervisor within 24 hours, and reference our new incident register."
                className={inputClass}
              />
              <label className="mt-2 flex items-start gap-2 text-xs text-ink/80">
                <input type="checkbox" checked={fixGapsToo} onChange={(e) => setFixGapsToo(e.target.checked)} className="mt-0.5" />
                <span>
                  Also fix the gaps the review found. <span className="text-ink/70">Leave unticked to keep your policy as it is apart from the changes you describe.</span>
                </span>
              </label>

              {regenError && <p className={errorBannerClass}>{regenError}</p>}

              {!regenerated && (
                <button
                  type="button"
                  onClick={handleRegenerate}
                  disabled={regenerating}
                  className={`mt-3 ${primaryButtonClass}`}
                >
                  {regenerating ? "Drafting updated policy…" : "Generate updated policy"}
                </button>
              )}

              {regenerated && (
                <div className="mt-4">
                  <h4 className="font-display text-base font-semibold text-ink">{regenerated.policy.title}</h4>
                  {regenerated.policy.purpose && (
                    <p className="mt-2 text-sm text-ink/80">
                      <span className="font-medium">Purpose:</span> {regenerated.policy.purpose}
                    </p>
                  )}
                  {regenerated.policy.scope && (
                    <p className="mt-2 text-sm text-ink/80">
                      <span className="font-medium">Scope:</span> {regenerated.policy.scope}
                    </p>
                  )}
                  {regenerated.policy.procedureSteps.length > 0 && (
                    <>
                      <p className="mt-3 text-sm font-medium text-ink/80">Procedure</p>
                      <PolicySteps steps={regenerated.policy.procedureSteps} />
                    </>
                  )}
                  {regenerated.policy.relatedLegislation.length > 0 && (
                    <p className="mt-3 text-xs text-ink/70">
                      <span className="font-medium">Related legislation/areas:</span>{" "}
                      {regenerated.policy.relatedLegislation.join("; ")}
                    </p>
                  )}
                  {regenerated.policy.suggestedAdditions.length > 0 && (
                    <div className="mt-4 rounded-xl bg-amber-light p-3">
                      <p className="text-sm font-medium text-amber-dark">Still worth considering</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-sm text-amber-dark/90">
                        {regenerated.policy.suggestedAdditions.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {regenerated.qipSuggestion && (
                    <label className="mt-4 flex items-start gap-2 rounded-xl bg-sage-light p-3 text-sm text-sage-dark">
                      <input
                        type="checkbox"
                        checked={logToQip}
                        onChange={(e) => setLogToQip(e.target.checked)}
                        className="mt-0.5"
                      />
                      <span>
                        Also log this as a QIP improvement item (Quality Area {regenerated.qipSuggestion.qualityAreaNumber}
                        {regenerated.qipSuggestion.standardCode ? ` · Standard ${regenerated.qipSuggestion.standardCode}` : ""})
                        <br />
                        <span className="text-xs text-sage-dark/80">{regenerated.qipSuggestion.description}</span>
                      </span>
                    </label>
                  )}

                  <div className="mt-4 flex gap-3">
                    <button type="button" onClick={handleSave} disabled={saving} className={primaryButtonClass}>
                      {saving ? "Saving…" : "Save & open full document"}
                    </button>
                    <button type="button" onClick={() => setRegenerated(null)} className={secondaryButtonClass}>
                      Discard
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
