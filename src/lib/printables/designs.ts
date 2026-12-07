// Hand-made content for the ready-made printables library: pixel pictures,
// dot-grid copying designs, picture sequences and a beginning-sounds word
// bank. All original, all static, nothing generated at print time.

// ─── Colour key shared by colour-by-code and symmetry sheets ─────────────────
export const PIXEL_COLOURS: Record<string, { name: string; hex: string }> = {
  "1": { name: "red", hex: "#e53935" },
  "2": { name: "orange", hex: "#fb8c00" },
  "3": { name: "yellow", hex: "#fdd835" },
  "4": { name: "green", hex: "#43a047" },
  "5": { name: "blue", hex: "#1e88e5" },
  "6": { name: "purple", hex: "#8e24aa" },
  "7": { name: "brown", hex: "#795548" },
  "8": { name: "black", hex: "#212121" },
  "9": { name: "pink", hex: "#f06292" },
};

export interface PixelDesign {
  id: string;
  label: string;
  /** Rows of equal length. "." = leave white, digits = PIXEL_COLOURS key. */
  rows: string[];
}

export const PIXEL_DESIGNS: PixelDesign[] = [
  {
    id: "heart",
    label: "Heart",
    rows: [
      ".111..111.",
      "1111111111",
      "1111111111",
      "1111111111",
      ".11111111.",
      "..111111..",
      "...1111...",
      "....11....",
    ],
  },
  {
    id: "house",
    label: "House",
    rows: [
      "....11....",
      "...1111...",
      "..111111..",
      ".11111111.",
      "1111111111",
      ".33333333.",
      ".35533553.",
      ".35533553.",
      ".33377333.",
      ".33377333.",
      "4444444444",
    ],
  },
  {
    id: "tree",
    label: "Tree",
    rows: [
      "...4444...",
      "..444444..",
      ".44444444.",
      "4444444444",
      ".44444444.",
      "..444444..",
      "....77....",
      "....77....",
      "....77....",
      "4444444444",
    ],
  },
  {
    id: "flower",
    label: "Flower",
    rows: [
      "....999....",
      "..9999999..",
      ".999333999.",
      ".999333999.",
      "..9999999..",
      "....999....",
      ".....4.....",
      "..44.4.44..",
      "....444....",
      ".....4.....",
    ],
  },
  {
    id: "butterfly",
    label: "Butterfly",
    rows: [
      "66..8.8..66",
      "666..8..666",
      "66966866966",
      "66666866666",
      ".666686666.",
      "..6698966..",
      ".666686666.",
      "666..8..666",
      "66...8...66",
    ],
  },
  {
    id: "rocket",
    label: "Rocket",
    rows: [
      "....1....",
      "...555...",
      "..55555..",
      "..55355..",
      "..53335..",
      "..55355..",
      "..55555..",
      ".1555551.",
      "115555511",
      "1..222..1",
      "...222...",
      "....3....",
    ],
  },
  {
    id: "ice-cream",
    label: "Ice cream",
    rows: [
      "...999...",
      "..99999..",
      ".9999999.",
      ".9399939.",
      ".9999999.",
      ".7777777.",
      "..77777..",
      "..77777..",
      "...777...",
      "...777...",
      "....7....",
    ],
  },
  {
    id: "ladybird",
    label: "Ladybird",
    rows: [
      "....888....",
      "...88888...",
      "..1118111..",
      ".118181811.",
      ".111181111.",
      ".181181181.",
      ".111181111.",
      "..1181811..",
      "...11811...",
      "....111....",
    ],
  },
  {
    id: "sun",
    label: "Sun",
    rows: [
      ".....3.....",
      ".3...3...3.",
      "..3.....3..",
      "....222....",
      "...22222...",
      "33.22222.33",
      "...22222...",
      "....222....",
      "..3.....3..",
      ".3...3...3.",
      ".....3.....",
    ],
  },
  {
    id: "strawberry",
    label: "Strawberry",
    rows: [
      "...4.4.4...",
      "....444....",
      "..1111111..",
      ".113111311.",
      ".111131111.",
      ".131111131.",
      "..1113111..",
      "...11111...",
      "....111....",
      ".....1.....",
    ],
  },
  {
    id: "rainbow",
    label: "Rainbow",
    rows: [
      "...111111...",
      "..12222221..",
      ".1233333321.",
      "123444444321",
      "1234.55.4321",
      "1234....4321",
    ],
  },
  {
    id: "beach-umbrella",
    label: "Beach umbrella",
    rows: [
      "....1313....",
      "..13131313..",
      ".1313131313.",
      "131313131313",
      ".....77.....",
      ".....77.....",
      ".....77.....",
      ".....77.....",
      "333333333333",
    ],
  },
];

export function isSymmetric(rows: string[]): boolean {
  return rows.every((r) => r === r.split("").reverse().join(""));
}

// ─── Dot-grid copying designs (visual-motor integration) ──────────────────────
// Segments are [x1, y1, x2, y2] in grid units (0..size-1).
export interface DotCopyDesign {
  id: string;
  size: 3 | 4;
  segments: [number, number, number, number][];
}

export const DOT_COPY_DESIGNS: DotCopyDesign[] = [
  // 3 × 3 — first copying
  { id: "down", size: 3, segments: [[1, 0, 1, 2]] },
  { id: "across", size: 3, segments: [[0, 1, 2, 1]] },
  { id: "corner", size: 3, segments: [[0, 0, 0, 2], [0, 2, 2, 2]] },
  { id: "plus", size: 3, segments: [[1, 0, 1, 2], [0, 1, 2, 1]] },
  { id: "square", size: 3, segments: [[0, 0, 2, 0], [2, 0, 2, 2], [2, 2, 0, 2], [0, 2, 0, 0]] },
  { id: "slide", size: 3, segments: [[0, 0, 2, 2]] },
  { id: "tent", size: 3, segments: [[0, 2, 1, 0], [1, 0, 2, 2]] },
  { id: "triangle", size: 3, segments: [[1, 0, 2, 2], [2, 2, 0, 2], [0, 2, 1, 0]] },
  { id: "x", size: 3, segments: [[0, 0, 2, 2], [2, 0, 0, 2]] },
  { id: "arrow", size: 3, segments: [[0, 1, 2, 1], [1, 0, 2, 1], [2, 1, 1, 2]] },
  { id: "z", size: 3, segments: [[0, 0, 2, 0], [2, 0, 0, 2], [0, 2, 2, 2]] },
  { id: "diamond", size: 3, segments: [[1, 0, 2, 1], [2, 1, 1, 2], [1, 2, 0, 1], [0, 1, 1, 0]] },
  { id: "house", size: 3, segments: [[0, 2, 0, 1], [0, 1, 1, 0], [1, 0, 2, 1], [2, 1, 2, 2], [2, 2, 0, 2]] },
  { id: "flag", size: 3, segments: [[0, 0, 0, 2], [0, 0, 2, 0], [2, 0, 1, 1], [1, 1, 0, 1]] },
  // 4 × 4 — harder
  { id: "stairs", size: 4, segments: [[0, 3, 0, 2], [0, 2, 1, 2], [1, 2, 1, 1], [1, 1, 2, 1], [2, 1, 2, 0], [2, 0, 3, 0]] },
  { id: "zigzag", size: 4, segments: [[0, 0, 1, 3], [1, 3, 2, 0], [2, 0, 3, 3]] },
  { id: "boat", size: 4, segments: [[0, 2, 3, 2], [3, 2, 2, 3], [2, 3, 1, 3], [1, 3, 0, 2], [2, 2, 2, 0], [2, 0, 1, 1], [1, 1, 2, 1]] },
  { id: "bowtie", size: 4, segments: [[0, 0, 3, 3], [3, 3, 3, 0], [3, 0, 0, 3], [0, 3, 0, 0]] },
  { id: "e", size: 4, segments: [[3, 0, 0, 0], [0, 0, 0, 3], [0, 3, 3, 3], [0, 1, 2, 1], [0, 2, 2, 2]] },
  { id: "big-house", size: 4, segments: [[0, 3, 0, 1], [0, 1, 1, 0], [1, 0, 3, 0], [3, 0, 3, 3], [3, 3, 0, 3], [1, 3, 1, 2], [1, 2, 2, 2], [2, 2, 2, 3]] },
  { id: "star-burst", size: 4, segments: [[0, 0, 3, 3], [3, 0, 0, 3], [0, 1, 3, 1], [1, 0, 1, 3]] },
  { id: "window", size: 4, segments: [[0, 0, 3, 0], [3, 0, 3, 3], [3, 3, 0, 3], [0, 3, 0, 0], [0, 1, 3, 1], [1, 1, 1, 3]] },
  { id: "kite", size: 4, segments: [[1, 0, 3, 1], [3, 1, 1, 3], [1, 3, 0, 1], [0, 1, 1, 0], [1, 0, 1, 3]] },
  { id: "w", size: 4, segments: [[0, 0, 1, 3], [1, 3, 1, 1], [1, 1, 2, 3], [2, 3, 3, 0]] },
];

// ─── Picture sequences (cut, order, glue) ─────────────────────────────────────
export interface SequenceStep {
  emoji: string;
  caption: string;
}

export interface PictureSequence {
  id: string;
  label: string;
  steps: SequenceStep[];
}

const s = (emoji: string, caption: string): SequenceStep => ({ emoji, caption });

export const PICTURE_SEQUENCES: PictureSequence[] = [
  { id: "sun-safe", label: "Slip, slop, slap, seek, slide", steps: [
    s("👕", "Slip on a shirt"), s("🧴", "Slop on sunscreen"), s("👒", "Slap on a hat"),
    s("⛱️", "Seek shade"), s("🕶️", "Slide on sunnies"),
  ] },
  { id: "hand-washing", label: "Washing my hands", steps: [
    s("💧", "Wet your hands"), s("🧼", "Rub on soap"), s("👐", "Scrub, scrub, scrub"), s("🧻", "Dry your hands"),
  ] },
  { id: "plant-growing", label: "How a plant grows", steps: [
    s("🟫", "Plant a seed in the soil"), s("💧", "Water it"), s("🌱", "A shoot pops up"), s("🌻", "It grows into a flower"),
  ] },
  { id: "butterfly", label: "Egg to butterfly", steps: [
    s("🥚", "A tiny egg on a leaf"), s("🐛", "A hungry caterpillar"), s("🍂", "It hides in a chrysalis"), s("🦋", "Out comes a butterfly"),
  ] },
  { id: "chook-egg", label: "Egg to chook", steps: [
    s("🥚", "An egg"), s("🐣", "The chick hatches"), s("🐥", "A fluffy chick"), s("🐓", "A grown-up chook"),
  ] },
  { id: "vegemite-toast", label: "Making Vegemite toast", steps: [
    s("🍞", "Get the bread"), s("🔥", "Toast it (grown-up job)"), s("🧈", "Spread the butter"), s("🫙", "Add Vegemite and eat"),
  ] },
  { id: "morning", label: "Getting ready for kindy", steps: [
    s("😴", "Wake up"), s("🥣", "Eat breakfast"), s("🪥", "Brush my teeth"), s("🎒", "Pack my bag"),
  ] },
  { id: "day-night", label: "Morning to night", steps: [
    s("🌅", "Sunrise"), s("☀️", "Daytime"), s("🌇", "Sunset"), s("🌙", "Night-time"),
  ] },
  { id: "growing-up", label: "Growing up", steps: [
    s("👶", "Baby"), s("🧒", "Child"), s("🧑", "Grown-up"), s("🧓", "Older person"),
  ] },
  { id: "sandcastle", label: "Building a sandcastle", steps: [
    s("🪣", "Fill the bucket with sand"), s("🙌", "Pat it down"), s("🔄", "Tip it over"), s("🏰", "A sandcastle!"),
  ] },
  { id: "ice-melting", label: "Ice melting", steps: [
    s("🧊", "Ice from the freezer"), s("☀️", "Put it in the sun"), s("💧", "It starts to melt"), s("🥛", "Now it's water"),
  ] },
  { id: "bath-time", label: "Bath time", steps: [
    s("🛁", "Run the bath"), s("🧼", "Wash with soap"), s("🧴", "Wash my hair"), s("🛌", "Into pyjamas and bed"),
  ] },
];

// ─── Beginning-sounds word bank ───────────────────────────────────────────────
// Picked for clear, short first sounds in Australian English: avoids "sh"/"ch"
// blends, long-vowel starts ("island") and pictures easily named another way
// (🥜 reads as "peanut"), and uses our names (ladybird, lolly, kiwi fruit).
export interface SoundWord {
  emoji: string;
  word: string;
}

export const SOUND_WORDS: Record<string, SoundWord[]> = {
  s: [{ emoji: "☀️", word: "sun" }, { emoji: "🐍", word: "snake" }, { emoji: "🧦", word: "socks" }, { emoji: "🐌", word: "snail" }, { emoji: "🥪", word: "sandwich" }, { emoji: "🦭", word: "seal" }],
  a: [{ emoji: "🍎", word: "apple" }, { emoji: "🐜", word: "ant" }, { emoji: "🚑", word: "ambulance" }, { emoji: "🏹", word: "arrow" }],
  t: [{ emoji: "🐯", word: "tiger" }, { emoji: "🌳", word: "tree" }, { emoji: "🍅", word: "tomato" }, { emoji: "🚂", word: "train" }, { emoji: "🐢", word: "turtle" }, { emoji: "⛺", word: "tent" }],
  p: [{ emoji: "🐷", word: "pig" }, { emoji: "🍕", word: "pizza" }, { emoji: "🐧", word: "penguin" }, { emoji: "🍐", word: "pear" }, { emoji: "🍍", word: "pineapple" }, { emoji: "✏️", word: "pencil" }],
  i: [{ emoji: "🦎", word: "iguana" }, { emoji: "🐞", word: "insect" }],
  n: [{ emoji: "👃", word: "nose" }, { emoji: "📰", word: "newspaper" }, { emoji: "9️⃣", word: "nine" }, { emoji: "🥅", word: "net" }],
  m: [{ emoji: "🐒", word: "monkey" }, { emoji: "🌙", word: "moon" }, { emoji: "🥭", word: "mango" }, { emoji: "🍄", word: "mushroom" }, { emoji: "🐭", word: "mouse" }, { emoji: "🥛", word: "milk" }],
  d: [{ emoji: "🐶", word: "dog" }, { emoji: "🦆", word: "duck" }, { emoji: "🐬", word: "dolphin" }, { emoji: "🦕", word: "dinosaur" }, { emoji: "🚪", word: "door" }, { emoji: "🥁", word: "drum" }],
  g: [{ emoji: "🍇", word: "grapes" }, { emoji: "🐐", word: "goat" }, { emoji: "🎸", word: "guitar" }, { emoji: "🦍", word: "gorilla" }, { emoji: "🎁", word: "gift" }],
  o: [{ emoji: "🐙", word: "octopus" }, { emoji: "🦦", word: "otter" }, { emoji: "🫒", word: "olive" }],
  c: [{ emoji: "🐱", word: "cat" }, { emoji: "🚗", word: "car" }, { emoji: "🐄", word: "cow" }, { emoji: "🦀", word: "crab" }, { emoji: "🎂", word: "cake" }, { emoji: "🐊", word: "crocodile" }],
  k: [{ emoji: "🦘", word: "kangaroo" }, { emoji: "🔑", word: "key" }, { emoji: "🪁", word: "kite" }, { emoji: "🐨", word: "koala" }, { emoji: "🥝", word: "kiwi fruit" }],
  e: [{ emoji: "🥚", word: "egg" }, { emoji: "🐘", word: "elephant" }, { emoji: "✉️", word: "envelope" }],
  u: [{ emoji: "☂️", word: "umbrella" }, { emoji: "⬆️", word: "up" }],
  r: [{ emoji: "🐰", word: "rabbit" }, { emoji: "🌈", word: "rainbow" }, { emoji: "🚀", word: "rocket" }, { emoji: "🤖", word: "robot" }, { emoji: "💍", word: "ring" }],
  h: [{ emoji: "🎩", word: "hat" }, { emoji: "🏠", word: "house" }, { emoji: "🐴", word: "horse" }, { emoji: "❤️", word: "heart" }, { emoji: "🍯", word: "honey" }, { emoji: "🚁", word: "helicopter" }],
  b: [{ emoji: "🐝", word: "bee" }, { emoji: "🍌", word: "banana" }, { emoji: "⚽", word: "ball" }, { emoji: "🚌", word: "bus" }, { emoji: "🐻", word: "bear" }, { emoji: "🦇", word: "bat" }],
  f: [{ emoji: "🐟", word: "fish" }, { emoji: "🐸", word: "frog" }, { emoji: "🦊", word: "fox" }, { emoji: "🍴", word: "fork" }, { emoji: "🔥", word: "fire" }, { emoji: "🌸", word: "flower" }],
  l: [{ emoji: "🦁", word: "lion" }, { emoji: "🍋", word: "lemon" }, { emoji: "🍃", word: "leaf" }, { emoji: "🦎", word: "lizard" }, { emoji: "🍭", word: "lolly" }, { emoji: "🐞", word: "ladybird" }],
  j: [{ emoji: "🧃", word: "juice" }, { emoji: "👖", word: "jeans" }, { emoji: "🫙", word: "jar" }],
  v: [{ emoji: "🎻", word: "violin" }, { emoji: "🌋", word: "volcano" }, { emoji: "🚐", word: "van" }],
  w: [{ emoji: "🐋", word: "whale" }, { emoji: "🍉", word: "watermelon" }, { emoji: "⌚", word: "watch" }, { emoji: "🌊", word: "wave" }, { emoji: "🐺", word: "wolf" }],
  y: [{ emoji: "🪀", word: "yo-yo" }, { emoji: "🧶", word: "yarn" }, { emoji: "💛", word: "yellow" }],
  z: [{ emoji: "🦓", word: "zebra" }, { emoji: "🤐", word: "zip" }, { emoji: "0️⃣", word: "zero" }],
  q: [{ emoji: "👸", word: "queen" }],
};

/** Letters that make the same first sound — never offered as each other's wrong answer. */
export const SAME_SOUND: string[][] = [["c", "k"], ["c", "s"]];

/** Letter groups in the order many Australian schools introduce sounds. */
export const SOUND_GROUPS: { id: string; label: string; letters: string[] }[] = [
  { id: "satpin", label: "s a t p i n", letters: ["s", "a", "t", "p", "i", "n"] },
  { id: "mdgock", label: "m d g o c k", letters: ["m", "d", "g", "o", "c", "k"] },
  { id: "eurhbfl", label: "e u r h b f l", letters: ["e", "u", "r", "h", "b", "f", "l"] },
  { id: "jvwyzq", label: "j v w y z q", letters: ["j", "v", "w", "y", "z", "q"] },
];
