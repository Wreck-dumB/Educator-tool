"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import type { EylfOutcome, Material, ChildProfile, ActivitySuggestion, DevelopmentalMilestone } from "@/lib/types/domain";
import type { GenerationMode } from "@/lib/types/database.types";
import { saveActivity } from "./save";
import ReadyMadeMatches from "./ReadyMadeMatches";
import {
  getMaterialIcon,
  getEnergyIcon,
  getGroupIcon,
  getEnergyBadgeClass,
  getMilestoneDomainIcon,
} from "@/lib/icons";
import { detectPrintTemplate, buildWorksheetUrl } from "@/lib/utils/printable";

const inputClass =
  "mt-1 block w-full rounded-xl border border-coral-light bg-white px-3 py-2 shadow-sm focus:border-coral focus:outline-none focus:ring-1 focus:ring-coral";

const AGE_BRACKET_SUGGESTIONS = [
  "Babies (0-12 months)",
  "Toddlers (1-2 years)",
  "Toddlers (2-3 years)",
  "Preschool (3-4 years)",
  "Preschool (4-5 years)",
  "Kindergarten / school age (5+ years)",
  "Mixed age group",
];

interface Props {
  outcomes: EylfOutcome[];
  materials: Material[];
  childProfiles: ChildProfile[];
  milestones: DevelopmentalMilestone[];
  defaultOutcomeCode?: string;
}

type SaveState = "idle" | "saving" | "saved" | "error";

export default function GenerateForm({ outcomes, materials, childProfiles, milestones, defaultOutcomeCode }: Props) {
  const [selectedMaterials, setSelectedMaterials] = useState<Set<string>>(new Set());
  const [adhocMaterials, setAdhocMaterials] = useState("");
  const [timeMinutes, setTimeMinutes] = useState<number | "">("");
  const [groupSize, setGroupSize] = useState("");
  const [energyLevel, setEnergyLevel] = useState("");
  const [selectedOutcomes, setSelectedOutcomes] = useState<Set<string>>(
    () => new Set(defaultOutcomeCode ? [defaultOutcomeCode] : [])
  );
  const [childId, setChildId] = useState("");
  const [childQuery, setChildQuery] = useState("");
  const [focusInterest, setFocusInterest] = useState("");
  const [teachingPurpose, setTeachingPurpose] = useState("");
  const [additionalNeeds, setAdditionalNeeds] = useState("");
  const [targetAgeBracket, setTargetAgeBracket] = useState("");
  const [ageBracketFocused, setAgeBracketFocused] = useState(false);
  const [targetMilestone, setTargetMilestone] = useState("");
  const [milestoneFocused, setMilestoneFocused] = useState(false);
  const [ideaDescription, setIdeaDescription] = useState("");
  const [showIdeaModal, setShowIdeaModal] = useState(false);
  const [printNames, setPrintNames] = useState("");

  const selectedChild = childProfiles.find((c) => c.id === childId);
  const childMatches =
    !childId && childQuery.trim()
      ? childProfiles.filter((c) => c.first_name.toLowerCase().includes(childQuery.trim().toLowerCase()))
      : [];
  const ageBracketMatches = ageBracketFocused
    ? AGE_BRACKET_SUGGESTIONS.filter((b) => b.toLowerCase().includes(targetAgeBracket.trim().toLowerCase()))
    : [];
  const milestoneMatches = milestoneFocused
    ? milestones
        .filter((m) => m.milestone_text.toLowerCase().includes(targetMilestone.trim().toLowerCase()))
        .slice(0, 8)
    : [];

  function selectChild(child: ChildProfile) {
    setChildId(child.id);
    setChildQuery("");
    setFocusInterest(child.current_interests ?? "");
    setAdditionalNeeds(child.additional_needs ?? "");
  }

  function clearChild() {
    setChildId("");
    setChildQuery("");
  }

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<ActivitySuggestion[]>([]);
  const [mode, setMode] = useState<GenerationMode>("surprise_me");
  const [saveStates, setSaveStates] = useState<Record<number, SaveState>>({});
  const [savedIds, setSavedIds] = useState<Record<number, string>>({});
  const [count, setCount] = useState(5);
  const [quickList, setQuickList] = useState<Set<number>>(new Set());
  const [savingAll, setSavingAll] = useState(false);
  const [outcomeDropdownOpen, setOutcomeDropdownOpen] = useState(false);
  const outcomeDropdownRef = useRef<HTMLDivElement>(null);

  const outcomeGroups = outcomes.reduce<Record<number, { title: string; items: EylfOutcome[] }>>((acc, o) => {
    if (!acc[o.outcome_number]) acc[o.outcome_number] = { title: o.outcome_title, items: [] };
    acc[o.outcome_number].items.push(o);
    return acc;
  }, {});

  function toggleOutcome(code: string) {
    setSelectedOutcomes((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  function toggleQuickList(index: number) {
    setQuickList((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (outcomeDropdownRef.current && !outcomeDropdownRef.current.contains(e.target as Node)) {
        setOutcomeDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function generate(surpriseMe: boolean) {
    setLoading(true);
    setError(null);
    setSuggestions([]);
    setSaveStates({});
    setSavedIds({});
    setQuickList(new Set());

    const adhoc = adhocMaterials
      .split(",")
      .map((m) => m.trim())
      .filter(Boolean);
    const allMaterials = [...selectedMaterials, ...adhoc];
    const trimmedInterest = focusInterest.trim();
    const trimmedPurpose = teachingPurpose.trim();
    const trimmedNeeds = additionalNeeds.trim();

    let generationMode: GenerationMode = "surprise_me";
    if (allMaterials.length > 0) generationMode = "materials";
    else if (selectedOutcomes.size > 0) generationMode = "outcome";
    else if (trimmedPurpose || trimmedInterest) generationMode = "interest";
    else if (timeMinutes) generationMode = "time";
    else if (surpriseMe) generationMode = "surprise_me";
    setMode(generationMode);

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: generationMode,
          surpriseMe,
          materials: allMaterials,
          timeMinutes: timeMinutes || undefined,
          groupSize: groupSize || undefined,
          energyLevel: energyLevel || undefined,
          targetOutcomeCodes: [...selectedOutcomes],
          childInterest: trimmedInterest || undefined,
          teachingPurpose: trimmedPurpose || undefined,
          childId: childId || undefined,
          additionalNeeds: trimmedNeeds || undefined,
          targetAgeBracket: targetAgeBracket.trim() || undefined,
          targetMilestone: targetMilestone.trim() || undefined,
          ideaDescription: ideaDescription.trim() || undefined,
          count,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 429) {
          setError(data.error ?? "You've hit the generation limit — please wait a few minutes and try again.");
        } else if (res.status === 502) {
          setError("Activity generation is temporarily unavailable — please try again in a moment.");
        } else {
          setError(data.error ?? "Something went wrong — please try again.");
        }
      } else {
        setSuggestions(data.activities ?? []);
      }
    } catch {
      setError("Could not reach the server — check your internet connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  function closeIdeaModal() {
    setShowIdeaModal(false);
    setIdeaDescription("");
  }

  async function buildFromIdea() {
    setShowIdeaModal(false);
    await generate(false);
    setIdeaDescription("");
  }

  async function handleSave(suggestion: ActivitySuggestion, index: number) {
    setSaveStates((prev) => ({ ...prev, [index]: "saving" }));
    const result = await saveActivity(suggestion, mode);
    if ("error" in result) {
      setSaveStates((prev) => ({ ...prev, [index]: "error" }));
    } else {
      setSaveStates((prev) => ({ ...prev, [index]: "saved" }));
      setSavedIds((prev) => ({ ...prev, [index]: result.id }));
    }
  }

  async function handleSaveAll() {
    setSavingAll(true);
    const indices = [...quickList].filter((i) => saveStates[i] !== "saved" && saveStates[i] !== "saving");
    await Promise.all(indices.map((i) => handleSave(suggestions[i], i)));
    setSavingAll(false);
  }

  return (
    <div>
      {/* ── Community library nudge ──────────────────────────────────────── */}
      <div className="mb-4 flex items-center justify-between rounded-2xl border border-coral-light bg-white p-4">
        <div>
          <p className="text-sm font-medium text-ink">🔍 Check the Community Library first</p>
          <p className="text-xs text-ink/70">Something already shared and approved might fit — no wait, no credit used.</p>
        </div>
        <Link
          href="/library"
          className="shrink-0 rounded-full border border-coral-light px-4 py-2 text-sm font-medium text-coral-dark hover:bg-coral-light"
        >
          Browse library →
        </Link>
      </div>

      {/* ── Already have an idea? ────────────────────────────────────────── */}
      <button
        type="button"
        onClick={() => setShowIdeaModal(true)}
        className="mb-4 flex w-full items-center justify-between rounded-2xl border border-sage-light bg-sage-light/20 p-4 text-left transition-colors hover:bg-sage-light/30"
      >
        <div>
          <p className="text-sm font-medium text-sage-dark">💡 Already have an activity in mind?</p>
          <p className="text-xs text-ink/70">Describe it and we&apos;ll build it out — steps, materials, EYLF links, and the right printable sheet.</p>
        </div>
        <span className="shrink-0 rounded-full border border-sage px-4 py-2 text-sm font-medium text-sage-dark">
          Build from my idea →
        </span>
      </button>

      {showIdeaModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={closeIdeaModal}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-display text-lg font-semibold text-sage-dark">Already have an activity in mind?</h2>
            <p className="mt-0.5 text-xs text-ink/70">
              Describe it and we&apos;ll build it out — steps, materials, EYLF links, and the right printable sheet.
            </p>
            <textarea
              autoFocus
              value={ideaDescription}
              onChange={(e) => setIdeaDescription(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="e.g. Torn Paper Colour Collage — 'This Is Me' · mindful breathing circle · name writing practice with sand trays"
              className="mt-3 w-full resize-none rounded-xl border border-sage-light bg-white px-3 py-2.5 text-sm text-ink placeholder-ink/30 focus:border-sage focus:outline-none focus:ring-1 focus:ring-sage"
            />
            <ReadyMadeMatches text={ideaDescription} />
            <div className="mt-4 flex justify-end gap-3">
              <button
                type="button"
                onClick={closeIdeaModal}
                className="rounded-full px-4 py-2 text-sm font-medium text-ink/70 hover:bg-cream-dark"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={buildFromIdea}
                disabled={loading || !ideaDescription.trim()}
                className="rounded-full bg-sage-dark px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-sage-deep disabled:opacity-50"
              >
                {loading ? "Building…" : "Build this activity"}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-coral-light bg-white p-5 shadow-sm">
        <h2 className="font-display text-lg font-semibold text-coral-dark">What do you have?</h2>

        {materials.length > 0 && (
          <div className="mt-3">
            <label htmlFor="saved-materials" className="block text-sm font-medium text-ink/70">
              Saved materials
            </label>
            <select
              id="saved-materials"
              multiple
              size={Math.min(materials.length, 7)}
              value={Array.from(selectedMaterials)}
              onChange={(e) => {
                setSelectedMaterials(
                  new Set(Array.from(e.target.selectedOptions).map((o) => o.value))
                );
              }}
              className="mt-2 w-full rounded-xl border border-ink/20 bg-white px-3 py-2 text-sm text-ink focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
            >
              {materials.map((m) => (
                <option key={m.id} value={m.name}>
                  {getMaterialIcon(m.name)} {m.name}{m.quantity != null ? ` ×${m.quantity}${m.unit ? " " + m.unit : ""}` : ""}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-ink/70">
              {selectedMaterials.size > 0
                ? `${selectedMaterials.size} selected`
                : "Tap to select · hold Ctrl / ⌘ for multiple"}
            </p>
          </div>
        )}

        <div className="mt-3">
          <label htmlFor="adhoc" className="block text-sm font-medium text-ink/70">
            Other materials (comma separated)
          </label>
          <input
            id="adhoc"
            type="text"
            value={adhocMaterials}
            onChange={(e) => setAdhocMaterials(e.target.value)}
            placeholder="cardboard boxes, fabric scraps"
            className={inputClass}
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="time" className="block text-sm font-medium text-ink/70">
              Time available (minutes)
            </label>
            <input
              id="time"
              type="number"
              min={1}
              max={240}
              value={timeMinutes}
              onChange={(e) => setTimeMinutes(e.target.value ? Number(e.target.value) : "")}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="group" className="block text-sm font-medium text-ink/70">
              Group size
            </label>
            <select
              id="group"
              value={groupSize}
              onChange={(e) => setGroupSize(e.target.value)}
              className={inputClass}
            >
              <option value="">Any</option>
              <option value="solo">Solo</option>
              <option value="small_group">Small group</option>
              <option value="whole_group">Whole group</option>
            </select>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="energy" className="block text-sm font-medium text-ink/70">
              Energy level
            </label>
            <select
              id="energy"
              value={energyLevel}
              onChange={(e) => setEnergyLevel(e.target.value)}
              className={inputClass}
            >
              <option value="">Any</option>
              <option value="calm">Calm</option>
              <option value="moderate">Moderate</option>
              <option value="high">High energy</option>
            </select>
          </div>
          {childProfiles.length > 0 && (
            <div className="relative">
              <label htmlFor="child_search" className="block text-sm font-medium text-ink/70">
                Focus child
              </label>
              {selectedChild ? (
                <div className="mt-1 flex items-center justify-between rounded-xl border border-coral bg-coral-light px-3 py-2">
                  <span className="text-sm font-medium text-coral-dark">
                    🧒 {selectedChild.first_name}
                  </span>
                  <button
                    type="button"
                    onClick={clearChild}
                    className="text-xs font-medium text-coral-dark hover:underline"
                  >
                    Clear
                  </button>
                </div>
              ) : (
                <>
                  <input
                    id="child_search"
                    type="text"
                    value={childQuery}
                    onChange={(e) => setChildQuery(e.target.value)}
                    placeholder="Search by name…"
                    className={inputClass}
                    autoComplete="off"
                  />
                  {childMatches.length > 0 && (
                    <ul className="absolute z-10 mt-1 w-full rounded-xl border border-coral-light bg-white py-1 shadow-md">
                      {childMatches.map((c) => (
                        <li key={c.id}>
                          <button
                            type="button"
                            onClick={() => selectChild(c)}
                            className="block w-full px-3 py-1.5 text-left text-sm text-ink hover:bg-coral-light/40"
                          >
                            🧒 {c.first_name}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
              <p className="mt-1 text-xs text-ink/70">
                Pulls their saved interest plus recent observations into the generation.
              </p>
            </div>
          )}
        </div>

        <div className="mt-4">
          <label htmlFor="focus_interest" className="block text-sm font-medium text-ink/70">
            Focus interest (optional)
          </label>
          <input
            id="focus_interest"
            type="text"
            value={focusInterest}
            onChange={(e) => setFocusInterest(e.target.value)}
            placeholder="e.g. dinosaurs, space, trucks, dragons"
            className={inputClass}
          />
          <p className="mt-1 text-xs text-ink/70">
            Selecting a focus child above fills this in from their saved interests — feel free to
            type your own topic instead, whether or not a child is selected.
          </p>
        </div>

        <div className="mt-4">
          <label htmlFor="teaching_purpose" className="block text-sm font-medium text-ink/70">
            Teaching purpose / subject (optional)
          </label>
          <input
            id="teaching_purpose"
            type="text"
            value={teachingPurpose}
            onChange={(e) => setTeachingPurpose(e.target.value)}
            placeholder="e.g. counting to 10, colour recognition, letter sounds, sharing & turn-taking"
            className={inputClass}
          />
          <p className="mt-1 text-xs text-ink/70">
            What you want the child to learn or practise — every activity will be built to genuinely teach this,
            not just touch on it. Different from focus interest below, which is what they already like.
          </p>
          <ReadyMadeMatches text={teachingPurpose} />
        </div>

        <div className="mt-4">
          <label htmlFor="additional_needs_field" className="block text-sm font-medium text-ink/70">
            Additional needs (optional)
          </label>
          <textarea
            id="additional_needs_field"
            rows={2}
            value={additionalNeeds}
            onChange={(e) => setAdditionalNeeds(e.target.value)}
            placeholder="e.g. uses a wheelchair, sensory sensitivity to loud noise, recent family change at home"
            className={inputClass}
          />
          <p className="mt-1 text-xs text-ink/70">
            Any physical, emotional, disability, neurodiversity, family, environmental, or legal
            needs/constraints to help the activity adapt respectfully. Selecting a focus child
            fills this in from their saved profile, but you can type your own regardless.
          </p>
        </div>

        <div className="relative mt-4">
          <label htmlFor="age_bracket" className="block text-sm font-medium text-ink/70">
            Target age bracket (optional)
          </label>
          <input
            id="age_bracket"
            type="text"
            value={targetAgeBracket}
            onChange={(e) => setTargetAgeBracket(e.target.value)}
            onFocus={() => setAgeBracketFocused(true)}
            onBlur={() => setAgeBracketFocused(false)}
            placeholder="Search or type, e.g. Toddlers (2-3 years)"
            className={inputClass}
            autoComplete="off"
          />
          {ageBracketMatches.length > 0 && (
            <ul className="absolute z-10 mt-1 w-full rounded-xl border border-coral-light bg-white py-1 shadow-md">
              {ageBracketMatches.map((bracket) => (
                <li key={bracket}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setTargetAgeBracket(bracket);
                      setAgeBracketFocused(false);
                    }}
                    className="block w-full px-3 py-1.5 text-left text-sm text-ink hover:bg-coral-light/40"
                  >
                    {bracket}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-1 text-xs text-ink/70">
            Pick a common bracket or type your own — keeps the activity&apos;s age-appropriateness
            on target even without a specific focus child selected.
          </p>
        </div>

        <div className="relative mt-4">
          <label htmlFor="milestone_search" className="block text-sm font-medium text-ink/70">
            Target developmental milestone (optional)
          </label>
          <input
            id="milestone_search"
            type="text"
            value={targetMilestone}
            onChange={(e) => setTargetMilestone(e.target.value)}
            onFocus={() => setMilestoneFocused(true)}
            onBlur={() => setMilestoneFocused(false)}
            placeholder="Search, e.g. hops, pincer grasp, two-word sentences"
            className={inputClass}
            autoComplete="off"
          />
          {milestoneMatches.length > 0 && (
            <ul className="absolute z-10 mt-1 w-full rounded-xl border border-coral-light bg-white py-1 shadow-md">
              {milestoneMatches.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setTargetMilestone(m.milestone_text);
                      setMilestoneFocused(false);
                    }}
                    className="block w-full px-3 py-1.5 text-left text-sm text-ink hover:bg-coral-light/40"
                  >
                    <span className="text-xs text-ink/70">
                      {getMilestoneDomainIcon(m.domain)} {m.age_band}
                    </span>{" "}
                    {m.milestone_text}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-1 text-xs text-ink/70">
            Search the{" "}
            <Link href="/milestones" className="underline">
              developmental milestones
            </Link>{" "}
            list to build an activity around a specific skill a child is working towards.
          </p>
        </div>

        {outcomes.length > 0 && (
          <div className="relative mt-4" ref={outcomeDropdownRef}>
            <p className="text-sm font-medium text-ink/70">Target EYLF outcomes (optional)</p>
            <button
              type="button"
              onClick={() => setOutcomeDropdownOpen((o) => !o)}
              className="mt-1 flex w-full items-center justify-between rounded-xl border border-coral-light bg-white px-3 py-2 text-sm shadow-sm hover:border-coral focus:outline-none focus:ring-1 focus:ring-coral"
            >
              <span className={selectedOutcomes.size > 0 ? "font-medium text-coral-dark" : "text-ink/70"}>
                {selectedOutcomes.size > 0
                  ? `${selectedOutcomes.size} outcome${selectedOutcomes.size !== 1 ? "s" : ""} selected`
                  : "Select outcomes…"}
              </span>
              <div className="flex items-center gap-2">
                {selectedOutcomes.size > 0 && (
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={(e) => { e.stopPropagation(); setSelectedOutcomes(new Set()); }}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.stopPropagation(); setSelectedOutcomes(new Set()); } }}
                    className="rounded-full bg-coral-light px-2 py-0.5 text-xs text-coral-dark hover:bg-coral hover:text-white"
                  >
                    Clear
                  </span>
                )}
                <svg
                  className={`h-4 w-4 text-ink/70 transition-transform ${outcomeDropdownOpen ? "rotate-180" : ""}`}
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </button>

            {outcomeDropdownOpen && (
              <div className="absolute z-20 mt-1 max-h-80 w-full overflow-y-auto rounded-xl border border-coral-light bg-white shadow-lg">
                {Object.entries(outcomeGroups).map(([num, group]) => (
                  <div key={num}>
                    <p className="sticky top-0 bg-cream px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink/70">
                      Outcome {num}: {group.title}
                    </p>
                    {group.items.map((o) => (
                      <label
                        key={o.id}
                        className="flex cursor-pointer items-start gap-3 px-3 py-2 hover:bg-coral-light/30"
                      >
                        <input
                          type="checkbox"
                          checked={selectedOutcomes.has(o.code)}
                          onChange={() => toggleOutcome(o.code)}
                          className="mt-0.5 h-4 w-4 shrink-0 accent-coral"
                        />
                        <span>
                          <span className="text-xs font-semibold text-coral-dark">{o.code}</span>
                          <span className="ml-1.5 text-xs text-ink/70">{o.sub_outcome_text}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                ))}
              </div>
            )}

            {selectedOutcomes.size > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[...selectedOutcomes].map((code) => (
                  <span
                    key={code}
                    className="inline-flex items-center gap-1 rounded-full bg-coral-light px-2 py-0.5 text-xs font-medium text-coral-dark"
                  >
                    {code}
                    <button
                      type="button"
                      onClick={() => toggleOutcome(code)}
                      className="leading-none hover:text-coral"
                      aria-label={`Remove ${code}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="mt-4 flex items-center gap-3">
          <label className="text-sm font-medium text-ink/70">How many ideas?</label>
          <div className="flex gap-1.5">
            {[3, 5, 7, 10].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setCount(n)}
                className={`rounded-full px-3 py-1 text-sm font-medium transition-colors ${
                  count === n
                    ? "bg-coral-dark text-white"
                    : "border border-coral-light/60 text-ink/70 hover:bg-coral-light/40"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={() => generate(false)}
            disabled={loading}
            className="rounded-full bg-coral-dark px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-coral-deep disabled:opacity-50"
          >
            {loading ? "Generating…" : "Generate"}
          </button>
          <button
            type="button"
            onClick={() => generate(true)}
            disabled={loading}
            className="rounded-full border-2 border-sage px-5 py-2.5 text-sm font-semibold text-sage-dark transition-colors hover:bg-sage-light disabled:opacity-50"
          >
            ✨ Surprise me
          </button>
        </div>
      </div>

      {error && (
        <p className="mt-4 rounded-xl bg-coral-light px-3 py-2 text-sm text-coral-dark">{error}</p>
      )}

      {suggestions.length > 0 && quickList.size > 0 && (
        <div className="mt-6 rounded-2xl border border-sage bg-sage-light p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-sage-dark">Quick list ({quickList.size})</p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleSaveAll}
                disabled={savingAll || [...quickList].every((i) => saveStates[i] === "saved")}
                className="rounded-full bg-sage-dark px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-sage-deep disabled:opacity-50"
              >
                {savingAll ? "Saving…" : "Save all to library"}
              </button>
              <button
                type="button"
                onClick={() => setQuickList(new Set())}
                className="text-xs text-sage-dark hover:text-sage-dark"
              >
                Clear
              </button>
            </div>
          </div>
          <ul className="mt-2 space-y-1">
            {[...quickList].sort((a, b) => a - b).map((i) => (
              <li key={i} className="flex items-center gap-2 text-sm text-sage-dark">
                <span className="text-xs text-sage-dark/50">{i + 1}.</span>
                {suggestions[i]?.title}
                {saveStates[i] === "saved" && <span className="text-xs text-sage-dark/70">✓ saved</span>}
                {saveStates[i] === "saving" && <span className="text-xs text-sage-dark/50">saving…</span>}
                {saveStates[i] === "error" && <span className="text-xs text-coral-dark">couldn&apos;t save</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {suggestions.length > 0 && (
        <div className="mt-6 space-y-4">
          <div className="rounded-2xl border border-coral-light bg-white p-4 shadow-sm">
            <label htmlFor="print-names" className="block text-sm font-medium text-ink/70">
              Child name(s) to print <span className="text-ink/70">(optional — not tied to enrolled profiles)</span>
            </label>
            <input
              id="print-names"
              type="text"
              value={printNames}
              onChange={(e) => setPrintNames(e.target.value)}
              placeholder="e.g. Mia, Jack, Priya"
              className={inputClass}
            />
            <p className="mt-1 text-xs text-ink/70">
              Separate multiple names with commas — each &quot;Print sheet&quot; button below will print one sheet per name.
            </p>
          </div>
          {suggestions.map((s, i) => (
            <div key={i} className="rounded-2xl border border-coral-light bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display text-lg font-semibold text-ink">{s.title}</h3>
                <button
                  type="button"
                  onClick={() => toggleQuickList(i)}
                  title={quickList.has(i) ? "Remove from quick list" : "Add to quick list"}
                  className={`mt-0.5 shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                    quickList.has(i)
                      ? "bg-sage-dark text-white hover:bg-sage-deep"
                      : "border border-sage-light text-sage-dark hover:bg-sage-light"
                  }`}
                >
                  {quickList.has(i) ? "★ Listed" : "☆ Quick list"}
                </button>
              </div>
              <p className="mt-1 text-sm text-ink/70">{s.summary}</p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {s.energyLevel && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${getEnergyBadgeClass(s.energyLevel)}`}
                  >
                    {getEnergyIcon(s.energyLevel)} {s.energyLevel} energy
                  </span>
                )}
                {s.groupSizeFit && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-cream-dark px-2.5 py-1 text-xs font-medium text-ink/70">
                    {getGroupIcon(s.groupSizeFit)} {s.groupSizeFit.replace("_", " ")}
                  </span>
                )}
                {s.durationMinutes && <span className="text-xs text-ink/70">{s.durationMinutes} min</span>}
                {s.ageRange && <span className="text-xs text-ink/70">&middot; {s.ageRange}</span>}
              </div>

              {s.steps.length > 0 && (
                <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-ink/80">
                  {s.steps.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              )}

              {s.materialsUsed.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-ink/70">
                  <span className="font-medium">Materials:</span>
                  {s.materialsUsed.map((m, idx) => (
                    <span key={idx} className="inline-flex items-center gap-1">
                      <span aria-hidden>{getMaterialIcon(m)}</span>
                      {m}
                    </span>
                  ))}
                </div>
              )}

              {s.reflectionPrompts.length > 0 && (
                <div className="mt-3 rounded-xl bg-amber-light p-3">
                  <p className="text-sm font-medium text-amber-dark">Reflection prompts</p>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-amber-dark/90">
                    {s.reflectionPrompts.map((p, idx) => (
                      <li key={idx}>{p}</li>
                    ))}
                  </ul>
                </div>
              )}

              {s.eylfCodes.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {s.eylfCodes.map((code) => (
                    <span
                      key={code}
                      className="rounded-full bg-sage-light px-2 py-0.5 text-xs font-medium text-sage-dark"
                    >
                      EYLF {code}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-3">
                {saveStates[i] === "saved" ? (
                  <Link
                    href={`/activities/${savedIds[i]}`}
                    className="text-sm font-medium text-sage-dark hover:underline"
                  >
                    Saved &mdash; view & log an observation
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSave(s, i)}
                    disabled={saveStates[i] === "saving"}
                    className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-ink/80 disabled:opacity-50"
                  >
                    {saveStates[i] === "saving" ? "Saving…" : "Save to library"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const tpl =
                      (s.suggestedTemplate as Parameters<typeof buildWorksheetUrl>[0] | null) ??
                      detectPrintTemplate({
                        generation_mode: mode,
                        materials_used: s.materialsUsed,
                        title: s.title,
                        steps: s.steps,
                      });
                    const url = buildWorksheetUrl(tpl, {
                      title: s.title,
                      summary: s.summary,
                      materials_used: s.materialsUsed,
                      steps: s.steps,
                      eylf_codes: s.eylfCodes,
                      duration_minutes: s.durationMinutes,
                      age_range: s.ageRange,
                      group_size_fit: s.groupSizeFit,
                      card_items: s.cardItems,
                      card_pairs: s.cardPairs,
                      image_subject: s.imageSubject,
                      clipart_id: s.clipartId,
                      letter_text: s.letterText,
                      matching_left: s.matchingLeft,
                      matching_right: s.matchingRight,
                      counting_groups: s.countingGroups,
                    }, printNames.trim() || selectedChild?.first_name || undefined);
                    window.open(url, "_blank");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-coral-light px-4 py-2 text-sm font-medium text-coral-dark transition-colors hover:bg-coral-light"
                >
                  🖨 Print sheet
                </button>
                {saveStates[i] === "error" && (
                  <span className="text-sm text-coral-dark">Could not save, try again.</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
