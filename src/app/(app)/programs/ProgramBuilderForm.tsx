"use client";

import { useState } from "react";
import type { ProgramSuggestion, ProgramBlock } from "@/lib/types/domain";
import type { Room } from "@/lib/types/domain";
import { inputClass, primaryButtonClass, secondaryButtonClass, errorBannerClass } from "@/lib/ui";
import { DEFAULT_PROGRAM_BLOCKS } from "@/lib/programBlocks";
import { saveProgram } from "./actions";

function newBlock(label = ""): ProgramBlock {
  return { key: `block_${crypto.randomUUID().slice(0, 8)}`, label };
}

function todayPlus(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

interface Props {
  initialStartDate?: string;
  initialEndDate?: string;
  initialNotes?: string;
  rooms?: Room[];
}

export default function ProgramBuilderForm({ initialStartDate, initialEndDate, initialNotes, rooms = [] }: Props) {
  const [title, setTitle] = useState("");
  const [startDate, setStartDate] = useState(initialStartDate ?? todayPlus(0));
  const [endDate, setEndDate] = useState(initialEndDate ?? todayPlus(6));
  const [roomId, setRoomId] = useState<string>("");
  const [educatorNotes, setEducatorNotes] = useState(initialNotes ?? "");
  const [blocks, setBlocks] = useState<ProgramBlock[]>(DEFAULT_PROGRAM_BLOCKS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ProgramSuggestion | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);

  function handleBlockLabelChange(index: number, label: string) {
    setBlocks((prev) => prev.map((b, i) => (i === index ? { ...b, label } : b)));
  }
  function handleAddBlock() {
    setBlocks((prev) => [...prev, newBlock()]);
  }
  function handleRemoveBlock(index: number) {
    setBlocks((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  }
  function handleMoveBlock(index: number, direction: "up" | "down") {
    const swapIdx = direction === "up" ? index - 1 : index + 1;
    setBlocks((prev) => {
      if (swapIdx < 0 || swapIdx >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[swapIdx]] = [next[swapIdx], next[index]];
      return next;
    });
  }

  async function handleGenerate() {
    const cleanBlocks = blocks.map((b) => ({ ...b, label: b.label.trim() })).filter((b) => b.label);
    if (cleanBlocks.length === 0) {
      setError("Add at least one segment of the day before drafting.");
      return;
    }
    setLoading(true);
    setError(null);
    setDraft(null);
    setSavedId(null);
    try {
      const res = await fetch("/api/program", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startDate, endDate, educatorNotes: educatorNotes || undefined, blocks: cleanBlocks }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong");
      } else {
        setDraft(data);
        // The server falls back to a default block set if what was sent was
        // ever invalid — resync so what we save matches what was generated.
        if (Array.isArray(data.blocks)) setBlocks(data.blocks);
      }
    } catch {
      setError("Could not reach the server");
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    if (!draft) return;
    setSaving(true);
    const result = await saveProgram(
      title.trim() || `Program ${startDate} to ${endDate}`,
      startDate,
      endDate,
      draft.culturalDays,
      draft.entries,
      roomId || null,
      draft.blocks,
    );
    if ("error" in result) {
      setError(result.error);
    } else {
      setSavedId(result.id);
      setDraft(null);
    }
    setSaving(false);
  }

  const blockOrder = new Map(blocks.map((b, i) => [b.key, i]));
  const blockLabelByKey = new Map(blocks.map((b) => [b.key, b.label]));
  const entriesByDay = draft
    ? draft.entries.reduce<Record<string, typeof draft.entries>>((acc, e) => {
        (acc[e.dayDate] ??= []).push(e);
        return acc;
      }, {})
    : {};
  for (const dayEntries of Object.values(entriesByDay)) {
    dayEntries.sort((a, b) => (blockOrder.get(a.blockKey ?? "") ?? 99) - (blockOrder.get(b.blockKey ?? "") ?? 99));
  }

  return (
    <div className="rounded-2xl border border-coral-light bg-white p-5 shadow-sm">
      <div>
        <label htmlFor="program_title" className="block text-sm font-medium text-ink/70">
          Program title (optional)
        </label>
        <input
          id="program_title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Week of June 30"
          className={inputClass}
        />
      </div>

      {rooms.length > 0 && (
        <div className="mt-3">
          <label htmlFor="room_id" className="block text-sm font-medium text-ink/70">
            Room (optional)
          </label>
          <select
            id="room_id"
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            className={inputClass}
          >
            <option value="">All rooms / no room</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="start_date" className="block text-sm font-medium text-ink/70">
            Start date
          </label>
          <input
            id="start_date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="end_date" className="block text-sm font-medium text-ink/70">
            End date
          </label>
          <input
            id="end_date"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      <div className="mt-3">
        <label htmlFor="educator_notes" className="block text-sm font-medium text-ink/70">
          Anything specific to guide this program? (optional)
        </label>
        <textarea
          id="educator_notes"
          rows={2}
          value={educatorNotes}
          onChange={(e) => setEducatorNotes(e.target.value)}
          placeholder="e.g. focus on outdoor play this week, we have a new enrolment settling in"
          className={inputClass}
        />
      </div>

      {!draft && (
        <div className="mt-4">
          <p className="block text-sm font-medium text-ink/70">Segments of the day</p>
          <p className="mt-0.5 text-xs text-ink/70">
            How should the day be broken up? Every weekday in the program gets one entry per segment below.
          </p>
          <div className="mt-2 space-y-1.5">
            {blocks.map((block, index) => (
              <div key={block.key} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={block.label}
                  onChange={(e) => handleBlockLabelChange(index, e.target.value)}
                  placeholder="e.g. Morning Tea"
                  className={`${inputClass} py-1.5 text-sm`}
                />
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => handleMoveBlock(index, "up")}
                  className="flex h-10 w-8 shrink-0 items-center justify-center text-xs text-ink/70 hover:text-coral-dark disabled:opacity-20"
                  title="Move up"
                >
                  ▲
                </button>
                <button
                  type="button"
                  disabled={index === blocks.length - 1}
                  onClick={() => handleMoveBlock(index, "down")}
                  className="flex h-10 w-8 shrink-0 items-center justify-center text-xs text-ink/70 hover:text-coral-dark disabled:opacity-20"
                  title="Move down"
                >
                  ▼
                </button>
                <button
                  type="button"
                  disabled={blocks.length <= 1}
                  onClick={() => handleRemoveBlock(index)}
                  className="flex h-10 w-8 shrink-0 items-center justify-center text-xs text-ink/70 hover:text-coral-dark disabled:opacity-20"
                  title="Remove segment"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={handleAddBlock}
            className="mt-2 rounded-full border border-dashed border-coral-light px-3 py-1 text-xs font-medium text-ink/70 hover:border-coral hover:text-coral-dark"
          >
            + Add segment
          </button>
        </div>
      )}

      {error && <p className={errorBannerClass}>{error}</p>}
      {savedId && <p className="mt-3 text-sm font-medium text-sage-dark">Saved — view it in the list below.</p>}

      {!draft && (
        <button type="button" onClick={handleGenerate} disabled={loading} className={`mt-4 ${primaryButtonClass}`}>
          {loading ? "Drafting…" : "Draft program"}
        </button>
      )}

      {draft && (
        <div className="mt-4">
          {draft.culturalDays.length > 0 && (
            <div className="mb-4 rounded-xl bg-amber-light p-3">
              <p className="text-sm font-medium text-amber-dark">Cultural &amp; national days in range</p>
              <ul className="mt-1 space-y-1 text-sm text-amber-dark/90">
                {draft.culturalDays.map((d, idx) => (
                  <li key={idx}>
                    <span className="font-medium">{d.date}:</span> {d.name} ({d.origin})
                    {d.confidence === "approximate" && (
                      <span className="ml-1 text-xs italic">— verify exact date, this shifts yearly</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="space-y-3">
            {Object.entries(entriesByDay).map(([day, entries]) => (
              <div key={day} className="rounded-xl bg-cream-dark/40 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink/70">
                  {new Date(day).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}
                </p>
                {entries.map((e, idx) => (
                  <div key={idx} className="mt-2">
                    {e.blockKey && blockLabelByKey.has(e.blockKey) && (
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-coral-dark">
                        {blockLabelByKey.get(e.blockKey)}
                      </p>
                    )}
                    <p className="text-sm font-medium text-ink">
                      {e.title}
                      {e.activityId && (
                        <span className="ml-2 rounded-full bg-sage-light px-2 py-0.5 text-xs font-medium text-sage-dark">
                          📌 From your library
                        </span>
                      )}
                    </p>
                    {e.notes && <p className="mt-0.5 text-sm text-ink/70">{e.notes}</p>}
                    {e.eylfCodes.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {e.eylfCodes.map((code) => (
                          <span key={code} className="rounded-full bg-sage-light px-2 py-0.5 text-xs font-medium text-sage-dark">
                            {code}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>

          <div className="mt-4 flex gap-3">
            <button type="button" onClick={handleSave} disabled={saving} className={primaryButtonClass}>
              {saving ? "Saving…" : "Save program"}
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
