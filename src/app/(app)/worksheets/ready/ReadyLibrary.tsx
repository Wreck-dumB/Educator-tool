"use client";

import { useMemo, useState } from "react";
import {
  AUDIENCES, CATEGORIES, PRINTABLE_LIBRARY, STAGES, ageLabel, audienceOf, isThemeable, printableUrl, stagesOf, supportsNames,
  type AgeBand, type Audience, type CategoryId, type PrintableEntry, type StageId,
} from "@/lib/printables/catalogue";
import { PRINTABLE_THEMES } from "@/lib/printables/themes";

const PRESCHOOL_AGES: AgeBand[] = ["3+", "4+", "5+"];

const AUDIENCE_BADGE: Record<Audience, { label: string; cls: string } | null> = {
  child: null,
  educator: { label: "🧑‍🏫 educator card", cls: "bg-purple-50 text-purple-800" },
  family: { label: "🏡 take home", cls: "bg-orange-50 text-orange-800" },
};

function matches(entry: PrintableEntry, q: string): boolean {
  if (!q) return true;
  const hay = `${entry.title} ${entry.description} ${entry.skills.join(" ")}`.toLowerCase();
  return q.split(/\s+/).every((w) => hay.includes(w));
}

export default function ReadyLibrary() {
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [age, setAge] = useState<AgeBand | "all">("all");
  const [stage, setStage] = useState<StageId | "all">("all");
  const [audience, setAudience] = useState<Audience | "all">("all");
  const [query, setQuery] = useState("");
  const [namesText, setNamesText] = useState("");
  const [theme, setTheme] = useState<string>("");

  const names = namesText.split(/[,\n]/).map((n) => n.trim()).filter(Boolean);
  const q = query.trim().toLowerCase();

  const filtered = useMemo(
    () => PRINTABLE_LIBRARY.filter((e) =>
      (category === "all" || e.category === category) &&
      (stage === "all" || stagesOf(e).includes(stage)) &&
      (stage !== "preschool" || age === "all" || e.age === age) &&
      (audience === "all" || audienceOf(e) === audience) &&
      matches(e, q)),
    [category, stage, age, audience, q],
  );
  const stageCount = useMemo(() => {
    const counts = new Map<StageId, number>();
    PRINTABLE_LIBRARY.forEach((e) => stagesOf(e).forEach((s) => counts.set(s, (counts.get(s) ?? 0) + 1)));
    return counts;
  }, []);
  // Only show category chips that have sheets for the chosen age group
  const visibleCategories = CATEGORIES.filter((c) =>
    PRINTABLE_LIBRARY.some((e) => e.category === c.id && (stage === "all" || stagesOf(e).includes(stage))));

  const grouped = CATEGORIES
    .map((c) => ({ ...c, entries: filtered.filter((e) => e.category === c.id) }))
    .filter((g) => g.entries.length > 0);

  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${active ? "border-coral bg-coral-dark text-white" : "border-coral-light bg-white text-coral-dark hover:bg-coral-light"}`;

  return (
    <div className="mt-6">
      {/* Personalise once, applies to every sheet you open */}
      <div className="rounded-2xl border-2 border-dashed border-coral-light bg-coral-light/30 px-5 py-4">
        <p className="text-sm font-semibold text-coral-dark">✏️ Personalise (optional) — applies to any sheet you open below</p>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <label className="block text-sm text-ink/70">
            Children&apos;s names (one sheet each)
            <input
              type="text"
              value={namesText}
              onChange={(e) => setNamesText(e.target.value)}
              placeholder="e.g. Mia, Jack, Priya"
              className="mt-1 w-full rounded-xl border border-coral/40 bg-white px-3 py-2 text-base text-ink focus:border-coral focus:outline-none focus:ring-1 focus:ring-coral"
            />
          </label>
          <label className="block text-sm text-ink/70">
            Picture theme (for sheets marked 🎨)
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              className="mt-1 w-full rounded-xl border border-coral/40 bg-white px-3 py-2 text-base text-ink focus:border-coral focus:outline-none focus:ring-1 focus:ring-coral"
            >
              <option value="">Each sheet&apos;s own theme</option>
              {PRINTABLE_THEMES.map((t) => (
                <option key={t.id} value={t.id}>{t.items[0].emoji} {t.label}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Filters */}
      <div className="mt-5" role="group" aria-label="Age group">
        <p className="mb-2 text-sm font-semibold text-ink">Age group</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => { setStage("all"); setAge("all"); }} className={chip(stage === "all")}>All ages</button>
          {STAGES.map((st) => (
            <button key={st.id} type="button" onClick={() => { setStage(st.id); setAge("all"); setCategory("all"); }} className={chip(stage === st.id)}>
              {st.emoji} {st.label} <span>· {st.ages} ({stageCount.get(st.id) ?? 0})</span>
            </button>
          ))}
        </div>
        {stage !== "all" && (
          <p className="mt-2 text-xs text-ink/70">
            {STAGES.find((st) => st.id === stage)?.framework === "MTOP"
              ? "School age sheets link to My Time, Our Place (MTOP) V2.0 outcomes."
              : "Sheets link to Early Years Learning Framework (EYLF) V2.0 outcomes."}
          </p>
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Who it's for">
        <span className="text-sm font-semibold text-ink">Who it&apos;s for:</span>
        <button type="button" onClick={() => setAudience("all")} className={chip(audience === "all")}>Everyone</button>
        {AUDIENCES.map((a) => (
          <button key={a.id} type="button" onClick={() => setAudience(a.id)} className={chip(audience === a.id)}>{a.emoji} {a.label}</button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Category">
        <button type="button" onClick={() => setCategory("all")} className={chip(category === "all")}>All</button>
        {visibleCategories.map((c) => (
          <button key={c.id} type="button" onClick={() => setCategory(c.id)} className={chip(category === c.id)}>
            {c.emoji} {c.label}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search: tummy time, bingo, kangaroo, letter s, STEM…"
          aria-label="Search ready-to-print sheets"
          className="min-w-[240px] flex-1 rounded-full border border-ink/15 bg-white px-4 py-2 text-sm focus:border-coral focus:outline-none focus:ring-1 focus:ring-coral"
        />
        {stage === "preschool" && (
          <>
            <span className="text-sm text-ink/70">Age:</span>
            <button type="button" onClick={() => setAge("all")} className={chip(age === "all")}>Any</button>
            {PRESCHOOL_AGES.map((a) => (
              <button key={a} type="button" onClick={() => setAge(a)} className={chip(age === a)}>{a}</button>
            ))}
          </>
        )}
      </div>

      <p className="mt-4 text-sm text-ink/70">{filtered.length} sheet{filtered.length === 1 ? "" : "s"}</p>

      {grouped.map((g) => (
        <section key={g.id} className="mt-6">
          <h2 className="font-display text-xl font-semibold text-ink">{g.emoji} {g.label}</h2>
          <p className="text-sm text-ink/70">{g.blurb}</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {g.entries.map((e) => (
              <a
                key={e.id}
                href={printableUrl(e, { names, theme: theme || undefined })}
                target="_blank"
                rel="noopener"
                className="group flex flex-col rounded-2xl border border-ink/10 bg-white p-4 shadow-sm transition hover:border-coral hover:shadow"
              >
                <span className="font-semibold text-ink group-hover:text-coral-dark">{e.title}</span>
                <span className="mt-1 flex-1 text-sm text-ink/70">{e.description}</span>
                <span className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="rounded-full bg-sage-light px-2 py-0.5 font-medium text-sage-dark">Age {ageLabel(e)}</span>
                  {AUDIENCE_BADGE[audienceOf(e)] && <span className={`rounded-full px-2 py-0.5 ${AUDIENCE_BADGE[audienceOf(e)]!.cls}`}>{AUDIENCE_BADGE[audienceOf(e)]!.label}</span>}
                  {isThemeable(e) && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-700" title="Picture theme can be changed">🎨 themeable</span>}
                  {supportsNames(e) && <span className="rounded-full bg-blue-50 px-2 py-0.5 text-blue-700" title="Prints one sheet per child name">✏️ names</span>}
                  <span className="text-ink/70">{e.skills.slice(0, 2).join(" · ")}</span>
                </span>
              </a>
            ))}
          </div>
        </section>
      ))}

      {filtered.length === 0 && (
        <p className="mt-10 text-center text-sm text-ink/70">No sheets match. Try a different word or clear the filters.</p>
      )}
    </div>
  );
}
