// Swappable pictures on craft templates: puppets, stand-ups, bookmarks, story
// cubes and card fronts. Educators pick any picture from the hand-drawn
// library; the choice lives in the link (?pic=koala,wombat,-,...) so it
// prints, bookmarks and shares like the names and theme do. "-" = no picture.

import type { SheetSpec, CraftSpec } from "./catalogue";
import { CLIPART_ITEMS } from "@/lib/clipart";

const VALID = new Set(CLIPART_ITEMS.map((i) => i.id));
const BLANK = "-";

export interface PictureSlots {
  /** Current picture per slot ("" = empty). */
  slots: string[];
  /** Whether a slot may be left empty (blank cube faces). */
  allowBlank: boolean;
  /** What one slot is called on screen: "Puppet", "Side", "Front picture"... */
  noun: string;
}

export function pictureSlots(spec: SheetSpec): PictureSlots | null {
  if (spec.kind !== "craft") return null;
  const c = spec.craft;
  switch (c.type) {
    case "stick_puppets": case "finger_puppets": return { slots: [...c.pictures], allowBlank: false, noun: "Puppet" };
    case "standups": return { slots: [...c.pictures], allowBlank: false, noun: "Stand-up" };
    case "bookmarks": return { slots: [...c.pictures], allowBlank: false, noun: "Bookmark" };
    case "card": return { slots: [c.front], allowBlank: false, noun: "Front picture" };
    case "cube":
      // A dice (all dots) keeps its dots; picture cubes and the blank box can change
      if (c.faces.every((f) => typeof f === "number")) return null;
      return { slots: c.faces.map((f) => (typeof f === "string" ? f : "")), allowBlank: true, noun: "Side" };
    default: return null;
  }
}

export function withPictures(spec: SheetSpec, pics: string[]): SheetSpec {
  if (spec.kind !== "craft") return spec;
  const c = spec.craft;
  const craft: CraftSpec = (() => {
    switch (c.type) {
      case "stick_puppets": case "finger_puppets": case "standups": case "bookmarks": return { ...c, pictures: pics };
      case "card": return { ...c, front: pics[0] ?? c.front };
      case "cube": return { ...c, faces: pics };
      default: return c;
    }
  })();
  return { ...spec, craft };
}

/** Reads ?pic= from the link. Unknown ids fall back to the sheet's own picture. */
export function parsePictures(raw: string | undefined, current: PictureSlots | null): string[] | null {
  if (!raw || !current) return null;
  const asked = raw.split(",").slice(0, current.slots.length);
  return current.slots.map((orig, i) => {
    const a = (asked[i] ?? "").trim();
    if (a === BLANK && current.allowBlank) return "";
    return VALID.has(a) ? a : orig;
  });
}

export function encodePictures(pics: string[]): string {
  return pics.map((p) => p || BLANK).join(",");
}
