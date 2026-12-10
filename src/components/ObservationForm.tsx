"use client";

import { useId, useRef, useState, useEffect, useTransition } from "react";
import { inputClass, primaryButtonClass } from "@/lib/ui";
import PhotoEditorModal from "@/components/PhotoEditorModal";

interface Child {
  id: string;
  first_name: string;
}

interface EylfOutcome {
  id: string;
  code: string;
  sub_outcome_text: string;
}

interface Props {
  action: (formData: FormData) => Promise<void>;
  children: Child[];
  outcomes: EylfOutcome[];
  activityId?: string;
  programEntryId?: string;
  defaultEylfCodes?: string[];
  returnTo?: string;
  defaultChildId?: string;
  /** Which observation types to surface. Defaults to all 7. */
  enabledTypes?: ObservationTypeName[];
  /** Child interests for AI expand context */
  childInterests?: string;
  /** False on a device that isn't a registered service device: no photo picker. */
  photosAllowed?: boolean;
  /** Children without current photo consent: a photo with any of them won't be kept. */
  noPhotoConsentIds?: string[];
  /** Children without consent to group photos other families see. */
  noGroupPhotoIds?: string[];
}

export type ObservationTypeName =
  | "anecdotal"
  | "learning_story"
  | "running_record"
  | "jotting"
  | "work_sample"
  | "photo_caption"
  | "developmental_note";

interface ObservationTypeConfig {
  label: string;
  short: string;
  description: string;
  notePlaceholder: string;
  titleLabel?: string;
  titlePlaceholder?: string;
  contextLabel?: string;
  contextPlaceholder?: string;
  photoRecommended?: boolean;
}

const OBSERVATION_TYPES: Record<ObservationTypeName, ObservationTypeConfig> = {
  anecdotal: {
    label: "Anecdotal record",
    short: "Anecdotal",
    description: "A brief, factual account of a specific event — what you saw, in the moment.",
    notePlaceholder:
      "Describe what you saw, heard, or noticed using specific, factual language.\nE.g. 'Sam picked up the red block, examined it carefully, then placed it on top of the blue one. He stepped back, smiled, and said \"tower!\"'",
  },
  learning_story: {
    label: "Learning story",
    short: "Learning story",
    description:
      "A narrative account of a child's learning journey, written personally and meaningfully. Standard format across Australian EYLF-aligned services.",
    notePlaceholder:
      "Write the story in first or third person. Capture what the child did, said, and what it reveals about their learning.\nE.g. 'Today I watched you become a builder…'",
    titleLabel: "Story title",
    titlePlaceholder: "E.g. 'The day Maya became a builder'",
    contextLabel: "What this tells me (educator reflection)",
    contextPlaceholder:
      "What learning do you see happening? Which EYLF outcomes or dispositions are visible?\nWhat might you plan or extend from this?",
  },
  running_record: {
    label: "Running record",
    short: "Running record",
    description:
      "A continuous, sequential observation documented as it happens over a set period — often used for language, behaviour, or social interaction tracking.",
    notePlaceholder:
      "Write what happens in sequence. Timestamp each entry.\nE.g. '9:12am — Mia moves to the water table and picks up a funnel.\n9:13am — She pours water slowly, watches it fall, then looks at Maya.\n9:14am — Says \"try\" and hands funnel to Maya.'",
    contextLabel: "Observation timeframe and setting",
    contextPlaceholder: "E.g. '9:10 – 9:25am, water play area, 3 children present'",
  },
  jotting: {
    label: "Jotting",
    short: "Jotting",
    description:
      "A quick in-the-moment note to expand later, or a brief capture of something worth recording.",
    notePlaceholder:
      "A word, phrase, or brief note. E.g. 'Liam — spontaneously counted to 12 using blocks' or 'Grace — noticed a caterpillar, called three friends over, led the conversation.'",
  },
  work_sample: {
    label: "Work sample",
    short: "Work sample",
    description:
      "Documentation of a child's artwork, construction, writing, or other output, with educator analysis of the process and product.",
    notePlaceholder:
      "Describe the child's process and product. What did they say or do while creating?\nE.g. 'Noah spent 20 minutes on this painting, repeatedly mixing colours and narrating his choices.'",
    titleLabel: "Work sample title / description",
    titlePlaceholder: "E.g. 'Self-portrait — paint on A3' or 'Block construction — tallest tower'",
    contextLabel: "Educator reflection",
    contextPlaceholder:
      "What does this piece show about the child's skills, thinking, creativity, and development?\nWhat would you plan next?",
    photoRecommended: true,
  },
  photo_caption: {
    label: "Photo with caption",
    short: "Photo caption",
    description:
      "A photo-led observation where the image carries the primary evidence — paired with a reflective caption.",
    notePlaceholder:
      "Write a reflective caption explaining what the photo shows and why it matters for this child's learning. Go beyond describing the image — explain the significance.",
    photoRecommended: true,
  },
  developmental_note: {
    label: "Developmental note",
    short: "Dev note",
    description:
      "An observation linked to a specific developmental milestone, skill area, or area of concern — often used for milestone tracking or developmental conversations with families.",
    notePlaceholder:
      "Note what you observed in this developmental area. Be specific about the skill demonstrated or the gap identified.",
    titleLabel: "Developmental area / milestone",
    titlePlaceholder:
      "E.g. 'Gross motor — jumping with two feet' or 'Language — two-word combinations'",
    contextLabel: "Context and planned next steps",
    contextPlaceholder:
      "What support, extension, or referral will you plan?\nDoes this observation need a parent conversation or documentation in the child's support plan?",
  },
};

const ALL_TYPES: ObservationTypeName[] = [
  "anecdotal",
  "learning_story",
  "running_record",
  "jotting",
  "work_sample",
  "photo_caption",
  "developmental_note",
];

export default function ObservationForm({
  action,
  children,
  outcomes,
  activityId,
  programEntryId,
  defaultEylfCodes = [],
  returnTo = "/observations",
  defaultChildId,
  enabledTypes,
  childInterests,
  photosAllowed = true,
  noPhotoConsentIds = [],
  noGroupPhotoIds = [],
}: Props) {
  // Multiple ObservationForm instances can render on one page (e.g. one per
  // activity card on /programs/[id]/today) - a fixed "obs_note_text" id
  // produced duplicate DOM ids whenever 2+ were present (invalid HTML,
  // breaks label association/getElementById/accessibility tooling for all
  // but the first instance). useId() gives each mounted instance its own.
  const noteTextId = `obs_note_text-${useId()}`;
  const [preview, setPreview] = useState<string | null>(null);
  const [editingFile, setEditingFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(defaultChildId ? [defaultChildId] : []),
  );
  const [obsType, setObsType] = useState<ObservationTypeName>("anecdotal");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [childSearch, setChildSearch] = useState("");
  const [noteText, setNoteText] = useState("");
  const [expandError, setExpandError] = useState<string | null>(null);
  const [isExpanding, startExpand] = useTransition();

  const visibleTypes = enabledTypes ?? ALL_TYPES;
  const typeConfig = OBSERVATION_TYPES[obsType];

  // Draft kept on this device while typing, so a dropped connection or a
  // refused save never loses the note. Cleared by the saved page
  // (ClearSubmittedDrafts) after a successful save; expires after 12 hours.
  const draftKey = `sp-obs-draft:${returnTo}|${activityId ?? ""}|${programEntryId ?? ""}|${defaultChildId ?? ""}`;
  const [restoredAt, setRestoredAt] = useState<string | null>(null);
  const draftReady = useRef(false);
  useEffect(() => {
    try {
      sessionStorage.removeItem(`${draftKey}:submitted`);
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const d = JSON.parse(raw) as { t: number; note: string; ids?: string[]; type?: ObservationTypeName };
      if (!d.note || Date.now() - d.t > 12 * 3600 * 1000) {
        localStorage.removeItem(draftKey);
        return;
      }
      // Restoring from device storage can only happen after hydration.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setNoteText(d.note);
      const ids = (d.ids ?? []).filter((id) => children.some((c) => c.id === id));
      if (ids.length) setSelectedIds(new Set(ids));
      if (d.type && visibleTypes.includes(d.type)) setObsType(d.type);
      setRestoredAt(new Date(d.t).toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit" }));
    } catch {
      /* storage blocked or bad data: start blank */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);
  useEffect(() => {
    if (!draftReady.current) {
      draftReady.current = true;
      return;
    }
    try {
      if (noteText.trim()) {
        localStorage.setItem(draftKey, JSON.stringify({ t: Date.now(), note: noteText, ids: [...selectedIds], type: obsType }));
      } else {
        localStorage.removeItem(draftKey);
      }
    } catch {
      /* storage full or blocked */
    }
  }, [draftKey, noteText, selectedIds, obsType]);
  function discardDraft() {
    try {
      localStorage.removeItem(draftKey);
    } catch {}
    setNoteText("");
    setRestoredAt(null);
  }

  function handleExpandClick() {
    setExpandError(null);
    const selectedChild = children.find((c) => selectedIds.has(c.id));
    startExpand(async () => {
      const res = await fetch("/api/expand-observation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          draftNote: noteText,
          obsType,
          childName: selectedChild?.first_name ?? "",
          childInterests: childInterests ?? "",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setExpandError(data.error ?? "Could not expand observation.");
      } else {
        setNoteText(data.expanded);
      }
    });
  }

  // Close dropdown when clicking outside
  useEffect(() => {
    if (!dropdownOpen) return;
    function handleClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [dropdownOpen]);

  function toggleChild(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) {
      setPreview(null);
      return;
    }
    // Every photo — new pick or camera capture — routes through the editor
    // before it becomes the accepted preview, so staff always get a chance
    // to blur out any other children before the photo can be saved.
    setEditingFile(file);
  }

  function openEditorForCurrentPhoto() {
    const current = fileRef.current?.files?.[0];
    if (current) setEditingFile(current);
  }

  function handleEditorSave(blob: Blob) {
    const filename = (editingFile?.name || "photo").replace(/\.[^./\\]+$/, "") + ".jpg";
    const editedFile = new File([blob], filename, { type: "image/jpeg" });
    if (fileRef.current) {
      // Real <input type="file"> elements can't have their `files` set
      // directly, so swap in the edited image via a DataTransfer — this is
      // the standard trick for programmatically replacing a file input's
      // selected file while still submitting through the same form field.
      const dt = new DataTransfer();
      dt.items.add(editedFile);
      fileRef.current.files = dt.files;
    }
    setPreview(URL.createObjectURL(blob));
    setEditingFile(null);
  }

  function handleEditorCancel() {
    // If a photo was already accepted (preview set), re-opening the editor
    // on it and cancelling should leave that accepted photo untouched. Only
    // a brand-new pick that's cancelled before ever being saved should clear
    // the input.
    const wasReEdit = preview !== null;
    setEditingFile(null);
    if (!wasReEdit) clearPhoto();
  }

  function clearPhoto() {
    setPreview(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  const selectedChildren = children.filter((c) => selectedIds.has(c.id));
  const filteredChildren = childSearch
    ? children.filter((c) =>
        c.first_name.toLowerCase().includes(childSearch.toLowerCase()),
      )
    : children;

  const selectionLabel =
    selectedIds.size === 0
      ? "Select children…"
      : selectedIds.size === children.length
      ? `All ${children.length} children`
      : selectedChildren.map((c) => c.first_name).join(", ");

  return (
    <form
      action={action}
      encType="multipart/form-data"
      className="space-y-4"
      onSubmit={() => {
        try {
          sessionStorage.setItem(`${draftKey}:submitted`, "1");
        } catch {}
      }}
    >
      {restoredAt && (
        <p role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-sage-light px-3 py-2 text-sm text-sage-dark">
          <span>Your unsaved note from {restoredAt} was brought back.</span>
          <button type="button" onClick={discardDraft} className="min-h-7 text-xs font-semibold underline">Discard it</button>
        </p>
      )}
      {activityId && <input type="hidden" name="activity_id" value={activityId} />}
      {programEntryId && <input type="hidden" name="program_entry_id" value={programEntryId} />}
      <input type="hidden" name="return_to" value={returnTo} />

      {/* ── Observation type ───────────────────────────────────────────── */}
      <div>
        <p className="mb-2 text-sm font-medium text-ink/70">Observation format</p>
        <div className="flex flex-wrap gap-1.5">
          {visibleTypes.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setObsType(type)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                obsType === type
                  ? "border-coral bg-coral-dark text-white"
                  : "border-coral-light text-ink/70 hover:border-coral hover:text-ink"
              }`}
            >
              {OBSERVATION_TYPES[type].short}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-ink/70">{typeConfig.description}</p>
        <input type="hidden" name="observation_type" value={obsType} />
      </div>

      {/* ── Children dropdown ─────────────────────────────────────────── */}
      <div ref={dropdownRef} className="relative">
        <p className="mb-1.5 text-sm font-medium text-ink/70">
          {selectedIds.size > 1
            ? `Children (${selectedIds.size} selected — group observation)`
            : "Child"}
        </p>

        {/* Trigger button */}
        <button
          type="button"
          onClick={() => setDropdownOpen((v) => !v)}
          className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors ${
            selectedIds.size > 0
              ? "border-coral text-ink"
              : "border-coral-light text-ink/70"
          } hover:border-coral focus:border-coral focus:outline-none`}
        >
          <span className="truncate">{selectionLabel}</span>
          <svg
            className={`h-4 w-4 shrink-0 text-ink/70 transition-transform ${dropdownOpen ? "rotate-180" : ""}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>

        {/* Dropdown panel */}
        {dropdownOpen && (
          <div className="absolute z-30 mt-1 w-full rounded-xl border border-coral-light bg-white shadow-lg">
            {/* Search */}
            {children.length > 5 && (
              <div className="border-b border-coral-light p-2">
                <input
                  type="text"
                  placeholder="Search children…"
                  value={childSearch}
                  onChange={(e) => setChildSearch(e.target.value)}
                  className="w-full rounded-lg border border-coral-light px-2.5 py-1.5 text-sm text-ink placeholder-ink/30 focus:border-coral focus:outline-none"
                  autoFocus
                />
              </div>
            )}

            {/* List */}
            <div className="max-h-52 overflow-y-auto p-1">
              {children.length > 1 && !childSearch && (
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set(children.map((c) => c.id)))}
                  className="w-full rounded-lg px-3 py-1.5 text-left text-xs font-semibold text-coral-dark hover:bg-coral-light/50"
                >
                  Select all ({children.length})
                </button>
              )}
              {filteredChildren.map((c) => {
                const checked = selectedIds.has(c.id);
                return (
                  <label
                    key={c.id}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-coral-light/30"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleChild(c.id)}
                      className="h-4 w-4 rounded border-coral-light accent-coral"
                    />
                    <span className={checked ? "font-semibold text-ink" : "text-ink/70"}>
                      {c.first_name}
                    </span>
                    {noPhotoConsentIds.includes(c.id) && (
                      <span className="ml-auto rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900" title="No current photo consent">
                        no photos
                      </span>
                    )}
                  </label>
                );
              })}
              {filteredChildren.length === 0 && (
                <p className="px-3 py-2 text-sm text-ink/70">No children match</p>
              )}
            </div>

            {/* Done */}
            <div className="border-t border-coral-light p-2">
              <button
                type="button"
                onClick={() => { setDropdownOpen(false); setChildSearch(""); }}
                className="w-full rounded-lg bg-coral-dark px-3 py-1.5 text-sm font-semibold text-white hover:bg-coral-deep"
              >
                Done{selectedIds.size > 0 ? ` (${selectedIds.size} selected)` : ""}
              </button>
            </div>
          </div>
        )}

        {selectedIds.size === 0 && !dropdownOpen && (
          <p className="mt-1 text-xs text-coral-dark">Select at least one child</p>
        )}

        {/* Actual submitted value — kept separate from the checkboxes above
            because those live inside `{dropdownOpen && ...}` and unmount
            entirely once the panel closes (e.g. after "Done"), which would
            otherwise silently drop the selection from the form on submit
            even though the trigger button still shows it as selected. */}
        {[...selectedIds].map((id) => (
          <input key={id} type="hidden" name="child_id" value={id} />
        ))}
      </div>

      {/* ── Optional title (learning story, work sample, dev note) ─────── */}
      {typeConfig.titleLabel && (
        <div>
          <label className="block text-sm font-medium text-ink/70">
            {typeConfig.titleLabel}
            <span className="ml-1 font-normal text-ink/70">(optional)</span>
          </label>
          <input
            type="text"
            name="observation_title"
            placeholder={typeConfig.titlePlaceholder ?? ""}
            className={inputClass}
          />
        </div>
      )}

      {/* ── Observation note ───────────────────────────────────────────── */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={noteTextId} className="block text-sm font-medium text-ink/70">
            {obsType === "photo_caption" ? "Caption / reflection" : "Observation note"}
          </label>
          {noteText.trim().length >= 10 && (
            <button
              type="button"
              onClick={handleExpandClick}
              disabled={isExpanding}
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-sage-light px-3 py-1 text-xs font-semibold text-sage-dark hover:bg-sage-light/70 disabled:opacity-50"
            >
              {isExpanding ? (
                <>
                  <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-sage-dark border-t-transparent" />
                  Expanding…
                </>
              ) : (
                <>✦ Expand with AI</>
              )}
            </button>
          )}
        </div>
        <textarea
          id={noteTextId}
          name="note_text"
          required
          rows={obsType === "running_record" ? 6 : obsType === "learning_story" ? 5 : 4}
          placeholder={typeConfig.notePlaceholder}
          value={noteText}
          onChange={(e) => setNoteText(e.target.value)}
          className={inputClass}
        />
        {expandError && (
          <p className="mt-1 text-xs text-coral-dark">{expandError}</p>
        )}
        {noteText.trim().length < 10 && (
          <p className="mt-1 text-xs text-ink/70">Start typing your observation — AI expand appears once you have 10+ characters</p>
        )}
      </div>

      {/* ── Context field (running record, learning story, work sample, dev note) */}
      {typeConfig.contextLabel && (
        <div>
          <label className="block text-sm font-medium text-ink/70">
            {typeConfig.contextLabel}
            <span className="ml-1 font-normal text-ink/70">(optional)</span>
          </label>
          <textarea
            name="observation_context"
            rows={obsType === "developmental_note" || obsType === "learning_story" ? 3 : 2}
            placeholder={typeConfig.contextPlaceholder ?? ""}
            className={inputClass}
          />
        </div>
      )}

      {/* ── Photo ─────────────────────────────────────────────────────── */}
      <div>
        <p className="block text-sm font-medium text-ink/70">
          Photo{" "}
          {typeConfig.photoRecommended ? (
            <span className="font-normal text-sage-dark">(recommended for this format)</span>
          ) : (
            <span className="font-normal text-ink/70">(optional)</span>
          )}
        </p>
        {selectedChildren.some((c) => noPhotoConsentIds.includes(c.id)) && (
          <p role="note" className="mt-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            No current photo consent for{" "}
            <strong>{selectedChildren.filter((c) => noPhotoConsentIds.includes(c.id)).map((c) => c.first_name).join(", ")}</strong>.
            The note will be saved, but a photo won&apos;t be kept.
          </p>
        )}
        {selectedChildren.length > 1 && selectedChildren.some((c) => noGroupPhotoIds.includes(c.id) && !noPhotoConsentIds.includes(c.id)) && (
          <p role="note" className="mt-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Group photo: every family in the group sees it, and{" "}
            <strong>{selectedChildren.filter((c) => noGroupPhotoIds.includes(c.id) && !noPhotoConsentIds.includes(c.id)).map((c) => c.first_name).join(", ")}</strong>{" "}
            {selectedChildren.filter((c) => noGroupPhotoIds.includes(c.id) && !noPhotoConsentIds.includes(c.id)).length === 1 ? "doesn't" : "don't"}{" "}
            have consent for that. Photograph them separately, or leave them out of this group observation.
          </p>
        )}
        {!photosAllowed ? (
          <p className="mt-2 rounded-xl border border-dashed border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Photos of children can only be taken on a registered centre device (the law since 27 Feb 2026 bans
            personal phones). Write your note here, and add photos from a centre tablet.{" "}
            <a href="/devices" className="font-semibold underline">About centre devices</a>
          </p>
        ) : preview ? (
          <div className="relative mt-2 inline-block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={preview}
              alt="Preview"
              className="h-40 w-40 rounded-xl border border-coral-light object-cover"
            />
            <button
              type="button"
              onClick={openEditorForCurrentPhoto}
              className="absolute -left-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-ink/70 text-xs text-white"
              aria-label="Edit photo (crop or blur)"
              title="Crop or blur this photo"
            >
              ✎
            </button>
            <button
              type="button"
              onClick={clearPhoto}
              className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-coral-dark text-xs text-white"
              aria-label="Remove photo"
            >
              ×
            </button>
          </div>
        ) : (
          <label className="mt-2 flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-coral-light px-4 py-3 text-sm text-ink/70 hover:border-coral hover:text-ink/70">
            <span className="text-xl" aria-hidden>
              📷
            </span>
            <span>Tap to take a photo or choose from gallery</span>
            <input
              ref={fileRef}
              type="file"
              name="photo"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoChange}
              className="sr-only"
            />
          </label>
        )}
      </div>

      {/* ── EYLF outcomes ─────────────────────────────────────────────── */}
      {outcomes.length > 0 && (
        <div>
          <p className="text-sm font-medium text-ink/70">EYLF outcomes (optional)</p>
          <div className="mt-2 flex flex-wrap gap-3">
            {outcomes.map((o) => (
              <label
                key={o.id}
                title={o.sub_outcome_text}
                className="flex items-center gap-1.5 text-sm text-ink/70"
              >
                <input
                  type="checkbox"
                  name="eylf_codes"
                  value={o.code}
                  defaultChecked={defaultEylfCodes.includes(o.code)}
                />
                {o.code}
              </label>
            ))}
          </div>
        </div>
      )}

      <button
        type="submit"
        disabled={selectedIds.size === 0}
        className={`w-full ${primaryButtonClass} disabled:opacity-40`}
      >
        {selectedIds.size > 1
          ? `Log observation for ${selectedIds.size} children`
          : "Log observation"}
      </button>

      {editingFile && (
        <PhotoEditorModal
          file={editingFile}
          onSave={handleEditorSave}
          onCancel={handleEditorCancel}
        />
      )}
    </form>
  );
}
