// Picture themes for the ready-made printables library. Every themeable sheet
// (patterns, counting, ten frames, mazes, tracing paths...) draws its pictures
// from one of these, so an educator can swap "Aussie animals" for "Ocean" or
// "Dinosaurs" to suit a child's interests without any AI call.
//
// Emoji only (no generated art): they always render, print in colour or
// greyscale, and cost nothing. Picked to be recognisable to Australian
// children: Australian wildlife, beach life, our own foods and words.

export interface ThemeItem {
  emoji: string;
  label: string;
}

export interface PrintableTheme {
  id: string;
  label: string;
  /**
   * Ten distinct items. Sheets use the first 5–8, so anything that looks like
   * another item (🦕/🦖, ⭐/🌟, 🐬/🐳) goes in the last two slots.
   */
  items: ThemeItem[];
  /** "Help the X get to the Y" pairs for tracing paths and mazes. */
  pairs: [ThemeItem, ThemeItem][];
}

const t = (emoji: string, label: string): ThemeItem => ({ emoji, label });

export const PRINTABLE_THEMES: PrintableTheme[] = [
  {
    id: "aussie",
    label: "Aussie animals",
    items: [
      t("🦘", "kangaroo"), t("🐨", "koala"), t("🦜", "parrot"), t("🐢", "turtle"),
      t("🐍", "snake"), t("🦈", "shark"), t("🐠", "fish"), t("🦋", "butterfly"),
      t("🐊", "crocodile"), t("🦎", "lizard"),
    ],
    pairs: [
      [t("🦘", "kangaroo"), t("🌿", "grass")],
      [t("🐨", "koala"), t("🌳", "gum tree")],
      [t("🦜", "parrot"), t("🌺", "flower")],
      [t("🐢", "turtle"), t("🌊", "sea")],
      [t("🐊", "crocodile"), t("💧", "billabong")],
      [t("🦎", "lizard"), t("🪨", "rock")],
    ],
  },
  {
    id: "beach",
    label: "Beach & ocean",
    items: [
      t("🐠", "fish"), t("🐙", "octopus"), t("🦀", "crab"), t("🐬", "dolphin"),
      t("🐚", "shell"), t("🐢", "turtle"), t("⛱️", "umbrella"), t("🏄", "surfer"),
      t("🐳", "whale"), t("🦈", "shark"),
    ],
    pairs: [
      [t("🦀", "crab"), t("🐚", "shell")],
      [t("🐠", "fish"), t("🪸", "coral")],
      [t("🏄", "surfer"), t("🌊", "wave")],
      [t("🐬", "dolphin"), t("⛵", "boat")],
      [t("🐢", "turtle"), t("🏖️", "beach")],
      [t("🐙", "octopus"), t("🪨", "rock")],
    ],
  },
  {
    id: "garden",
    label: "Garden & bugs",
    items: [
      t("🐝", "bee"), t("🐞", "ladybird"), t("🐛", "caterpillar"), t("🦋", "butterfly"),
      t("🐌", "snail"), t("🐜", "ant"), t("🌻", "sunflower"), t("🌷", "tulip"),
      t("🍄", "mushroom"), t("🌼", "daisy"),
    ],
    pairs: [
      [t("🐝", "bee"), t("🌼", "flower")],
      [t("🐛", "caterpillar"), t("🍃", "leaf")],
      [t("🐌", "snail"), t("🍄", "mushroom")],
      [t("🐞", "ladybird"), t("🌷", "tulip")],
      [t("🐜", "ant"), t("🍉", "watermelon")],
      [t("🦋", "butterfly"), t("🌻", "sunflower")],
    ],
  },
  {
    id: "farm",
    label: "On the farm",
    items: [
      t("🐄", "cow"), t("🐑", "sheep"), t("🐖", "pig"), t("🐓", "chook"),
      t("🐴", "horse"), t("🐐", "goat"), t("🦆", "duck"), t("🚜", "tractor"),
      t("🥚", "egg"), t("🐶", "dog"),
    ],
    pairs: [
      [t("🐄", "cow"), t("🌾", "hay")],
      [t("🐓", "chook"), t("🥚", "egg")],
      [t("🚜", "tractor"), t("🏡", "farmhouse")],
      [t("🐖", "pig"), t("🍎", "apple")],
      [t("🐑", "sheep"), t("🌿", "grass")],
      [t("🦆", "duck"), t("💧", "dam")],
    ],
  },
  {
    id: "space",
    label: "Space",
    items: [
      t("🚀", "rocket"), t("🌙", "moon"), t("⭐", "star"), t("🪐", "planet"),
      t("👽", "alien"), t("🛸", "flying saucer"), t("☀️", "sun"), t("🌍", "Earth"),
      t("☄️", "comet"), t("👩‍🚀", "astronaut"),
    ],
    pairs: [
      [t("🚀", "rocket"), t("🌙", "moon")],
      [t("👽", "alien"), t("🛸", "flying saucer")],
      [t("🌍", "Earth"), t("☀️", "sun")],
      [t("☄️", "comet"), t("🪐", "planet")],
      [t("🛸", "flying saucer"), t("⭐", "star")],
      [t("🚀", "rocket"), t("🪐", "planet")],
    ],
  },
  {
    id: "dinosaurs",
    label: "Dinosaurs",
    items: [
      t("🦖", "T. rex"), t("🥚", "egg"), t("🌋", "volcano"), t("🦴", "bone"),
      t("🌴", "palm tree"), t("👣", "footprints"), t("🌿", "fern"), t("🪨", "rock"),
      t("🦕", "long-neck dinosaur"), t("🐊", "crocodile"),
    ],
    pairs: [
      [t("🦖", "T. rex"), t("🥚", "egg")],
      [t("🦕", "long-neck dinosaur"), t("🌴", "tree")],
      [t("🦴", "bone"), t("🦖", "T. rex")],
      [t("🦕", "dinosaur"), t("🌋", "volcano")],
      [t("👣", "footprints"), t("🦕", "dinosaur")],
      [t("🦖", "T. rex"), t("🌿", "fern")],
    ],
  },
  {
    id: "food",
    label: "Fruit & veggies",
    items: [
      t("🍎", "apple"), t("🍌", "banana"), t("🍊", "orange"), t("🍇", "grapes"),
      t("🍓", "strawberry"), t("🍉", "watermelon"), t("🥕", "carrot"), t("🥦", "broccoli"),
      t("🥭", "mango"), t("🍍", "pineapple"),
    ],
    pairs: [
      [t("🐰", "rabbit"), t("🥕", "carrot")],
      [t("🐒", "monkey"), t("🍌", "banana")],
      [t("🐛", "caterpillar"), t("🍎", "apple")],
      [t("🧺", "basket"), t("🍓", "strawberry")],
      [t("🐨", "koala"), t("🌿", "gum leaves")],
      [t("🛒", "trolley"), t("🍉", "watermelon")],
    ],
  },
  {
    id: "transport",
    label: "Things that go",
    items: [
      t("🚗", "car"), t("🚌", "bus"), t("🚂", "train"), t("✈️", "plane"),
      t("🚁", "helicopter"), t("🚲", "bike"), t("⛵", "sailboat"), t("🚒", "fire truck"),
      t("🚑", "ambulance"), t("🚜", "tractor"),
    ],
    pairs: [
      [t("🚗", "car"), t("🏠", "home")],
      [t("🚌", "bus"), t("🏫", "school")],
      [t("🚒", "fire truck"), t("🔥", "fire")],
      [t("✈️", "plane"), t("☁️", "cloud")],
      [t("🚂", "train"), t("🚉", "station")],
      [t("🚲", "bike"), t("🏞️", "park")],
    ],
  },
  {
    id: "weather",
    label: "Weather",
    items: [
      t("☀️", "sun"), t("☁️", "cloud"), t("🌈", "rainbow"), t("⚡", "lightning"),
      t("🌂", "umbrella"), t("💧", "raindrop"), t("❄️", "snowflake"), t("🌬️", "wind"),
      t("🌧️", "rain"), t("🌤️", "sunny cloud"),
    ],
    pairs: [
      [t("☁️", "cloud"), t("🌂", "umbrella")],
      [t("💧", "raindrop"), t("🌱", "seedling")],
      [t("☀️", "sun"), t("🌻", "sunflower")],
      [t("🌬️", "wind"), t("🪁", "kite")],
      [t("🌧️", "rain"), t("🌈", "rainbow")],
      [t("🌙", "moon"), t("⭐", "star")],
    ],
  },
];

export const DEFAULT_THEME_ID = "aussie";

export function getTheme(id: string | null | undefined): PrintableTheme {
  return PRINTABLE_THEMES.find((th) => th.id === id) ?? PRINTABLE_THEMES[0];
}

/** A theme the text clearly mentions ("dinosaur", "ocean", "kangaroo"...), if any. */
export function themeFromText(text: string): string | undefined {
  const words = new Set((text.toLowerCase().match(/[a-z]+/g) ?? []).map((w) => w.replace(/s$/, "")));
  const KEYWORDS: Record<string, string[]> = {
    aussie: ["aussie", "australian", "australia", "kangaroo", "koala", "wombat", "emu", "bush"],
    beach: ["beach", "ocean", "sea", "underwater", "fish", "crab", "shell"],
    garden: ["garden", "bug", "insect", "minibeast", "bee", "butterfly", "flower"],
    farm: ["farm", "cow", "sheep", "chook", "chicken", "tractor"],
    space: ["space", "rocket", "planet", "astronaut", "moon", "star"],
    dinosaurs: ["dinosaur", "dino", "fossil"],
    food: ["fruit", "vegetable", "veggie", "food", "healthy", "eating"],
    transport: ["transport", "car", "truck", "train", "vehicle", "bus", "plane"],
    weather: ["weather", "rain", "season", "cloud", "rainbow"],
  };
  return Object.entries(KEYWORDS).find(([, kws]) => kws.some((k) => words.has(k)))?.[0];
}
