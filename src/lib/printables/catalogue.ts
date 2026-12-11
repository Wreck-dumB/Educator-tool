// The ready-made printables library: hundreds of print-ready worksheets for
// 3–5 year olds (Kindy / pre-Prep / Foundation readiness), built entirely
// from static data + procedural drawing. Opening, personalising or printing
// one never calls the AI and never spends a credit.
//
// Each entry is either
//   - a "sheet": one of the library's own renderers (src/app/worksheet/ready),
//     described by a SheetSpec, or
//   - a "classic": an existing /worksheet template (letter_trace, dot_to_dot,
//     matching_pairs...) with its content filled in here instead of by the AI.
//
// Skill areas follow common Australian school-readiness checklists (fine
// motor and pre-writing, scissor skills, visual perception and thinking,
// early number, letters and sounds, wellbeing) and the EYLF V2.0 outcomes.

import { PIXEL_DESIGNS, PICTURE_SEQUENCES, SOUND_GROUPS, isSymmetric, DOT_COPY_DESIGNS } from "./designs";
import { DOT_TO_DOT_SHAPES } from "@/lib/dotToDot";
import type { PrintTemplateType } from "@/lib/utils/printable";
import { themeFromText } from "./themes";
import { ALL_AGES_ENTRIES } from "./allAges";
import { CRAFT_ENTRIES } from "./crafts";

// ─── Spec types ───────────────────────────────────────────────────────────────
export type StrokeKind =
  | "vertical" | "horizontal" | "circle" | "cross" | "diagonal_down" | "diagonal_up"
  | "square" | "x" | "triangle" | "wave" | "zigzag" | "arches" | "cups" | "loops"
  | "steps" | "spiral";

/** Strokes drawn as one path from a start picture to an end picture. */
export const PATH_STROKES: StrokeKind[] = ["horizontal", "wave", "zigzag", "arches", "cups", "loops", "steps"];

export type TraceShape = "circle" | "square" | "triangle" | "rectangle" | "star" | "heart" | "oval" | "diamond" | "hexagon" | "pentagon";

export type CutKind =
  | "fringe" | "straight" | "wave" | "zigzag" | "steps" | "curve"
  | "circles" | "squares" | "triangles" | "stars" | "hearts" | "spiral";

export type SheetSpec =
  | { kind: "strokes"; rows: StrokeKind[] }
  | { kind: "shape_trace"; shapes: TraceShape[] }
  | { kind: "cutting"; rows: CutKind[] }
  | { kind: "pattern"; rows: { unit: number[]; shown: number }[] }
  | { kind: "ten_frame"; mode: "count" | "colour"; numbers: number[] }
  | { kind: "more_less"; mode: "more" | "fewer"; rows: [number, number][] }
  | { kind: "count_scene"; counts: number[] }
  | { kind: "shadow_match"; count: number }
  | { kind: "sequence"; sequenceId: string }
  | { kind: "size_order"; mode: "biggest" | "smallest" | "order" }
  | { kind: "pixel"; mode: "code" | "symmetry"; designId: string }
  | { kind: "copy_dots"; designIds: string[] }
  | { kind: "beginning_sound"; letters: string[] }
  | { kind: "symbol_hunt"; target: string; pool: string }
  | { kind: "playdough"; text: string }
  | { kind: "sticker_dots"; shapeId: string }
  | { kind: "shape_hunt"; shapes: TraceShape[] }
  | { kind: "grid_maze"; size: number; seed: number }
  | { kind: "draw_and_count"; numbers: number[] }
  // ─── All-ages additions (babies → school age) ───
  | { kind: "play_card"; card: PlayCardData }
  | { kind: "mini_cards"; cards: MiniCard[]; note?: string }
  | { kind: "hunt"; mode: "bingo" | "checklist"; items: HuntItem[]; note?: string }
  | { kind: "tracker"; rows: HuntItem[]; columns: string[]; note?: string }
  | { kind: "word_search"; words: string[]; size: number }
  | { kind: "project"; brief: ProjectBrief }
  | { kind: "high_contrast"; patterns: ContrastPattern[] }
  | { kind: "big_shape"; shapes: TraceShape[]; label?: string }
  | { kind: "word_table"; columns: string[]; rows: string[][]; note?: string }
  | { kind: "first_then" }
  // ─── Craft templates (crafts.ts): cut, fold, glue and build ───
  | { kind: "craft"; craft: CraftSpec; need: string[]; steps: string[] };

export type MaskAnimal =
  | "koala" | "kangaroo" | "lion" | "frog" | "cat" | "tiger" | "dog" | "bear" | "bunny" | "mouse" | "owl"
  | "dinosaur" | "echidna" | "platypus" | "butterfly" | "superhero";
export type EarStyle = "bunny" | "cat" | "koala" | "bear" | "mouse" | "kangaroo" | "reindeer" | "bee" | "dinosaur" | "unicorn";
export type OrnamentShape = "star" | "tree" | "bauble" | "bell" | "stocking" | "egg" | "heart";

/** A craft template. Picture ids come from the hand-drawn library (src/lib/clipart.ts). Labels may use {name}. */
export type CraftSpec =
  | { type: "mask"; animal: MaskAnimal }
  | { type: "crown"; style: "points" | "stars" | "hearts" | "waves"; label?: string; label2?: string }
  | { type: "headband"; ears: EarStyle; label?: string }
  | { type: "glasses"; style: "round" | "star" | "heart" | "sunnies" }
  | { type: "stick_puppets"; pictures: string[] }
  | { type: "finger_puppets"; pictures: string[] }
  | { type: "standups"; pictures: string[] }
  | { type: "bookmarks"; pictures: string[]; words: string[] }
  | { type: "medals"; labels: string[] }
  | { type: "cube"; faces: (string | number)[] }
  | { type: "house" }
  | { type: "vehicle"; vehicle: "car" | "bus" | "fire-truck" }
  | { type: "pinwheel" }
  | { type: "chain"; pattern: "plain" | "stripes" | "dots" | "zigzag" | "hearts" | "stars" | "numbers" | "rainbow" }
  | { type: "people_chain" }
  | { type: "card"; front: string; message: string; back?: string }
  | { type: "popup_card"; message: string }
  | { type: "lantern" }
  | { type: "basket"; decor: "eggs" | "flowers" }
  | { type: "envelope"; label?: string }
  | { type: "ornaments"; shapes: OrnamentShape[] }
  | { type: "diya" }
  | { type: "helicopters" }
  | { type: "rocket" };

/** An adult-led activity card (educator play card or family take-home card). */
export interface PlayCardData {
  emoji: string;
  need: string[];
  steps: string[];
  /** Words to say, questions to ask or a song to sing. */
  say: string[];
  /** What to look for: the learning / milestone you might notice. */
  lookFor: string[];
  easier?: string;
  harder?: string;
  safety?: string;
  /** Family cards get a "how did it go?" slip to send back to the centre. */
  returnSlip?: boolean;
}

export interface MiniCard { emoji: string; title: string; lines: string[] }
export interface HuntItem { emoji: string; label: string }
export interface ProjectBrief {
  emoji: string;
  challenge: string;
  materials: string[];
  rules: string[];
  /** Columns for the "test it" record table (first column is always the try number). */
  record: string[];
}
export type ContrastPattern = "stripes" | "bullseye" | "checks" | "spiral" | "dots" | "zigzag" | "face" | "star" | "waves";

export type SheetKind = SheetSpec["kind"];

/** Kinds whose pictures come from the chosen theme (so the theme can be swapped). */
export const THEMEABLE_KINDS: SheetKind[] = [
  "strokes", "pattern", "ten_frame", "more_less", "count_scene", "shadow_match", "size_order", "grid_maze",
];

export type CategoryId =
  | "crafts" | "occasions" | "baby-play" | "toddler-play" | "songs-games" | "outdoors" | "family" | "inclusion" | "oshc"
  | "pre-writing" | "scissors" | "fine-motor" | "maths" | "thinking" | "literacy" | "wellbeing";

export const CATEGORIES: { id: CategoryId; label: string; emoji: string; blurb: string }[] = [
  { id: "crafts", label: "Craft templates", emoji: "🎭", blurb: "Cut, fold, glue and build: masks, crowns, headbands, puppets, fold-up boxes, vehicles, a house and STEM models." },
  { id: "occasions", label: "Occasions & celebrations", emoji: "🎉", blurb: "Cards, decorations, lanterns, baskets, chains and crowns for birthdays, family days and celebrations through the year." },
  { id: "baby-play", label: "Baby play cards", emoji: "👶", blurb: "Adult-led play for 0–12 months: tummy time, high-contrast cards, sensory play, songs and serve-and-return talk." },
  { id: "toddler-play", label: "Toddler & twos play", emoji: "🧸", blurb: "Play cards and big, chunky sheets for 1–3 year olds: posting, stacking, scribbling, dab-a-dot and pretend play." },
  { id: "songs-games", label: "Songs, movement & group games", emoji: "🎵", blurb: "Cut-out song cards and group game cards for staff to keep on a ring — for every age." },
  { id: "outdoors", label: "Outdoors & nature", emoji: "🌿", blurb: "Nature hunts, bingo and Caring for Country activities for the yard, the park or a walk." },
  { id: "family", label: "Family & home play", emoji: "🏡", blurb: "Take-home play cards, parent–child challenges and trackers, with a slip that brings home learning back to the centre." },
  { id: "inclusion", label: "Inclusion & routines", emoji: "🤝", blurb: "Visual routine cards, first–then boards, choice cards and home-language word sheets." },
  { id: "oshc", label: "School age (OSHC)", emoji: "🛹", blurb: "My Time, Our Place: STEM challenges, puzzles, club planning, team games and projects for 5–12 year olds." },
  { id: "pre-writing", label: "Pre-writing & tracing", emoji: "✏️", blurb: "Lines, curves and shapes in the order children usually master them, then letters and numbers." },
  { id: "scissors", label: "Scissor skills", emoji: "✂️", blurb: "From snipping fringes to cutting curves and shapes." },
  { id: "fine-motor", label: "Fine motor & hands-on", emoji: "🖐️", blurb: "Playdough mats, sticker dots, dot copying, dot-to-dots and mazes." },
  { id: "maths", label: "Early maths", emoji: "🔢", blurb: "Counting, ten frames, more and fewer, shapes and patterns." },
  { id: "thinking", label: "Thinking & puzzles", emoji: "🧩", blurb: "Matching, sequencing, odd one out, symmetry and colour by code." },
  { id: "literacy", label: "Letters & sounds", emoji: "🔤", blurb: "Beginning sounds, letter hunts, letter colouring and rhymes." },
  { id: "wellbeing", label: "Feelings & me", emoji: "💛", blurb: "Feelings, drawing about me and my world." },
];

export type AgeBand = "0+" | "1+" | "2+" | "3+" | "4+" | "5+" | "6+" | "8+";

/** The age groups an early childhood service plans for (EYLF birth–5, MTOP school age). */
export type StageId = "babies" | "toddlers" | "twos" | "preschool" | "school-age";

export const STAGES: { id: StageId; label: string; ages: string; emoji: string; framework: string }[] = [
  { id: "babies", label: "Babies", ages: "0–12 months", emoji: "👶", framework: "EYLF" },
  { id: "toddlers", label: "Toddlers", ages: "1–2 years", emoji: "🧸", framework: "EYLF" },
  { id: "twos", label: "Twos", ages: "2–3 years", emoji: "🎨", framework: "EYLF" },
  { id: "preschool", label: "Preschool / Kindy", ages: "3–5 years", emoji: "🎒", framework: "EYLF" },
  { id: "school-age", label: "School age (OSHC)", ages: "5–12 years", emoji: "🛹", framework: "MTOP" },
];

/** Who uses the sheet: a child does it, an educator leads it, or a family takes it home. */
export type Audience = "child" | "educator" | "family";

export const AUDIENCES: { id: Audience; label: string; emoji: string }[] = [
  { id: "child", label: "Children's sheets", emoji: "✏️" },
  { id: "educator", label: "Educator play & game cards", emoji: "🧑‍🏫" },
  { id: "family", label: "Family take-home", emoji: "🏡" },
];

const STAGE_FOR_AGE: Record<AgeBand, StageId> = {
  "0+": "babies", "1+": "toddlers", "2+": "twos", "3+": "preschool", "4+": "preschool", "5+": "preschool",
  "6+": "school-age", "8+": "school-age",
};

export const AGE_LABEL: Record<AgeBand, string> = {
  "0+": "0–12 months", "1+": "1–2 years", "2+": "2–3 years", "3+": "3+", "4+": "4+", "5+": "5+", "6+": "6+", "8+": "8+",
};

export function stagesOf(entry: PrintableEntry): StageId[] {
  return entry.stages ?? [STAGE_FOR_AGE[entry.age]];
}

export function audienceOf(entry: PrintableEntry): Audience {
  return entry.audience ?? "child";
}

/** "0–12 months", "2–3 years · also preschool", "3+"... for cards and sheet footers. */
export function ageLabel(entry: PrintableEntry): string {
  const stages = stagesOf(entry);
  if (stages.length > 1) {
    const first = STAGES.find((s) => s.id === stages[0])!;
    const last = STAGES.find((s) => s.id === stages[stages.length - 1])!;
    return `${first.ages.split("–")[0]}–${last.ages.split("–")[1]}`;
  }
  return AGE_LABEL[entry.age];
}

interface EntryBase {
  id: string;
  title: string;
  category: CategoryId;
  age: AgeBand;
  /** Age groups the sheet suits, youngest first. Defaults to the one the age falls in. */
  stages?: StageId[];
  /** Defaults to "child". */
  audience?: Audience;
  skills: string[];
  /** One line for the educator: what the child does. */
  description: string;
  /** EYLF V2.0 learning outcome codes most relevant to the sheet. */
  eylf: string[];
}

export interface SheetEntry extends EntryBase {
  source: "sheet";
  spec: SheetSpec;
  /** Default theme for themeable kinds. */
  theme?: string;
}

export interface ClassicEntry extends EntryBase {
  source: "classic";
  template: PrintTemplateType;
  params: Record<string, string | string[]>;
}

export type PrintableEntry = SheetEntry | ClassicEntry;

export function isThemeable(entry: PrintableEntry): boolean {
  return entry.source === "sheet" && THEMEABLE_KINDS.includes(entry.spec.kind);
}

/** Classic templates that print one page per child name. */
const CLASSIC_NAME_TEMPLATES: PrintTemplateType[] = ["letter_colouring", "drawing_frame", "writing_lines", "name_trace", "name_colouring", "name_label"];

export function supportsNames(entry: PrintableEntry): boolean {
  if (audienceOf(entry) === "educator") return false;
  return entry.source === "sheet" || CLASSIC_NAME_TEMPLATES.includes(entry.template);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const entries: PrintableEntry[] = [];
const sheet = (e: Omit<SheetEntry, "source">) => entries.push({ ...e, source: "sheet" });
const classic = (e: Omit<ClassicEntry, "source">) => entries.push({ ...e, source: "classic" });

const THEME_ROTATION = ["aussie", "garden", "beach", "transport", "farm", "space", "dinosaurs", "food", "weather"];
const themeAt = (i: number) => THEME_ROTATION[i % THEME_ROTATION.length];

// ═══ PRE-WRITING & TRACING ═══════════════════════════════════════════════════
const STROKE_LABEL: Record<StrokeKind, string> = {
  vertical: "Up and down lines", horizontal: "Across lines", circle: "Circles", cross: "Crosses",
  diagonal_down: "Slanted lines", diagonal_up: "Slanted lines (other way)", square: "Squares", x: "X shapes",
  triangle: "Triangles", wave: "Wavy lines", zigzag: "Zigzags", arches: "Bridges (arches)", cups: "Cups (u shapes)",
  loops: "Loops", steps: "Steps", spiral: "Spirals",
};

// Single-stroke sheets, in the usual developmental order (vertical, horizontal,
// circle, cross, diagonals, square, X, triangle), then the joining patterns
// that lead into handwriting.
const STROKE_ORDER: { kind: StrokeKind; age: AgeBand }[] = [
  { kind: "vertical", age: "3+" }, { kind: "horizontal", age: "3+" }, { kind: "circle", age: "3+" },
  { kind: "cross", age: "4+" }, { kind: "diagonal_down", age: "4+" }, { kind: "diagonal_up", age: "4+" },
  { kind: "square", age: "4+" }, { kind: "x", age: "4+" }, { kind: "triangle", age: "5+" },
  { kind: "wave", age: "3+" }, { kind: "zigzag", age: "4+" }, { kind: "arches", age: "4+" },
  { kind: "cups", age: "4+" }, { kind: "loops", age: "5+" }, { kind: "steps", age: "4+" }, { kind: "spiral", age: "4+" },
];

STROKE_ORDER.forEach(({ kind, age }, i) => {
  sheet({
    id: `strokes-${kind.replace("_", "-")}`,
    title: `Pre-writing: ${STROKE_LABEL[kind]}`,
    category: "pre-writing", age,
    skills: ["pre-writing", "pencil control", "fine motor"],
    description: PATH_STROKES.includes(kind)
      ? `Trace each ${STROKE_LABEL[kind].toLowerCase().replace(/s$/, "")} from the green dot to help each picture reach its friend.`
      : `Trace the dotted ${STROKE_LABEL[kind].toLowerCase()} — start at the green dot. The first one shows how.`,
    eylf: ["4.2", "3.2"],
    spec: { kind: "strokes", rows: [kind, kind, kind, kind, kind] },
    theme: themeAt(i),
  });
});

const STROKE_MIXES: { id: string; title: string; age: AgeBand; rows: StrokeKind[] }[] = [
  { id: "first-lines", title: "Pre-writing mix: first lines", age: "3+", rows: ["vertical", "horizontal", "horizontal", "vertical", "circle"] },
  { id: "straight-and-round", title: "Pre-writing mix: straight and round", age: "4+", rows: ["vertical", "circle", "cross", "horizontal", "circle"] },
  { id: "slants", title: "Pre-writing mix: slanted lines", age: "4+", rows: ["diagonal_down", "diagonal_up", "x", "zigzag", "triangle"] },
  { id: "bumpy-roads", title: "Pre-writing mix: bumpy roads", age: "4+", rows: ["wave", "arches", "cups", "zigzag", "steps"] },
  { id: "shapes", title: "Pre-writing mix: shapes", age: "5+", rows: ["circle", "square", "triangle", "cross", "x"] },
  { id: "ready-for-letters", title: "Pre-writing mix: ready for letters", age: "5+", rows: ["arches", "cups", "loops", "spiral", "zigzag"] },
];
STROKE_MIXES.forEach((m, i) => {
  sheet({
    id: `strokes-mix-${m.id}`, title: m.title, category: "pre-writing", age: m.age,
    skills: ["pre-writing", "pencil control", "fine motor"],
    description: "A mix of tracing rows — great for a warm-up before drawing or writing.",
    eylf: ["4.2", "3.2"],
    spec: { kind: "strokes", rows: m.rows }, theme: themeAt(i + 3),
  });
});

const SHAPE_SETS: { id: string; title: string; age: AgeBand; shapes: TraceShape[] }[] = [
  { id: "basic", title: "Trace & colour: circle, square, triangle", age: "3+", shapes: ["circle", "square", "triangle", "circle", "square", "triangle"] },
  { id: "more", title: "Trace & colour: rectangle, oval, diamond", age: "4+", shapes: ["rectangle", "oval", "diamond", "rectangle", "oval", "diamond"] },
  { id: "fun", title: "Trace & colour: star, heart and friends", age: "4+", shapes: ["star", "heart", "circle", "star", "heart", "square"] },
  { id: "tricky", title: "Trace & colour: hexagon, pentagon, star", age: "5+", shapes: ["hexagon", "pentagon", "star", "diamond", "hexagon", "pentagon"] },
  { id: "all", title: "Trace & colour: all the shapes", age: "4+", shapes: ["circle", "square", "triangle", "rectangle", "oval", "star"] },
];
SHAPE_SETS.forEach((s) => {
  sheet({
    id: `shape-trace-${s.id}`, title: s.title, category: "pre-writing", age: s.age,
    skills: ["shapes", "pencil control", "fine motor"],
    description: "Trace each dotted shape, say its name, then colour it in.",
    eylf: ["4.2", "5.4"],
    spec: { kind: "shape_trace", shapes: s.shapes },
  });
});

// Letters: upper + lower case together, A–Z
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
ALPHABET.forEach((L) => {
  classic({
    id: `letter-trace-${L.toLowerCase()}`, title: `Letter tracing: ${L} ${L.toLowerCase()}`,
    category: "pre-writing", age: "4+",
    skills: ["letter formation", "pencil control", "letters"],
    description: `Trace capital ${L} and small ${L.toLowerCase()}, then have a go on your own.`,
    eylf: ["5.4", "4.2"],
    template: "letter_trace",
    params: { title: `Let's write ${L} ${L.toLowerCase()}`, letter_text: `${L}${L.toLowerCase()}` },
  });
});
// Numbers 0–20
for (let n = 0; n <= 20; n++) {
  classic({
    id: `number-trace-${n}`, title: `Number tracing: ${n}`, category: "pre-writing", age: n <= 10 ? "4+" : "5+",
    skills: ["number formation", "pencil control", "numbers"],
    description: `Trace the number ${n}, then write it on your own.`,
    eylf: ["5.4", "4.2"],
    template: "letter_trace",
    params: { title: `Let's write ${n}`, letter_text: String(n) },
  });
}
classic({
  id: "my-name-trace", title: "Trace my name", category: "pre-writing", age: "4+",
  skills: ["name writing", "letter formation"],
  description: "The child's own name to trace — add one or many names, one page each.",
  eylf: ["1.3", "5.4"],
  template: "name_trace", params: { title: "I can write my name" },
});

// ═══ SCISSOR SKILLS ══════════════════════════════════════════════════════════
const CUT_LEVELS: { id: string; title: string; age: AgeBand; rows: CutKind[]; description: string }[] = [
  { id: "1-snip", title: "Scissors level 1: snip the fringe", age: "3+", rows: ["fringe", "fringe", "fringe", "fringe"], description: "Short snips along each strip — the first step with scissors." },
  { id: "2-straight", title: "Scissors level 2: straight lines", age: "3+", rows: ["straight", "straight", "straight", "straight", "straight"], description: "Cut along the thick straight lines from the scissors to the end." },
  { id: "3-gentle-curves", title: "Scissors level 3: gentle curves", age: "4+", rows: ["curve", "wave", "curve", "wave", "curve"], description: "Cut along gentle curves and waves, turning the paper with your helper hand." },
  { id: "4-corners", title: "Scissors level 4: zigzags and corners", age: "4+", rows: ["zigzag", "steps", "zigzag", "steps", "zigzag"], description: "Stop, turn and keep cutting at each corner." },
  { id: "5-circles", title: "Scissors level 5: circles", age: "4+", rows: ["circles", "circles"], description: "Cut out the circles — keep turning the paper as you go." },
  { id: "6-shapes", title: "Scissors level 6: squares and triangles", age: "5+", rows: ["squares", "triangles"], description: "Cut out the shapes with sharp corners." },
  { id: "7-stars-hearts", title: "Scissors level 7: stars and hearts", age: "5+", rows: ["hearts", "stars"], description: "Tricky shapes with points and curves." },
  { id: "8-spiral", title: "Scissors level 8: snake spiral", age: "5+", rows: ["spiral"], description: "Cut round and round the spiral to make a long snake." },
  { id: "mix-lines", title: "Scissors practice: mixed lines", age: "4+", rows: ["straight", "wave", "zigzag", "curve", "steps"], description: "One of every kind of line — a quick check of cutting skills." },
  { id: "mix-shapes", title: "Scissors practice: mixed shapes", age: "5+", rows: ["circles", "triangles"], description: "Circles and triangles to cut and use in a collage." },
];
CUT_LEVELS.forEach((c) => {
  sheet({
    id: `scissors-${c.id}`, title: c.title, category: "scissors", age: c.age,
    skills: ["scissor skills", "bilateral coordination", "fine motor"],
    description: c.description, eylf: ["3.2", "4.2"],
    spec: { kind: "cutting", rows: c.rows },
  });
});

// ═══ FINE MOTOR & HANDS-ON ═══════════════════════════════════════════════════
for (let n = 0; n <= 10; n++) {
  sheet({
    id: `playdough-number-${n}`, title: `Playdough mat: number ${n}`, category: "fine-motor", age: "3+", stages: n <= 5 ? ["twos", "preschool"] : undefined,
    skills: ["fine motor", "hand strength", "counting"],
    description: n === 0
      ? "Roll a playdough snake to make 0 — zero balls to roll!"
      : `Roll snakes to make the number ${n}, then roll ${n} little balls for the circles.`,
    eylf: ["3.2", "5.4"],
    spec: { kind: "playdough", text: String(n) },
  });
}
ALPHABET.forEach((L) => {
  sheet({
    id: `playdough-letter-${L.toLowerCase()}`, title: `Playdough mat: letter ${L} ${L.toLowerCase()}`, category: "fine-motor", age: "4+",
    skills: ["fine motor", "hand strength", "letters"],
    description: `Roll playdough snakes to build ${L} and ${L.toLowerCase()} on top of the outlines.`,
    eylf: ["3.2", "5.4"],
    spec: { kind: "playdough", text: `${L}${L.toLowerCase()}` },
  });
});

DOT_TO_DOT_SHAPES.forEach((shape) => {
  sheet({
    id: `sticker-dots-${shape.id}`, title: `Sticker dots: ${shape.label.toLowerCase()}`, category: "fine-motor", age: "3+", stages: ["twos", "preschool"],
    skills: ["pincer grip", "fine motor", "hand–eye coordination"],
    description: "Put a small sticker, a dab of paint or a pom-pom on every dot to make the picture.",
    eylf: ["3.2", "4.2"],
    spec: { kind: "sticker_dots", shapeId: shape.id },
  });
  classic({
    id: `dot-to-dot-${shape.id}`, title: `Dot-to-dot: ${shape.label.toLowerCase()}`, category: "fine-motor", age: "4+",
    skills: ["number order", "pencil control", "counting"],
    description: "Join the dots in number order to find the picture.",
    eylf: ["4.2", "5.4"],
    template: "dot_to_dot",
    params: { title: "Join the dots", shape: shape.id },
  });
});

const copy3 = DOT_COPY_DESIGNS.filter((d) => d.size === 3).map((d) => d.id);
const copy4 = DOT_COPY_DESIGNS.filter((d) => d.size === 4).map((d) => d.id);
const COPY_SETS: { id: string; title: string; age: AgeBand; ids: string[] }[] = [
  { id: "1", title: "Copy the dots: level 1", age: "4+", ids: copy3.slice(0, 4) },
  { id: "2", title: "Copy the dots: level 2", age: "4+", ids: copy3.slice(4, 8) },
  { id: "3", title: "Copy the dots: level 3", age: "5+", ids: copy3.slice(8, 12) },
  { id: "4", title: "Copy the dots: level 4", age: "5+", ids: [...copy3.slice(12, 14), ...copy4.slice(0, 2)] },
  { id: "5", title: "Copy the dots: level 5", age: "5+", ids: copy4.slice(2, 6) },
  { id: "6", title: "Copy the dots: level 6", age: "5+", ids: copy4.slice(6, 10) },
];
COPY_SETS.forEach((c) => {
  sheet({
    id: `copy-dots-${c.id}`, title: c.title, category: "fine-motor", age: c.age,
    skills: ["visual–motor integration", "copying", "pencil control"],
    description: "Look at the picture on the left and draw the same lines on the empty dots.",
    eylf: ["4.2", "4.1"],
    spec: { kind: "copy_dots", designIds: c.ids },
  });
});

const MAZES: { size: number; age: AgeBand; label: string }[] = [
  { size: 4, age: "3+", label: "tiny" }, { size: 5, age: "4+", label: "easy" },
  { size: 6, age: "4+", label: "medium" }, { size: 8, age: "5+", label: "tricky" },
];
MAZES.forEach((m, mi) => {
  for (let v = 0; v < 3; v++) {
    sheet({
      id: `maze-${m.label}-${v + 1}`, title: `Maze (${m.label}) ${v + 1}`, category: "fine-motor", age: m.age,
      skills: ["problem solving", "pencil control", "planning"],
      description: "Find the way through the maze without crossing a wall.",
      eylf: ["4.1", "4.2"],
      spec: { kind: "grid_maze", size: m.size, seed: 101 + mi * 17 + v * 7 },
      theme: themeAt(mi * 3 + v),
    });
  }
});

[["🐝", "🌼"], ["🚗", "🏠"], ["🦘", "🌿"], ["🐠", "🐚"], ["🚀", "🌙"], ["🐶", "🦴"]].forEach(([a, b], i) => {
  classic({
    id: `trace-path-${i + 1}`, title: `Trace the path ${i + 1}`, category: "fine-motor", age: "3+",
    skills: ["pencil control", "pre-writing"],
    description: "Stay between the lines on the way from start to finish.",
    eylf: ["4.2"],
    template: "trace_maze", params: { title: "Follow the path", maze_start: a, maze_end: b },
  });
});

// ═══ EARLY MATHS ═════════════════════════════════════════════════════════════
const TEN_FRAMES: { id: string; title: string; age: AgeBand; mode: "count" | "colour"; numbers: number[] }[] = [
  { id: "count-1-5", title: "Ten frames: count to 5", age: "3+", mode: "count", numbers: [2, 4, 1, 5, 3] },
  { id: "count-6-10", title: "Ten frames: count 6 to 10", age: "4+", mode: "count", numbers: [7, 10, 6, 9, 8] },
  { id: "count-mixed", title: "Ten frames: count 1 to 10", age: "4+", mode: "count", numbers: [3, 8, 5, 10, 1] },
  { id: "colour-1-5", title: "Ten frames: colour to 5", age: "3+", mode: "colour", numbers: [3, 1, 5, 2, 4] },
  { id: "colour-6-10", title: "Ten frames: colour 6 to 10", age: "4+", mode: "colour", numbers: [6, 9, 7, 10, 8] },
  { id: "colour-mixed", title: "Ten frames: colour 1 to 10", age: "5+", mode: "colour", numbers: [4, 7, 2, 9, 6] },
];
TEN_FRAMES.forEach((f, i) => {
  sheet({
    id: `ten-frame-${f.id}`, title: f.title, category: "maths", age: f.age,
    skills: ["counting", "subitising", "number"],
    description: f.mode === "count" ? "Count the pictures in each ten frame and write how many." : "Colour in the right number of boxes in each ten frame.",
    eylf: ["4.2", "5.4"],
    spec: { kind: "ten_frame", mode: f.mode, numbers: f.numbers }, theme: themeAt(i),
  });
});

const MORE_LESS: { id: string; title: string; age: AgeBand; mode: "more" | "fewer"; rows: [number, number][] }[] = [
  { id: "more-1", title: "Which has more? (to 5)", age: "3+", mode: "more", rows: [[2, 5], [4, 1], [3, 5], [1, 3]] },
  { id: "more-2", title: "Which has more? (to 10)", age: "4+", mode: "more", rows: [[6, 9], [8, 4], [5, 7], [10, 7]] },
  { id: "fewer-1", title: "Which has fewer? (to 5)", age: "4+", mode: "fewer", rows: [[5, 2], [1, 4], [3, 5], [4, 2]] },
  { id: "fewer-2", title: "Which has fewer? (to 10)", age: "5+", mode: "fewer", rows: [[9, 6], [4, 8], [7, 10], [6, 3]] },
];
MORE_LESS.forEach((m, i) => {
  sheet({
    id: `more-less-${m.id}`, title: m.title, category: "maths", age: m.age,
    skills: ["comparing", "counting", "number sense"],
    description: `Circle the box in each row that has ${m.mode}.`,
    eylf: ["4.1", "5.4"],
    spec: { kind: "more_less", mode: m.mode, rows: m.rows }, theme: themeAt(i + 2),
  });
});

const SCENES: { id: string; age: AgeBand; counts: number[] }[] = [
  { id: "1", age: "3+", counts: [2, 3, 1] },
  { id: "2", age: "3+", counts: [4, 2, 3] },
  { id: "3", age: "4+", counts: [5, 3, 4, 2] },
  { id: "4", age: "4+", counts: [6, 4, 2, 5] },
  { id: "5", age: "5+", counts: [7, 5, 8, 3] },
  { id: "6", age: "5+", counts: [9, 6, 4, 7, 3] },
];
SCENES.forEach((s, i) => {
  sheet({
    id: `count-scene-${s.id}`, title: `I spy and count ${s.id}`, category: "maths", age: s.age,
    skills: ["counting", "visual scanning", "one-to-one correspondence"],
    description: "Find every picture in the scene, count each kind and write how many.",
    eylf: ["4.2", "5.4"],
    spec: { kind: "count_scene", counts: s.counts }, theme: themeAt(i + 1),
  });
});

const DRAW_COUNT: { id: string; age: AgeBand; numbers: number[] }[] = [
  { id: "1-5", age: "4+", numbers: [1, 2, 3, 4, 5, 3] },
  { id: "1-10", age: "5+", numbers: [6, 2, 8, 4, 10, 7] },
];
DRAW_COUNT.forEach((d) => {
  sheet({
    id: `draw-and-count-${d.id}`, title: `Draw the right amount (${d.id.replace("-", " to ")})`, category: "maths", age: d.age,
    skills: ["counting", "number recognition", "drawing"],
    description: "Read the number in each box and draw that many dots, balls or anything you like.",
    eylf: ["5.4", "4.2"],
    spec: { kind: "draw_and_count", numbers: d.numbers },
  });
});

const SHAPE_HUNTS: { id: string; title: string; age: AgeBand; shapes: TraceShape[] }[] = [
  { id: "1", title: "Shape hunt: circles, squares, triangles", age: "3+", shapes: ["circle", "square", "triangle"] },
  { id: "2", title: "Shape hunt: four shapes", age: "4+", shapes: ["circle", "square", "triangle", "star"] },
  { id: "3", title: "Shape hunt: five shapes", age: "5+", shapes: ["circle", "square", "triangle", "heart", "rectangle"] },
];
SHAPE_HUNTS.forEach((h) => {
  sheet({
    id: `shape-hunt-${h.id}`, title: h.title, category: "maths", age: h.age,
    skills: ["shapes", "visual scanning", "counting"],
    description: "Colour each kind of shape using the key, then count how many of each.",
    eylf: ["4.2", "5.4"],
    spec: { kind: "shape_hunt", shapes: h.shapes },
  });
});

const PATTERNS: { id: string; title: string; age: AgeBand; rows: { unit: number[]; shown: number }[] }[] = [
  { id: "ab-1", title: "Patterns: AB", age: "3+", rows: [{ unit: [0, 1], shown: 5 }, { unit: [2, 3], shown: 5 }, { unit: [4, 5], shown: 5 }, { unit: [1, 6], shown: 5 }] },
  { id: "ab-2", title: "Patterns: AB (start in the middle)", age: "4+", rows: [{ unit: [3, 0], shown: 4 }, { unit: [5, 2], shown: 5 }, { unit: [6, 1], shown: 4 }, { unit: [7, 4], shown: 5 }] },
  { id: "aab", title: "Patterns: AAB", age: "4+", rows: [{ unit: [0, 0, 1], shown: 5 }, { unit: [2, 2, 3], shown: 5 }, { unit: [4, 4, 5], shown: 5 }, { unit: [6, 6, 7], shown: 5 }] },
  { id: "abb", title: "Patterns: ABB", age: "4+", rows: [{ unit: [0, 1, 1], shown: 5 }, { unit: [2, 3, 3], shown: 5 }, { unit: [4, 5, 5], shown: 5 }, { unit: [6, 7, 7], shown: 5 }] },
  { id: "abc", title: "Patterns: ABC", age: "5+", rows: [{ unit: [0, 1, 2], shown: 6 }, { unit: [3, 4, 5], shown: 6 }, { unit: [6, 7, 0], shown: 5 }, { unit: [1, 3, 5], shown: 6 }] },
  { id: "aabb", title: "Patterns: AABB", age: "5+", rows: [{ unit: [0, 0, 1, 1], shown: 6 }, { unit: [2, 2, 3, 3], shown: 5 }, { unit: [4, 4, 5, 5], shown: 6 }, { unit: [6, 6, 7, 7], shown: 5 }] },
  { id: "mixed", title: "Patterns: mixed", age: "5+", rows: [{ unit: [0, 1], shown: 5 }, { unit: [2, 2, 3], shown: 5 }, { unit: [4, 5, 6], shown: 6 }, { unit: [7, 7, 1, 1], shown: 6 }] },
];
PATTERNS.forEach((p, i) => {
  sheet({
    id: `pattern-${p.id}`, title: p.title, category: "maths", age: p.age,
    skills: ["patterns", "prediction", "logical thinking"],
    description: "Say each pattern out loud, then draw (or cut and glue) what comes next.",
    eylf: ["4.1", "5.4"],
    spec: { kind: "pattern", rows: p.rows }, theme: themeAt(i),
  });
});

const COUNTING_GROUPS: { id: string; title: string; age: AgeBand; groups: string[] }[] = [
  { id: "aussie", title: "Count the Aussie animals", age: "3+", groups: ["🦘|kangaroos|3", "🐨|koalas|2", "🦜|parrots|5", "🐢|turtles|4"] },
  { id: "beach", title: "Count at the beach", age: "4+", groups: ["🐚|shells|6", "🦀|crabs|4", "🐠|fish|7", "⛱️|umbrellas|2"] },
  { id: "fruit", title: "Count the fruit", age: "4+", groups: ["🍎|apples|5", "🍌|bananas|3", "🍓|strawberries|8", "🥭|mangoes|6"] },
  { id: "bugs", title: "Count the bugs", age: "5+", groups: ["🐞|ladybirds|9", "🐝|bees|7", "🐜|ants|10", "🦋|butterflies|6"] },
];
COUNTING_GROUPS.forEach((g) => {
  classic({
    id: `counting-${g.id}`, title: g.title, category: "maths", age: g.age,
    skills: ["counting", "number writing"],
    description: "Count each group and write the number in the box.",
    eylf: ["4.2", "5.4"],
    template: "counting_groups", params: { title: g.title, cg: g.groups },
  });
});

// ═══ THINKING & PUZZLES ══════════════════════════════════════════════════════
const SHADOW_SETS = ["aussie", "beach", "garden", "farm", "transport", "food", "space", "dinosaurs"];
SHADOW_SETS.forEach((theme, i) => {
  sheet({
    id: `shadow-match-${theme}`, title: `Shadow match ${i + 1}`, category: "thinking", age: i < 3 ? "3+" : "4+",
    skills: ["visual discrimination", "matching"],
    description: "Draw a line from each picture to its shadow.",
    eylf: ["4.1", "4.2"],
    spec: { kind: "shadow_match", count: i < 3 ? 4 : 5 }, theme,
  });
});

PICTURE_SEQUENCES.forEach((seq) => {
  sheet({
    id: `sequence-${seq.id}`, title: `What happens next: ${seq.label}`, category: "thinking",
    age: seq.steps.length > 4 ? "5+" : "4+",
    skills: ["sequencing", "storytelling", "scissor skills"],
    description: "Cut out the pictures, put them in order and glue them in the numbered boxes. Talk about what happens.",
    eylf: ["4.1", "5.1"],
    spec: { kind: "sequence", sequenceId: seq.id },
  });
});

(["biggest", "smallest", "order"] as const).forEach((mode, i) => {
  sheet({
    id: `size-${mode}`, title: mode === "order" ? "Small, medium, big: put in order" : `Circle the ${mode}`, category: "thinking",
    age: mode === "order" ? "4+" : "3+",
    skills: ["comparing size", "measurement", "visual discrimination"],
    description: mode === "order" ? "Write 1, 2, 3 under each picture from smallest to biggest." : `Circle the ${mode} picture in each row.`,
    eylf: ["4.1", "5.4"],
    spec: { kind: "size_order", mode }, theme: themeAt(i + 4),
  });
});

PIXEL_DESIGNS.forEach((d) => {
  sheet({
    id: `colour-by-code-${d.id}`, title: `Colour by number: ${d.label.toLowerCase()}`, category: "thinking", age: "4+",
    skills: ["number recognition", "following a key", "fine motor"],
    description: "Colour each square using the colour key to find the picture.",
    eylf: ["4.2", "5.4"],
    spec: { kind: "pixel", mode: "code", designId: d.id },
  });
  if (isSymmetric(d.rows)) {
    sheet({
      id: `symmetry-${d.id}`, title: `Finish the other half: ${d.label.toLowerCase()}`, category: "thinking", age: "5+",
      skills: ["symmetry", "spatial reasoning", "visual perception"],
      description: "Colour the empty side so it matches the other side, like a mirror.",
      eylf: ["4.1", "4.2"],
      spec: { kind: "pixel", mode: "symmetry", designId: d.id },
    });
  }
});

const ODD_ONE_OUT: { same: string; different: string; age: AgeBand }[] = [
  { same: "cat", different: "dog", age: "3+" }, { same: "star", different: "heart", age: "3+" },
  { same: "frog", different: "fish", age: "3+" }, { same: "tree", different: "flower", age: "3+" },
  { same: "balloon", different: "ball", age: "4+" }, { same: "sun", different: "cloud", age: "3+" },
  { same: "rocket", different: "car", age: "3+" }, { same: "circle", different: "square", age: "3+" },
];
ODD_ONE_OUT.forEach((o, i) => {
  classic({
    id: `odd-one-out-${i + 1}`, title: `Odd one out ${i + 1}`, category: "thinking", age: o.age,
    skills: ["visual discrimination", "classifying"],
    description: "Circle the picture that is different. Can you say why?",
    eylf: ["4.1"],
    template: "odd_one_out", params: { title: "Which one is different?", same: [o.same, o.same, o.same], different: o.different },
  });
});

const MATCHING: { id: string; title: string; age: AgeBand; left: string[]; right: string[] }[] = [
  { id: "animal-homes", title: "Match the animal to its home", age: "4+", left: ["🐝 bee", "🐦 bird", "🐟 fish", "🐨 koala", "🐶 dog"], right: ["🍯 hive", "🪺 nest", "🌊 sea", "🌳 gum tree", "🏠 kennel"] },
  { id: "mums-babies", title: "Mums and babies", age: "4+", left: ["🐄 cow", "🐔 hen", "🐑 sheep", "🐴 horse", "🦘 kangaroo"], right: ["calf", "chick", "lamb", "foal", "joey"] },
  { id: "goes-together", title: "What goes together?", age: "3+", left: ["🧦 sock", "🪥 toothbrush", "🍞 bread", "🔑 key", "⚽ ball"], right: ["👟 shoe", "🦷 tooth", "🧈 butter", "🚪 door", "🥅 goal"] },
  { id: "opposites", title: "Match the opposites", age: "5+", left: ["⬆️ up", "🔥 hot", "☀️ day", "😀 happy", "🐘 big"], right: ["⬇️ down", "🧊 cold", "🌙 night", "😢 sad", "🐭 small"] },
  { id: "rhymes", title: "Match the rhymes", age: "5+", left: ["🐱 cat", "🐝 bee", "🦊 fox", "🐌 snail", "⭐ star"], right: ["🎩 hat", "🌳 tree", "📦 box", "🪣 pail", "🚗 car"] },
  { id: "weather-clothes", title: "Dress for the weather", age: "4+", left: ["☀️ sunny", "🌧️ rainy", "❄️ cold", "🏖️ beach"], right: ["👒 sunhat", "🌂 umbrella", "🧣 scarf", "🩱 swimmers"] },
  { id: "jobs-tools", title: "Who uses this?", age: "5+", left: ["👩‍🚒 firefighter", "👨‍🍳 chef", "👩‍⚕️ doctor", "👨‍🌾 farmer"], right: ["🚒 fire truck", "🍳 frying pan", "🩺 stethoscope", "🚜 tractor"] },
  { id: "numbers-dots", title: "Match numbers to dots", age: "4+", left: ["1", "2", "3", "4", "5"], right: ["●", "● ●", "● ● ●", "● ● ● ●", "● ● ● ● ●"] },
];
MATCHING.forEach((m) => {
  classic({
    id: `matching-${m.id}`, title: m.title, category: m.id === "rhymes" ? "literacy" : m.id === "numbers-dots" ? "maths" : "thinking", age: m.age,
    skills: ["matching", "vocabulary", "reasoning"],
    description: "Draw a line to join each pair. Talk about why they go together.",
    eylf: ["4.1", "5.1"],
    template: "matching_pairs", params: { title: m.title, ml: m.left, mr: m.right },
  });
});

const CUT_SORT: { id: string; title: string; groups: string[]; age: AgeBand }[] = [
  { id: "animals-nature", title: "Sort it: animals or plants?", age: "4+", groups: ["Animals|cat,dog,frog,bird,rabbit", "Plants|tree,flower,leaf"] },
  { id: "sky-ground", title: "Sort it: in the sky or on the ground?", age: "4+", groups: ["In the sky|sun,cloud,bird,rocket,balloon", "On the ground|car,house,tree,dog"] },
  { id: "shapes", title: "Sort it: shapes", age: "3+", groups: ["Circles|circle,ball,sun", "Squares|square,gift,calendar", "Triangles|triangle,party-hat"] },
];
CUT_SORT.forEach((c) => {
  classic({
    id: `cut-sort-${c.id}`, title: c.title, category: "thinking", age: c.age,
    skills: ["classifying", "scissor skills", "reasoning"],
    description: "Cut out the pictures and glue each one in the right group.",
    eylf: ["4.1", "4.2"],
    template: "cut_and_sort", params: { title: c.title, sort: c.groups },
  });
});

// ═══ LETTERS & SOUNDS ════════════════════════════════════════════════════════
SOUND_GROUPS.forEach((g) => {
  sheet({
    id: `beginning-sounds-${g.id}`, title: `Beginning sounds: ${g.label}`, category: "literacy", age: g.id === "jvwyzq" ? "5+" : "4+",
    skills: ["phonological awareness", "beginning sounds", "letters"],
    description: "Say the name of each picture. Circle the letter it starts with.",
    eylf: ["5.2", "5.4"],
    spec: { kind: "beginning_sound", letters: g.letters },
  });
});
sheet({
  id: "beginning-sounds-mixed", title: "Beginning sounds: mixed", category: "literacy", age: "5+",
  skills: ["phonological awareness", "beginning sounds"],
  description: "Say the name of each picture. Circle the letter it starts with.",
  eylf: ["5.2", "5.4"],
  spec: { kind: "beginning_sound", letters: ["k", "b", "f", "l", "w", "r"] },
});

// Letter hunts (lower case) for the first sounds most schools teach, plus
// capital-letter and number hunts.
const LOWER = "abcdefghijklmnopqrstuvwxyz";
"satpinmdgocker".split("").filter((c, i, a) => a.indexOf(c) === i).forEach((letter) => {
  sheet({
    id: `letter-hunt-${letter}`, title: `Letter hunt: ${letter}`, category: "literacy", age: "4+",
    skills: ["letter recognition", "visual discrimination", "visual scanning"],
    description: `Find and colour every ${letter} in the grid. How many did you find?`,
    eylf: ["5.4", "4.2"],
    spec: { kind: "symbol_hunt", target: letter, pool: LOWER },
  });
});
["A", "M", "S", "T"].forEach((letter) => {
  sheet({
    id: `letter-hunt-capital-${letter.toLowerCase()}`, title: `Letter hunt: capital ${letter}`, category: "literacy", age: "4+",
    skills: ["letter recognition", "visual discrimination"],
    description: `Find and colour every ${letter} in the grid.`,
    eylf: ["5.4", "4.2"],
    spec: { kind: "symbol_hunt", target: letter, pool: "ABCDEFGHIJKLMNOPQRSTUVWXYZ" },
  });
});
["2", "3", "5", "6", "7", "9"].forEach((digit) => {
  sheet({
    id: `number-hunt-${digit}`, title: `Number hunt: ${digit}`, category: "maths", age: "4+",
    skills: ["number recognition", "visual discrimination"],
    description: `Find and colour every ${digit} in the grid.`,
    eylf: ["5.4", "4.2"],
    spec: { kind: "symbol_hunt", target: digit, pool: "0123456789" },
  });
});

ALPHABET.forEach((L) => {
  classic({
    id: `letter-colouring-${L.toLowerCase()}`, title: `Colour the letter ${L}`, category: "literacy", age: "3+",
    skills: ["letter recognition", "colouring", "fine motor"],
    description: `A big letter ${L} to colour, decorate or collage.`,
    eylf: ["5.4", "4.2"],
    template: "letter_colouring", params: { title: `${L} is for…`, letter_text: L },
  });
});

// ═══ FEELINGS & ME ═══════════════════════════════════════════════════════════
classic({
  id: "feelings-checkin", title: "How do I feel today?", category: "wellbeing", age: "3+",
  skills: ["emotional literacy", "self-awareness"],
  description: "Circle the face that shows how you feel right now.",
  eylf: ["3.1", "1.2"],
  template: "feelings_checkin", params: { title: "How do I feel today?" },
});
const DRAW_PROMPTS: { id: string; title: string }[] = [
  { id: "my-family", title: "This is my family" },
  { id: "me", title: "This is me!" },
  { id: "my-favourite-food", title: "My favourite food" },
  { id: "holidays", title: "What I did on the holidays" },
  { id: "when-i-grow-up", title: "When I grow up I want to be…" },
  { id: "my-best-friend", title: "Playing with my friends" },
  { id: "makes-me-happy", title: "Something that makes me happy" },
  { id: "my-house", title: "My house" },
  { id: "big-school", title: "When I go to big school…" },
  { id: "my-pet", title: "My pet (or the pet I'd love)" },
];
DRAW_PROMPTS.forEach((d) => {
  classic({
    id: `draw-${d.id}`, title: `Draw: ${d.title}`, category: "wellbeing", age: "3+",
    skills: ["drawing", "self-expression", "oral language"],
    description: "A drawing frame with a prompt. Write down what the child tells you about their picture.",
    eylf: ["1.3", "5.3"],
    template: "drawing_frame", params: { title: d.title },
  });
});
classic({
  id: "news-writing", title: "My news", category: "wellbeing", age: "5+",
  skills: ["writing", "oral language", "self-expression"],
  description: "A drawing space and writing lines for news — scribe for younger children.",
  eylf: ["5.1", "5.4"],
  template: "writing_lines", params: { title: "My news" },
});

// ═══ ALL AGES: babies, toddlers, twos, school age, families, inclusion ═══════
ALL_AGES_ENTRIES.forEach((e) => entries.push(e));

// ═══ CRAFT TEMPLATES: cut, fold, glue and build ══════════════════════════════
CRAFT_ENTRIES.forEach((e) => entries.push(e));

// ─── Exports ──────────────────────────────────────────────────────────────────
export const PRINTABLE_LIBRARY: PrintableEntry[] = entries;

export function getPrintable(id: string): PrintableEntry | undefined {
  return entries.find((e) => e.id === id);
}

/** URL that prints the entry, with optional child names and theme. */
export function printableUrl(entry: PrintableEntry, opts: { names?: string[]; theme?: string } = {}): string {
  const names = (opts.names ?? []).map((n) => n.trim()).filter(Boolean);
  if (entry.source === "sheet") {
    const p = new URLSearchParams();
    names.forEach((n) => p.append("name", n));
    if (opts.theme && isThemeable(entry)) p.set("theme", opts.theme);
    const qs = p.toString();
    return `/worksheet/ready/${entry.id}${qs ? `?${qs}` : ""}`;
  }
  const p = new URLSearchParams({ type: entry.template });
  Object.entries(entry.params).forEach(([k, v]) => {
    if (Array.isArray(v)) v.forEach((x) => p.append(k, x));
    else p.set(k, v);
  });
  if (supportsNames(entry)) names.forEach((n) => p.append("name", n));
  return `/worksheet?${p.toString()}`;
}

// ─── Matching free text to ready-made sheets ──────────────────────────────────
// Used to show "there's already a free sheet for this" before an educator
// spends a credit generating one. Plain keyword scoring, no AI.
const SYNONYMS: Record<string, string[]> = {
  cutting: ["scissor"], scissors: ["scissor"], snip: ["scissor"],
  craft: ["craft"], crafts: ["craft"], make: ["craft"], masks: ["mask"], crowns: ["crown"], puppets: ["puppet"], puppet: ["puppet"],
  card: ["card"], cards: ["card"], decorations: ["decoration"], lantern: ["lantern"], christmas: ["christmas"], easter: ["easter"],
  diwali: ["diwali"], birthday: ["birthday"], mothers: ["mother"], fathers: ["father"], harmony: ["harmony"],
  writing: ["pre-writing", "pencil", "letter formation"], handwriting: ["pre-writing", "letter formation"],
  pencil: ["pencil control"], grip: ["pencil control", "fine motor"], tracing: ["trace"], trace: ["trace"],
  fine: ["fine motor"], motor: ["fine motor"], playdough: ["playdough"], dough: ["playdough"],
  counting: ["counting"], count: ["counting"], numbers: ["number"], number: ["number"], maths: ["counting", "number"], math: ["counting", "number"],
  shapes: ["shape"], shape: ["shape"], patterns: ["pattern"], pattern: ["pattern"],
  phonics: ["beginning sounds"], sounds: ["beginning sounds"], sound: ["beginning sounds"], letters: ["letter"], letter: ["letter"], alphabet: ["letter"],
  rhyme: ["rhymes"], rhyming: ["rhymes"], feelings: ["feel", "emotional"], emotions: ["feel", "emotional"], emotional: ["feel", "emotional"], wellbeing: ["feel", "self-expression"],
  sequencing: ["sequencing"], order: ["sequencing", "order"], symmetry: ["symmetry"], maze: ["maze"], mazes: ["maze"],
  matching: ["match"], sorting: ["sort", "classifying"], sort: ["sort", "classifying"],
  sun: ["slip", "slop"], sunsmart: ["slip", "slop"], handwashing: ["washing my hands"], hygiene: ["washing my hands"],
  kangaroo: ["aussie"], koala: ["aussie"], australian: ["aussie"], dinosaur: ["dinosaur"], dinosaurs: ["dinosaur"],
  school: ["readiness", "big school"], transition: ["big school"], name: ["name"],
};
const STOP = new Set(["mix", "mixing", "mixed", "colour", "colours", "colouring", "color", "the", "and", "for", "with", "that", "this", "their", "about", "practise", "practice", "skills", "skill", "activity", "activities", "children", "child", "kids", "help", "learn", "learning", "some", "make", "using", "into", "they"]);

function stem(w: string): string {
  if (w.length > 5 && w.endsWith("ing")) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith("es") && !w.endsWith("ses")) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
}

export function findPrintables(text: string, limit = 4): PrintableEntry[] {
  const lower = text.toLowerCase();
  const words = lower.match(/[a-z]+/g) ?? [];
  const terms = new Set<string>();
  words.filter((w) => w.length >= 3 && !STOP.has(w)).forEach((w) => {
    terms.add(stem(w));
    SYNONYMS[w]?.forEach((s) => terms.add(s));
  });
  // "letter s", "the letter B", "number 7" → that letter's / number's own sheets
  const idBoost = new Set<string>();
  for (const m of lower.matchAll(/\bletter\s+([a-z])\b/g)) {
    ["letter-trace", "letter-hunt", "playdough-letter", "letter-colouring"].forEach((p) => idBoost.add(`${p}-${m[1]}`));
  }
  for (const m of lower.matchAll(/\b(?:number|numeral)\s+(\d{1,2})\b/g)) {
    ["number-trace", "playdough-number", "number-hunt"].forEach((p) => idBoost.add(`${p}-${m[1]}`));
  }
  if (terms.size === 0 && idBoost.size === 0) return [];
  // "dinosaur maths" → prefer sheets that can be printed in the dinosaur theme
  const themed = themeFromText(text) !== undefined;
  const scored = entries.map((e) => {
    const title = e.title.toLowerCase();
    const skills = e.skills.join(" ").toLowerCase();
    const desc = e.description.toLowerCase();
    let score = (idBoost.has(e.id) ? 10 : 0) + (themed && isThemeable(e) ? 3 : 0);
    terms.forEach((t) => {
      if (title.includes(t)) score += 3;
      if (skills.includes(t)) score += 2;
      if (desc.includes(t)) score += 1;
    });
    return { e, score };
  });
  // At most two of any one sheet type, so results aren't four near-identical letter sheets
  const perKind = new Map<string, number>();
  return scored
    .filter((x) => x.score >= 4)
    .sort((a, b) => b.score - a.score)
    .filter(({ e }) => {
      const key = e.source === "sheet" ? e.spec.kind : e.template;
      const n = perKind.get(key) ?? 0;
      perKind.set(key, n + 1);
      return n < 2;
    })
    .slice(0, limit)
    .map((x) => x.e);
}
