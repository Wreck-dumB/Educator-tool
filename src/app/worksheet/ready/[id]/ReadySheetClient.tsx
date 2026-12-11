"use client";

import { useState } from "react";
import Link from "next/link";
import { ageLabel, stagesOf, supportsNames, type SheetEntry } from "@/lib/printables/catalogue";
import { PRINTABLE_THEMES, getTheme } from "@/lib/printables/themes";
import { SheetBody, SheetPage, instructionFor } from "./sheets";
import { encodePictures, pictureSlots, withPictures } from "@/lib/printables/craftPictures";
import PicturePicker from "./PicturePicker";

function splitNames(text: string): string[] {
  return text.split(/[,\n]/).map((n) => n.trim()).filter(Boolean).slice(0, 100);
}

export default function ReadySheetClient({ entry, initialNames, initialThemeId, initialPictures = null, family = false }: {
  entry: SheetEntry;
  initialNames: string[];
  initialThemeId: string | null;
  /** Pictures chosen for a craft template (from ?pic=), if any. */
  initialPictures?: string[] | null;
  /** Opened from the parent app: family wording and a link back to Play at home. */
  family?: boolean;
}) {
  const slots = pictureSlots(entry.spec);
  const [pictures, setPictures] = useState<string[] | null>(initialPictures ?? slots?.slots ?? null);
  const spec = slots && pictures ? withPictures(entry.spec, pictures) : entry.spec;
  const changePictures = (next: string[]) => {
    setPictures(next);
    // Keep the choice in the link so it can be bookmarked, shared or reopened
    const url = new URL(window.location.href);
    if (slots && next.every((p, i) => p === slots.slots[i])) url.searchParams.delete("pic");
    else url.searchParams.set("pic", encodePictures(next));
    window.history.replaceState(null, "", url);
  };
  const [namesText, setNamesText] = useState(initialNames.join(", "));
  const [themeId, setThemeId] = useState(initialThemeId);
  const names = splitNames(namesText);
  const pages = names.length > 0 && supportsNames(entry) ? names : [""];
  const theme = getTheme(themeId);
  const ctx = { theme, seed: `${entry.id}:${theme.id}` };
  const instruction = instructionFor(spec, theme);
  const showNames = supportsNames(entry);
  const framework = stagesOf(entry).every((st) => st === "school-age") ? "MTOP" : "EYLF";
  const footer = `Age ${ageLabel(entry)} · ${framework} ${entry.eylf.join(", ")}`;

  return (
    <div className="min-h-screen bg-white">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-ink/10 bg-white px-4 py-2 shadow-sm print:hidden">
        <Link href={family ? "/parent/play" : "/worksheets/ready"} className="text-sm font-medium text-coral-dark hover:underline">
          {family ? "← Play at home" : "← Ready-to-print library"}
        </Link>
        <span className="hidden text-sm text-ink/70 sm:inline">{family ? "Free to print" : "No credits used"}</span>
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-full bg-coral-dark px-4 py-1.5 text-sm font-semibold text-white hover:bg-coral-deep"
        >
          🖨 Print {pages.length > 1 ? `${pages.length} sheets` : ""}
        </button>
      </div>

      <div className="mx-auto max-w-[820px] px-4 print:hidden">
        <div className="mt-6 space-y-4 rounded-2xl border-2 border-dashed border-coral-light bg-coral-light/30 px-5 py-4">
          {showNames && <div>
            <label htmlFor="ready-names" className="mb-1 block text-sm font-semibold text-coral-dark">
              {family ? "✏️ Add your child's name (optional) — add more names for brothers and sisters" : "✏️ Personalise with names (optional) — one sheet prints per child"}
            </label>
            <textarea
              id="ready-names"
              value={namesText}
              onChange={(e) => setNamesText(e.target.value)}
              rows={2}
              placeholder="e.g. Mia, Jack, Priya — or leave blank for a Name: line"
              className="w-full rounded-xl border-2 border-coral/40 bg-white px-3 py-2 text-base text-ink focus:border-coral focus:outline-none focus:ring-1 focus:ring-coral"
            />
          </div>}
          {slots && pictures && (
            <PicturePicker pictures={pictures} original={slots.slots} allowBlank={slots.allowBlank} noun={slots.noun} onChange={changePictures} />
          )}
          {themeId && (
            <div>
              <p className="mb-2 text-sm font-semibold text-coral-dark">🎨 Picture theme — match it to the children&apos;s interests</p>
              <div className="flex flex-wrap gap-2">
                {PRINTABLE_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setThemeId(t.id)}
                    className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${t.id === themeId ? "border-coral bg-coral-dark text-white" : "border-coral-light bg-white text-coral-dark hover:bg-coral-light"}`}
                  >
                    {t.items[0].emoji} {t.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          <p className="text-xs text-ink/70">
            <strong>Skills:</strong> {entry.skills.join(", ")} · <strong>Age:</strong> {ageLabel(entry)} · <strong>{framework}:</strong> {entry.eylf.join(", ")}
          </p>
        </div>
      </div>

      {pages.map((n, i) => (
        <div
          key={i}
          style={{ pageBreakAfter: i < pages.length - 1 ? "always" : "auto", breakAfter: i < pages.length - 1 ? "page" : "auto", overflow: "hidden" }}
        >
          {i > 0 && <hr className="mx-auto my-6 max-w-[820px] border-dashed border-ink/10 print:hidden" />}
          <SheetPage title={entry.title} instruction={instruction} name={n} showName={showNames} footer={footer}>
            <SheetBody spec={spec} ctx={{ ...ctx, name: n }} />
          </SheetPage>
        </div>
      ))}
    </div>
  );
}
