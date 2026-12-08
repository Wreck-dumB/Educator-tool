"use client";

import { useMemo, useState } from "react";
import {
  CATEGORIES, PRINTABLE_LIBRARY, isThemeable, printableUrl, supportsNames,
  type AgeBand, type CategoryId, type PrintableEntry,
} from "@/lib/printables/catalogue";
import { PRINTABLE_THEMES } from "@/lib/printables/themes";

const AGES: AgeBand[] = ["3+", "4+", "5+"];

function matches(entry: PrintableEntry, q: string): boolean {
  if (!q) return true;
  const hay = `${entry.title} ${entry.description} ${entry.skills.join(" ")}`.toLowerCase();
  return q.split(/\s+/).every((w) => hay.includes(w));
}

export default function ReadyLibrary() {
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [age, setAge] = useState<AgeBand | "all">("all");
  const [query, setQuery] = useState("");
  const [namesText, setNamesText] = useState("");
  const [theme, setTheme] = useState<string>("");

  const names = namesText.split(/[,\n]/).map((n) => n.trim()).filter(Boolean);
  const q = query.trim().toLowerCase();

  const filtered = useMemo(
    () => PRINTABLE_LIBRARY.filter((e) =>
      (category === "all" || e.category === category) &&
      (age === "all" || e.age === age) &&
      matches(e, q)),
    [category, age, q],
  );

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
      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" onClick={() => setCategory("all")} className={chip(category === "all")}>All</button>
        {CATEGORIES.map((c) => (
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
          placeholder="Search: circles, kangaroo, letter s, scissors…"
          aria-label="Search ready-to-print sheets"
          className="min-w-[240px] flex-1 rounded-full border border-ink/15 bg-white px-4 py-2 text-sm focus:border-coral focus:outline-none focus:ring-1 focus:ring-coral"
        />
        <span className="text-sm text-ink/70">Age:</span>
        <button type="button" onClick={() => setAge("all")} className={chip(age === "all")}>Any</button>
        {AGES.map((a) => (
          <button key={a} type="button" onClick={() => setAge(a)} className={chip(age === a)}>{a}</button>
        ))}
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
                  <span className="rounded-full bg-sage-light px-2 py-0.5 font-medium text-sage-dark">Age {e.age}</span>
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
