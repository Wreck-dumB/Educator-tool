"use client";

import { useMemo, useState } from "react";
import { CLIPART_CATEGORIES, CLIPART_ITEMS } from "@/lib/clipart";

const BY_ID = new Map(CLIPART_ITEMS.map((i) => [i.id, i]));

/**
 * Pick a picture for each slot of a craft template (puppets, stand-ups,
 * bookmarks, cube sides, a card's front) from the hand-drawn library.
 * Choosing a picture fills the selected slot, then moves on to the next one.
 */
export default function PicturePicker({ pictures, original, allowBlank, noun, onChange }: {
  pictures: string[];
  original: string[];
  allowBlank: boolean;
  noun: string;
  onChange: (pics: string[]) => void;
}) {
  const [active, setActive] = useState(0);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const single = pictures.length === 1;

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CLIPART_ITEMS.filter((i) =>
      (category === "all" || i.category === category)
      && (!q || i.label.toLowerCase().includes(q) || i.keywords.some((k) => k.includes(q))));
  }, [query, category]);

  const choose = (id: string) => {
    const next = [...pictures];
    next[active] = id;
    onChange(next);
    if (active < pictures.length - 1) setActive(active + 1);
  };
  const changed = pictures.some((p, i) => p !== original[i]);

  return (
    <div data-testid="picture-picker">
      <p className="mb-2 text-sm font-semibold text-coral-dark">
        🖼 Choose the {single ? "picture" : "pictures"} — any picture from the library, still no credits
      </p>
      {!single && (
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label={`${noun}s on this sheet`}>
          {pictures.map((id, i) => {
            const item = BY_ID.get(id);
            return (
              <button
                key={i}
                type="button"
                onClick={() => setActive(i)}
                aria-pressed={i === active}
                className={`flex items-center gap-2 rounded-xl border-2 bg-white px-2 py-1 text-sm transition-colors ${i === active ? "border-coral-dark ring-2 ring-coral/40" : "border-coral-light hover:border-coral"}`}
              >
                {item
                  // eslint-disable-next-line @next/next/no-img-element -- tiny static SVG thumbnails
                  ? <img src={item.src} alt="" className="h-8 w-8 object-contain" />
                  : <span className="flex h-8 w-8 items-center justify-center rounded border border-dashed border-ink/30 text-xs text-ink/50">–</span>}
                <span className="text-ink"><span className="font-semibold">{noun} {i + 1}:</span> {item?.label ?? "No picture"}</span>
              </button>
            );
          })}
        </div>
      )}
      <div className="rounded-xl border border-coral-light bg-white p-3">
        {!single && (
          <p className="mb-2 text-sm text-ink" aria-live="polite">
            Choosing for <strong>{noun.toLowerCase()} {active + 1}</strong> — tap a picture below
          </p>
        )}
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <label htmlFor="picture-search" className="sr-only">Search pictures</label>
          <input
            id="picture-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search: koala, bus, cake…"
            className="w-full min-w-0 rounded-lg border-2 border-coral/40 px-3 py-1.5 text-base text-ink focus:border-coral focus:outline-none sm:w-auto sm:flex-1"
          />
          {changed && (
            <button type="button" onClick={() => { onChange([...original]); setActive(0); }} className="rounded-full border border-coral-light px-3 py-1 text-sm font-medium text-coral-dark hover:bg-coral-light">
              ↺ Original pictures
            </button>
          )}
        </div>
        <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label="Picture groups">
          {CLIPART_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              aria-pressed={c.id === category}
              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${c.id === category ? "border-coral bg-coral-dark text-white" : "border-coral-light bg-white text-coral-dark hover:bg-coral-light"}`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="grid max-h-64 grid-cols-4 gap-1.5 overflow-y-auto sm:grid-cols-6 md:grid-cols-8" aria-label="Pictures">
          {allowBlank && (
            <button type="button" onClick={() => choose("")} className="flex flex-col items-center rounded-lg border border-dashed border-ink/30 p-1 text-xs text-ink/70 hover:bg-coral-light/40">
              <span className="flex h-12 w-12 items-center justify-center text-lg">–</span>No picture
            </button>
          )}
          {shown.map((i) => (
            <button
              key={i.id}
              type="button"
              onClick={() => choose(i.id)}
              aria-pressed={pictures[active] === i.id}
              className={`flex flex-col items-center rounded-lg border p-1 text-xs text-ink hover:bg-coral-light/40 ${pictures[active] === i.id ? "border-coral-dark bg-coral-light/60" : "border-transparent"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- tiny static SVG thumbnails */}
              <img src={i.src} alt="" loading="lazy" className="h-12 w-12 object-contain" />
              <span className="mt-0.5 line-clamp-1">{i.label}</span>
            </button>
          ))}
          {shown.length === 0 && <p className="col-span-full py-4 text-center text-sm text-ink/70">No pictures match “{query}”.</p>}
        </div>
      </div>
    </div>
  );
}
