"use client";

import { useState } from "react";
import type { RecipeSuggestion, Material } from "@/lib/types/domain";
import { inputClass, primaryButtonClass, secondaryButtonClass, errorBannerClass } from "@/lib/ui";
import { saveRecipe } from "./actions";

type AllergyKid = { name: string; restrictions: string };

function buildAvoidString(kids: AllergyKid[]) {
  return kids.map((k) => `${k.name}: ${k.restrictions}`).join("; ");
}

export default function RecipeGeneratorForm({
  foodMaterials,
  allergyKids,
  attendanceBasis,
}: {
  foodMaterials: Material[];
  allergyKids: AllergyKid[];
  attendanceBasis: "signed-in" | "all-enrolled";
}) {
  const [userInput, setUserInput] = useState("");
  const [selectedIngredients, setSelectedIngredients] = useState<Set<string>>(new Set());
  const [avoid, setAvoid] = useState(() => buildAvoidString(allergyKids));
  const [servings, setServings] = useState<number | "">("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<RecipeSuggestion[]>([]);
  const [savedTitles, setSavedTitles] = useState<Set<string>>(new Set());
  const [count, setCount] = useState(5);
  const [quickList, setQuickList] = useState<Set<number>>(new Set());

  function toggleQuickList(index: number) {
    setQuickList((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  function toggleIngredient(name: string) {
    setSelectedIngredients((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  async function handleGenerate() {
    if (!userInput.trim()) {
      setError("Describe what you need first — e.g. morning tea for 10 toddlers.");
      return;
    }
    setLoading(true);
    setError(null);
    setSuggestions([]);
    setQuickList(new Set());
    try {
      const res = await fetch("/api/recipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userInput,
          ingredientsOnHand: Array.from(selectedIngredients),
          avoid: avoid.trim() || undefined,
          servings: servings || undefined,
          count,
        }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Something went wrong");
      else setSuggestions(data.recipes);
    } catch {
      setError("Could not reach the server");
    } finally {
      setLoading(false);
    }
  }

  async function handleSave(recipe: RecipeSuggestion) {
    const result = await saveRecipe(userInput, recipe);
    if ("error" in result) setError(result.error);
    else setSavedTitles((prev) => new Set(prev).add(recipe.title));
  }

  return (
    <div className="rounded-2xl border border-coral-light bg-white p-5 shadow-sm">

      {/* Allergy summary banner */}
      {allergyKids.length > 0 && (
        <div className="mb-4 rounded-xl border border-coral bg-coral-light/30 p-3">
          <p className="text-xs font-semibold text-coral-dark">
            {attendanceBasis === "signed-in"
              ? `${allergyKids.length} child${allergyKids.length === 1 ? "" : "ren"} signed in today with dietary requirements`
              : `${allergyKids.length} enrolled child${allergyKids.length === 1 ? "" : "ren"} with dietary requirements`}
            {" "}— already applied below.
          </p>
          <ul className="mt-1.5 space-y-0.5">
            {allergyKids.map((k) => (
              <li key={k.name} className="flex items-baseline gap-1.5 text-xs">
                <span className="font-semibold text-coral-dark">{k.name}:</span>
                <span className="text-ink/70">{k.restrictions}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-[11px] text-ink/70">
            Recipes will avoid these allergens or provide substitutions. Always verify against the child&apos;s actual enrolment record.
          </p>
        </div>
      )}

      <label className="block text-sm font-medium text-ink/70">What do you need?</label>
      <textarea aria-label="What do you need?"
        rows={3}
        value={userInput}
        onChange={(e) => setUserInput(e.target.value)}
        placeholder="e.g. A simple morning tea for 10 toddlers, no cooking required, ready in 10 minutes"
        className={inputClass}
      />

      {foodMaterials.length > 0 && (
        <div className="mt-3">
          <p className="text-sm font-medium text-ink/70">Use what&apos;s on hand (optional)</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {foodMaterials.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => toggleIngredient(m.name)}
                className={`rounded-full border px-3 py-1 text-xs ${
                  selectedIngredients.has(m.name)
                    ? "border-coral bg-coral-light text-coral-dark"
                    : "border-coral-light/60 text-ink/70 hover:bg-coral-light/40"
                }`}
              >
                {m.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-3">
        <label className="block text-sm font-medium text-ink/70">
          Must avoid / allergens
          {allergyKids.length === 0 && (
            <span className="ml-1.5 text-xs font-normal text-ink/70">(no restrictions found for today — edit manually if needed)</span>
          )}
        </label>
        <textarea aria-label="Must avoid / allergens"
          rows={2}
          value={avoid}
          onChange={(e) => setAvoid(e.target.value)}
          placeholder="e.g. no nuts, no dairy"
          className={inputClass}
        />
      </div>

      <div className="mt-3 max-w-[10rem]">
        <label className="block text-sm font-medium text-ink/70">Servings</label>
        <input aria-label="Servings"
          type="number"
          min={1}
          value={servings}
          onChange={(e) => setServings(e.target.value ? Number(e.target.value) : "")}
          className={inputClass}
        />
      </div>

      <div className="mt-3 flex items-center gap-3">
        <label className="text-sm font-medium text-ink/70">How many recipes?</label>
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

      {error && <p className={errorBannerClass}>{error}</p>}

      <button type="button" onClick={handleGenerate} disabled={loading} className={`mt-4 ${primaryButtonClass}`}>
        {loading ? "Cooking up ideas…" : "Generate recipes"}
      </button>

      {suggestions.length > 0 && quickList.size > 0 && (
        <div className="mt-4 rounded-2xl border border-sage bg-sage-light p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-sage-dark">Quick list ({quickList.size})</p>
            <button
              type="button"
              onClick={() => setQuickList(new Set())}
              className="text-xs text-sage-dark/60 hover:text-sage-dark"
            >
              Clear
            </button>
          </div>
          <ul className="mt-2 space-y-1">
            {[...quickList].sort((a, b) => a - b).map((i) => (
              <li key={i} className="text-sm text-sage-dark">
                <span className="text-xs text-sage-dark/50">{i + 1}.</span>{" "}
                {suggestions[i]?.title}
              </li>
            ))}
          </ul>
        </div>
      )}

      {suggestions.length > 0 && (
        <div className="mt-4 space-y-4">
          {suggestions.map((recipe, idx) => (
            <div key={idx} className="rounded-xl border border-coral-light p-4">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display text-lg font-semibold text-ink">{recipe.title}</h3>
                <button
                  type="button"
                  onClick={() => toggleQuickList(idx)}
                  className={`mt-0.5 shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                    quickList.has(idx)
                      ? "bg-sage-dark text-white hover:bg-sage-deep"
                      : "border border-sage-light text-sage-dark hover:bg-sage-light"
                  }`}
                >
                  {quickList.has(idx) ? "★ Listed" : "☆ Quick list"}
                </button>
              </div>
              {recipe.description && <p className="mt-1 text-sm text-ink/70">{recipe.description}</p>}
              <div className="mt-2 flex flex-wrap gap-2 text-xs text-ink/70">
                {recipe.prepTimeMinutes && <span>⏱ {recipe.prepTimeMinutes} min</span>}
                {recipe.servings && <span>🍽 {recipe.servings} servings</span>}
                {recipe.ageRange && <span>👶 {recipe.ageRange}</span>}
              </div>

              {recipe.allergensPresent.length > 0 && (
                <p className="mt-2 rounded-lg bg-coral-light px-2 py-1 text-xs text-coral-dark">
                  Contains: {recipe.allergensPresent.join(", ")}
                </p>
              )}
              {recipe.chokingHazardNotes && (
                <p className="mt-2 rounded-lg bg-amber-light px-2 py-1 text-xs text-amber-dark">
                  ⚠ {recipe.chokingHazardNotes}
                </p>
              )}

              <p className="mt-3 text-sm font-medium text-ink/80">Ingredients</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-ink/80">
                {recipe.ingredients.map((i, i2) => (
                  <li key={i2}>{i}</li>
                ))}
              </ul>
              <p className="mt-3 text-sm font-medium text-ink/80">Steps</p>
              <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-sm text-ink/80">
                {recipe.steps.map((s, i2) => (
                  <li key={i2}>{s}</li>
                ))}
              </ol>

              <button
                type="button"
                onClick={() => handleSave(recipe)}
                disabled={savedTitles.has(recipe.title)}
                className={`mt-3 ${savedTitles.has(recipe.title) ? secondaryButtonClass : primaryButtonClass}`}
              >
                {savedTitles.has(recipe.title) ? "Saved" : "Save recipe"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
