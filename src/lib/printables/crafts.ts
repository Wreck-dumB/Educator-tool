// Craft templates for the ready-to-print library: things children cut, fold,
// glue and build, for play, interests and occasions through the year. Same
// rules as the rest of the library: original designs drawn by the app
// (src/app/worksheet/ready/[id]/sheetsCraft.tsx), zero AI credits, one A4
// page each, Australian words. Pictures come from the hand-drawn library.
//
// Celebrations from many cultures are offered as simple greetings and common
// craft forms (lanterns, lamps, envelopes); sheets never invent cultural or
// religious stories. First Nations crafts are deliberately NOT here: see the
// inclusion sheets, which point educators to local Elders and community.

import type { PrintableEntry, SheetEntry, CategoryId, AgeBand, StageId, CraftSpec } from "./catalogue";

const out: PrintableEntry[] = [];

const TWO_UP: StageId[] = ["twos", "preschool", "school-age"];
const THREE_UP: StageId[] = ["preschool", "school-age"];
const OSHC: StageId[] = ["school-age"];

interface CraftDef {
  id: string; title: string; category?: CategoryId; age?: AgeBand; stages?: StageId[];
  skills: string[]; eylf: string[]; description: string;
  craft: CraftSpec; need: string[]; steps: string[];
}
function craft(d: CraftDef) {
  const e: SheetEntry = {
    source: "sheet", id: `craft-${d.id}`, title: d.title, category: d.category ?? "crafts", age: d.age ?? "3+",
    stages: d.stages ?? TWO_UP, skills: ["craft", "scissor", ...d.skills], eylf: d.eylf, description: d.description,
    spec: { kind: "craft", craft: d.craft, need: d.need, steps: d.steps },
  };
  out.push(e);
}

const BASIC = ["Crayons or pencils", "Scissors", "Glue stick"];
const CARD_STOCK = "Print on thin card if you can";
/** Sizes are worked out for real heads, faces, fingers and toilet rolls. */
const ACTUAL = "Print at actual size (100%)";

// ═══ Masks ════════════════════════════════════════════════════════════════════
const MASKS: [Extract<CraftSpec, { type: "mask" }>["animal"], string, string][] = [
  ["koala", "Koala mask", "Big fluffy ears and a big nose — add grey fluff with cotton wool."],
  ["kangaroo", "Kangaroo mask", "Tall ears for hopping games and Aussie animal stories."],
  ["lion", "Lion mask", "A big mane to colour, collage or fringe-cut with scissors."],
  ["frog", "Frog mask", "Bulging frog eyes and a wide smile for pond songs and jumping games."],
  ["cat", "Cat mask", "Pointy ears and whiskers for pretend play."],
  ["tiger", "Tiger mask", "Stripes to colour for jungle play."],
  ["dog", "Dog mask", "Floppy ears, a spot and a tongue — great for pet-shop play."],
  ["bear", "Bear mask", "Round ears and a big muzzle for bear hunts and teddy bear picnics."],
  ["bunny", "Bunny mask", "Long ears for Easter, spring or a carrot-patch play space."],
  ["mouse", "Mouse mask", "Huge round ears for stories and quiet-as-a-mouse games."],
  ["owl", "Owl mask", "Big eye rings, ear tufts and feathers for night-time animal play."],
  ["dinosaur", "Dinosaur mask", "Spikes, spots and teeth for roaring dinosaur play."],
  ["echidna", "Echidna mask", "Spikes and a long snout — a favourite Aussie animal."],
  ["platypus", "Platypus mask", "A wide duck-like bill for river and Aussie animal play."],
  ["butterfly", "Butterfly mask", "Wings to decorate with patterns — make both sides match!"],
  ["superhero", "Superhero mask and badge", "An eye mask plus a badge: what is your super power?"],
];
MASKS.forEach(([animal, title, description]) => craft({
  id: `mask-${animal}`, title, skills: ["mask", "dramatic play", "pretend play", animal], eylf: ["5.3", "1.2", "5.1"], description,
  craft: { type: "mask", animal },
  need: [...BASIC, "Hole punch", "Elastic or string (or a paddle-pop stick)", CARD_STOCK, ACTUAL],
  steps: [
    "Colour the mask. Add collage, feathers, fluff or glitter if you like.",
    "Cut around the thick outside line.",
    "Adult: cut out the grey eye holes and punch the two small holes.",
    "Tie elastic through the holes to fit the child's head, or tape a stick to one side to hold it up.",
  ],
}));

// ═══ Crowns ═══════════════════════════════════════════════════════════════════
const CROWN_STEPS = [
  "Colour the three crown pieces and the jewels. Cut them out.",
  "Glue the jewels onto the crown.",
  "Glue each grey tab behind the end of the next piece to make one long crown.",
  "Wrap it round the child's head. Add the extra strip if needed, trim, then glue or staple to fit.",
];
const CROWNS: { id: string; title: string; style: "points" | "stars" | "hearts" | "waves"; label?: string; label2?: string; category?: CategoryId; skills: string[]; description: string; eylf: string[] }[] = [
  { id: "crown-name", title: "My name crown", style: "points", label: "{name}", skills: ["crown", "name", "identity"], eylf: ["1.2", "5.3"], description: "A crown with the child's own name printed on the band (type names to print one each)." },
  { id: "crown-stars", title: "Star crown", style: "stars", label: "{name}", skills: ["crown", "star", "dramatic play"], eylf: ["5.3", "1.2"], description: "Stars on every point for kings, queens and star-of-the-day." },
  { id: "crown-kindness", title: "Kindness crown", style: "hearts", label: "Kind friend", label2: "{name}", skills: ["crown", "kindness", "friendship"], eylf: ["1.4", "2.1", "5.3"], description: "Hearts on top — for a kindness week or a friend who helped." },
  { id: "crown-birthday", title: "Birthday crown", style: "points", label: "Happy birthday", label2: "{name}", category: "occasions", skills: ["crown", "birthday", "celebration"], eylf: ["1.2", "2.1", "5.3"], description: "Happy birthday on one strip and the birthday child's name on the other." },
  { id: "crown-book-week", title: "Book Week crown", style: "stars", label: "I love books!", label2: "{name}", category: "occasions", skills: ["crown", "book week", "reading", "literacy"], eylf: ["5.2", "5.3"], description: "A crown for Book Week parades and story days." },
  { id: "crown-ocean", title: "Ocean wave crown", style: "waves", label: "{name}", skills: ["crown", "ocean", "beach", "dramatic play"], eylf: ["5.3", "4.1"], description: "Rolling waves and bubbles for under-the-sea play." },
];
CROWNS.forEach((c) => craft({
  id: c.id, title: c.title, category: c.category, skills: c.skills, eylf: c.eylf, description: c.description,
  craft: { type: "crown", style: c.style, label: c.label, label2: c.label2 },
  need: [...BASIC, "Stapler (adult)", "Glitter, stickers or collage (optional)", ACTUAL],
  steps: CROWN_STEPS,
}));

// ═══ Headbands ════════════════════════════════════════════════════════════════
const HEADBANDS: [Extract<CraftSpec, { type: "headband" }>["ears"], string, string, CategoryId?][] = [
  ["bunny", "Bunny ears headband", "Long floppy-topped ears for Easter and spring play.", "occasions"],
  ["cat", "Cat ears headband", "Pointy cat ears for pretend play and songs."],
  ["koala", "Koala ears headband", "Big round fluffy koala ears."],
  ["bear", "Bear ears headband", "Little round ears for a teddy bear picnic."],
  ["mouse", "Mouse ears headband", "Giant round mouse ears."],
  ["kangaroo", "Kangaroo ears headband", "Tall kangaroo ears for hopping races."],
  ["reindeer", "Reindeer antlers headband", "Antlers for Christmas concerts and end-of-year parties.", "occasions"],
  ["bee", "Bee antennae headband", "Antennae with pompom ends for buzzy bee play and garden learning."],
  ["dinosaur", "Dinosaur spikes headband", "A row of spikes all the way along."],
  ["unicorn", "Unicorn horn headband", "A twisty horn and pointy ears."],
];
HEADBANDS.forEach(([ears, title, description, category]) => craft({
  id: `headband-${ears}`, title, category, skills: ["headband", "dramatic play", ears], eylf: ["5.3", "1.2"], description,
  craft: { type: "headband", ears, label: "{name}" },
  need: [...BASIC, "Stapler (adult)", CARD_STOCK, ACTUAL],
  steps: [
    "Colour the ears (or antlers, horn or spikes) and the strips.",
    "Cut around the thick outside lines.",
    "Glue the strips end to end using the grey tabs.",
    "Fit it round the child's head, trim the extra and glue or staple it closed.",
  ],
}));

// ═══ Glasses ══════════════════════════════════════════════════════════════════
([
  ["round", "Round paper glasses", "Big round glasses for dress-ups, doctors and detectives."],
  ["star", "Star glasses", "Star-shaped party glasses."],
  ["heart", "Heart glasses", "Heart-shaped glasses for kindness days and parties."],
  ["sunnies", "Sun Smart sunnies", "Paper sunnies with Slip Slop Slap Seek Slide on the arms — a sun-safety talk starter."],
] as const).forEach(([style, title, description]) => craft({
  id: `glasses-${style}`, title, age: "4+", stages: THREE_UP, skills: ["glasses", "dramatic play", ...(style === "sunnies" ? ["sun safety", "slip", "slop"] : [])],
  eylf: style === "sunnies" ? ["3.2", "5.3"] : ["5.3", "1.2"], description,
  craft: { type: "glasses", style },
  need: [...BASIC, CARD_STOCK, ACTUAL],
  steps: [
    "Colour the frame and both arms.",
    "Cut around the frame. Adult: cut out the grey lens holes.",
    "Fold the small tabs at each side of the frame back along the dashed lines.",
    "Cut out the arms and glue each grey tab to a folded tab on the frame. Bend the ends to hook over the ears.",
  ],
}));

// ═══ Puppets ══════════════════════════════════════════════════════════════════
const STICK_SETS: { id: string; title: string; pictures: string[]; description: string; skills: string[] }[] = [
  { id: "aussie", title: "Aussie animal stick puppets", pictures: ["kangaroo", "koala", "wombat", "echidna"], description: "Kangaroo, koala, wombat and echidna for bush stories and songs.", skills: ["aussie", "australian animals"] },
  { id: "farm", title: "Farm stick puppets", pictures: ["cow", "pig", "sheep", "chicken"], description: "Farm animals for Old MacDonald-style songs and animal sounds.", skills: ["farm", "animal sounds"] },
  { id: "ocean", title: "Ocean stick puppets", pictures: ["whale", "octopus", "crab", "turtle"], description: "Sea creatures for under-the-sea stories.", skills: ["ocean", "sea creatures"] },
  { id: "garden", title: "Garden bug stick puppets", pictures: ["bee", "butterfly", "ladybug", "snail"], description: "Minibeasts for garden stories and life cycles.", skills: ["minibeasts", "bugs", "garden"] },
  { id: "people", title: "Family stick puppets", pictures: ["boy", "girl", "baby", "teacher"], description: "People puppets to retell stories about family, home and kindy. Colour them to look like the people you know.", skills: ["family", "people", "storytelling"] },
  { id: "feelings", title: "Feelings stick puppets", pictures: ["feeling-happy", "feeling-sad", "feeling-angry", "feeling-scared"], description: "Feelings faces for check-ins, social stories and 'how would you feel if…?' chats.", skills: ["feelings", "emotional"] },
  { id: "zoo", title: "Zoo stick puppets", pictures: ["lion", "elephant", "giraffe", "zebra"], description: "Zoo animals for a zoo play space or story retelling.", skills: ["zoo", "animals"] },
];
STICK_SETS.forEach((s) => craft({
  id: `stick-puppets-${s.id}`, title: s.title, skills: ["puppet", "storytelling", "oral language", ...s.skills], eylf: ["5.1", "5.3", "1.4"], description: s.description,
  craft: { type: "stick_puppets", pictures: s.pictures },
  need: [...BASIC, "Paddle-pop sticks or straws", "Sticky tape"],
  steps: [
    "Colour each picture.",
    "Cut around each circle.",
    "Tape a paddle-pop stick to the back.",
    "Put on a puppet show: who is talking? what happens next?",
  ],
}));

([
  { id: "aussie", title: "Aussie bush finger puppets", pictures: ["kangaroo", "koala", "wombat", "emu", "platypus", "kookaburra"], description: "Six Aussie animals for counting rhymes and bush stories.", skills: ["aussie", "australian animals", "counting"] },
  { id: "farm", title: "Farm finger puppets", pictures: ["cow", "pig", "sheep", "horse", "duck", "chicken"], description: "Six farm animals for songs and animal sounds.", skills: ["farm", "animal sounds"] },
  { id: "ocean", title: "Ocean finger puppets", pictures: ["fish", "crab", "octopus", "whale", "shark", "turtle"], description: "Six sea creatures for counting songs and ocean stories.", skills: ["ocean", "counting"] },
]).forEach((s) => craft({
  id: `finger-puppets-${s.id}`, title: s.title, age: "4+", stages: THREE_UP, skills: ["puppet", "finger puppet", "rhymes", ...s.skills], eylf: ["5.1", "5.3", "4.1"], description: s.description,
  craft: { type: "finger_puppets", pictures: s.pictures },
  need: [...BASIC, "Sticky tape", ACTUAL],
  steps: [
    "Colour each animal and its band.",
    "Cut around each puppet (the circle and band together).",
    "Wrap the band round a finger and glue the grey tab to make a ring.",
    "Sing a counting rhyme: one puppet goes down each time!",
  ],
}));

// ═══ Stand-ups (small world play) ═════════════════════════════════════════════
([
  { id: "transport", title: "Transport stand-ups", pictures: ["car", "bus", "fire-truck", "train"], description: "Stand-up vehicles for the block corner and road mats.", skills: ["transport", "vehicles", "small world"] },
  { id: "zoo", title: "Zoo stand-ups", pictures: ["lion", "elephant", "giraffe", "zebra"], description: "Stand-up zoo animals for block-built enclosures.", skills: ["zoo", "small world"] },
  { id: "aussie", title: "Aussie animal stand-ups", pictures: ["kangaroo", "koala", "cassowary", "crocodile"], description: "Stand-up Aussie animals for a bush or rainforest small world.", skills: ["aussie", "australian animals", "small world"] },
  { id: "farm", title: "Farm stand-ups", pictures: ["tractor", "cow", "sheep", "pig"], description: "A tractor and animals for a farm in the sandpit or block corner.", skills: ["farm", "small world"] },
]).forEach((s) => craft({
  id: `standups-${s.id}`, title: s.title, skills: ["stand-up", "pretend play", ...s.skills], eylf: ["4.1", "5.3", "1.4"], description: s.description,
  craft: { type: "standups", pictures: s.pictures },
  need: [...BASIC, CARD_STOCK],
  steps: [
    "Colour each picture.",
    "Cut around each card.",
    "Fold the bottom strip back along the dashed line so it stands up.",
    "Add them to blocks, sand or a road mat and tell a story.",
  ],
}));

// ═══ Fold-up 3D models ═════════════════════════════════════════════════════════
const NET_STEPS = [
  "Colour and decorate every side first — it's tricky once it's built.",
  "Cut around the thick outside line, keeping the grey tabs.",
  "Fold along every dashed line. Run a finger along each fold.",
  "Glue each grey tab inside the side next to it, one at a time. Hold for a few seconds.",
];
craft({
  id: "cube-dice", title: "Fold-up dice", age: "4+", stages: THREE_UP, skills: ["3d shape", "cube", "counting", "dice", "games"], eylf: ["4.2", "5.4"],
  description: "A big paper dice with dots 1–6 for board games, movement games and counting.",
  craft: { type: "cube", faces: [1, 3, 2, 4, 5, 6] }, need: [...BASIC, CARD_STOCK], steps: NET_STEPS,
});
craft({
  id: "cube-story", title: "Story cube", age: "4+", stages: THREE_UP, skills: ["3d shape", "cube", "storytelling", "oral language"], eylf: ["5.1", "5.3", "4.1"],
  description: "Roll the cube and tell a story with whatever lands on top.",
  craft: { type: "cube", faces: ["house", "dog", "rocket", "tree", "crown", "boat"] }, need: [...BASIC, CARD_STOCK], steps: NET_STEPS,
});
craft({
  id: "cube-feelings", title: "Feelings cube", age: "4+", stages: THREE_UP, skills: ["3d shape", "cube", "feelings", "emotional"], eylf: ["1.4", "3.1", "5.1"],
  description: "Roll it, name the feeling and share a time you felt that way.",
  craft: { type: "cube", faces: ["feeling-happy", "feeling-sad", "feeling-angry", "feeling-scared", "feeling-surprised", "feeling-calm"] }, need: [...BASIC, CARD_STOCK], steps: NET_STEPS,
});
craft({
  id: "cube-blank", title: "Make your own box", age: "4+", stages: THREE_UP, skills: ["3d shape", "cube", "design"], eylf: ["4.2", "5.3"],
  description: "A blank cube: draw your own dice, a gift box or a building block.",
  craft: { type: "cube", faces: ["", "", "", "", "", ""] }, need: [...BASIC, CARD_STOCK], steps: NET_STEPS,
});
craft({
  id: "house", title: "Fold-up house", age: "4+", stages: THREE_UP, skills: ["3d shape", "house", "home", "construction"], eylf: ["4.2", "2.1", "5.3"],
  description: "A little house with a roof: draw who lives inside and build a street together.",
  craft: { type: "house" }, need: [...BASIC, CARD_STOCK], steps: [...NET_STEPS.slice(0, 3), "Glue the end tab to join the walls, then fold the roof and glue it onto the tabs on the pointy walls."],
});
([["car", "Fold-up car"], ["bus", "Fold-up bus"], ["fire-truck", "Fold-up fire truck"]] as const).forEach(([vehicle, title]) => craft({
  id: `vehicle-${vehicle}`, title, age: "4+", stages: THREE_UP, skills: ["3d shape", "transport", "vehicles", "construction", vehicle.replace("-", " ")], eylf: ["4.2", "5.3"],
  description: `A box-shaped ${vehicle.replace("-", " ")} with wheels to glue on. Build a whole road of them.`,
  craft: { type: "vehicle", vehicle }, need: [...BASIC, CARD_STOCK],
  steps: [...NET_STEPS, "Cut out the four wheels and glue them on the sides."],
}));

// ═══ Moving things and STEM ═══════════════════════════════════════════════════
craft({
  id: "pinwheel", title: "Pinwheel", age: "4+", stages: THREE_UP, skills: ["wind", "weather", "science", "pinwheel"], eylf: ["4.1", "4.2", "2.4"],
  description: "A spinning pinwheel for windy days and weather learning.",
  craft: { type: "pinwheel" }, need: [...BASIC, "A pencil with an eraser, or a straw", "A pin or split pin (adult only)"],
  steps: [
    "Colour the square — bright colours look great spinning.",
    "Cut out the square, then cut along the four solid lines towards the middle. Stop at the end of each line.",
    "Bend (don't fold) each corner with a dot into the middle, one at a time.",
    "Adult: push the pin through all four dots and the middle, then into the pencil eraser. Blow!",
  ],
});
craft({
  id: "helicopters", title: "Paper helicopters (STEM test)", age: "6+", stages: OSHC, skills: ["stem", "science", "forces", "fair test"], eylf: ["4.2", "4.3", "4.1"],
  description: "Three sizes of spinning paper helicopter: which falls slowest? Predict, drop and compare.",
  craft: { type: "helicopters" }, need: ["Scissors", "Paper clips", "A timer (optional)"],
  steps: [
    "Cut out each helicopter. Cut the solid lines.",
    "Fold rotor A forward and rotor B back.",
    "Fold both side flaps in along the dashed lines, then fold the bottom up and add a paper clip.",
    "Drop them from up high. Predict first: which spins best? Try it with two clips too.",
  ],
});
craft({
  id: "rocket", title: "Toilet roll rocket", age: "4+", stages: THREE_UP, skills: ["space", "rocket", "recycling", "3d shape"], eylf: ["4.1", "5.3"],
  description: "A wrap, nose cone and fins to turn a toilet roll into a rocket.",
  craft: { type: "rocket" }, need: [...BASIC, "An empty toilet roll", "Sticky tape", ACTUAL],
  steps: [
    "Colour the wrap, nose cone and fins.",
    "Wrap the big piece round the toilet roll and glue the tab.",
    "Curl the nose cone into a cone, glue its tab and stick it on top.",
    "Fold the fins along the dashed lines and glue them round the bottom. 3, 2, 1… blast off!",
  ],
});
craft({
  id: "medals-sports", title: "Sports day medals", category: "occasions", skills: ["medal", "sports day", "celebration", "physical activity"], eylf: ["3.2", "1.3"],
  description: "Medals to colour for sports carnivals, obstacle courses and Olympic-style games.",
  craft: { type: "medals", labels: ["Great\nrunning!", "Best\ntry!", "Super\nteam!", "Never\ngave up!"] }, need: [...BASIC, "Hole punch", "Ribbon or wool"],
  steps: ["Colour each medal.", "Cut around the bumpy edge.", "Punch the hole and thread ribbon or wool through.", "Give one to a friend who tried hard!"],
});
craft({
  id: "medals-kindness", title: "Kindness medals", skills: ["medal", "kindness", "friendship"], eylf: ["1.4", "2.1"],
  description: "Medals children make and give to someone who helped or was kind.",
  craft: { type: "medals", labels: ["Kind\nfriend", "Great\nhelper", "Good\nlistener", "Thank\nyou!"] }, need: [...BASIC, "Hole punch", "Ribbon or wool"],
  steps: ["Colour each medal.", "Cut around the bumpy edge.", "Punch the hole and thread ribbon or wool through.", "Give it to someone and tell them why."],
});
([
  { id: "book-week", title: "Book Week bookmarks", category: "occasions" as CategoryId, pictures: ["owl", "dinosaur", "rocket", "koala"], words: ["Keep reading!", "Roar-some book", "Out of this world", "Read with me"], description: "Four bookmarks to colour for Book Week or a library visit." },
  { id: "ocean", title: "Ocean bookmarks", category: undefined, pictures: ["whale", "octopus", "turtle", "crab"], words: ["Dive into a book", "Read, read, read", "Shell-ebrate reading", "Snap up a book"], description: "Four sea creature bookmarks to colour, cut and laminate." },
]).forEach((b) => craft({
  id: `bookmarks-${b.id}`, title: b.title, category: b.category, age: "4+", stages: THREE_UP, skills: ["bookmark", "reading", "literacy", "book week"], eylf: ["5.2", "5.3"],
  description: b.description, craft: { type: "bookmarks", pictures: b.pictures, words: b.words },
  need: [...BASIC, "Hole punch", "Wool for a tassel (optional)"],
  steps: ["Colour each bookmark and the wavy pattern.", "Cut them out along the thick lines.", "Punch the hole and tie on a wool tassel.", "Laminate or cover with tape to last longer."],
}));

// ═══ Occasions: cards ═════════════════════════════════════════════════════════
const CARD_STEPS = [
  "Colour the front picture and decorate the back.",
  "Cut around the thick outside line.",
  "Fold along the dashed line so the pictures are on the outside.",
  "Inside: draw a picture, write a message or ask a grown-up to write what you say.",
];
const CARDS: { id: string; title: string; front: string; message: string; skills: string[]; description: string; eylf?: string[] }[] = [
  { id: "mothers-day", title: "Mother's Day card", front: "flower", message: "Happy\nMother's Day", skills: ["mother", "mothers day", "family"], description: "A fold-in-half card with flowers to colour. (See the Special person card for an inclusive choice.)" },
  { id: "fathers-day", title: "Father's Day card", front: "star", message: "Happy\nFather's Day", skills: ["father", "fathers day", "family"], description: "A fold-in-half card with a star to colour. (See the Special person card for an inclusive choice.)" },
  { id: "special-person", title: "Special person card", front: "heart", message: "You are\nspecial to me", skills: ["family", "special person", "inclusive"], description: "For a parent, carer, grandparent or anyone special — an inclusive choice for family days." },
  { id: "grandparents", title: "Grandparents Day card", front: "sunflower", message: "Happy\nGrandparents Day", skills: ["grandparents", "family"], description: "A sunflower card for grandparents, Nan, Pop, Grandma, Yiayia, Nonna, Lola…" },
  { id: "birthday", title: "Birthday card", front: "birthday-cake", message: "Happy\nbirthday!", skills: ["birthday", "celebration"], description: "A cake to colour for a friend's or family member's birthday." },
  { id: "thank-you", title: "Thank you card", front: "flower", message: "Thank you!", skills: ["thank you", "gratitude", "kindness"], description: "Say thanks to a helper, educator, visitor or friend." },
  { id: "get-well", title: "Get well soon card", front: "rainbow", message: "Get well\nsoon!", skills: ["get well", "kindness", "empathy"], description: "A rainbow to brighten the day for someone who is sick." },
  { id: "new-baby", title: "Welcome baby card", front: "baby", message: "Welcome,\nlittle one!", skills: ["new baby", "family"], description: "For a family with a new baby brother, sister or cousin." },
  { id: "friendship", title: "Friendship card", front: "feeling-loved", message: "You're my\nfriend!", skills: ["friendship", "kindness"], description: "A card to give a friend — Harmony Day, Friendship Day or any day." },
  { id: "christmas", title: "Christmas card", front: "christmas-tree", message: "Merry\nChristmas", skills: ["christmas", "celebration"], description: "A Christmas tree to colour and decorate." },
  { id: "easter", title: "Easter card", front: "easter-egg", message: "Happy\nEaster", skills: ["easter", "celebration"], description: "A patterned egg to colour for Easter." },
  { id: "lunar-new-year", title: "Lunar New Year card", front: "star", message: "Happy Lunar\nNew Year", skills: ["lunar new year", "celebration", "culture"], description: "A greeting for families celebrating Lunar New Year. Ask families how they say it at home." },
  { id: "diwali", title: "Diwali card", front: "star-night", message: "Happy\nDiwali", skills: ["diwali", "festival of lights", "celebration", "culture"], description: "A greeting for the festival of lights. Pair it with the diya lamp template." },
  { id: "eid", title: "Eid card", front: "moon", message: "Eid\nMubarak", skills: ["eid", "celebration", "culture"], description: "A crescent moon card for families celebrating Eid." },
];
CARDS.forEach((c) => craft({
  id: `card-${c.id}`, title: c.title, category: "occasions", skills: ["card", "writing", ...c.skills], eylf: c.eylf ?? ["2.1", "5.3", "5.4"], description: c.description,
  craft: { type: "card", front: c.front, message: c.message },
  need: [...BASIC.slice(0, 2), "Stickers or collage (optional)"],
  steps: CARD_STEPS,
}));
([
  { id: "birthday", title: "Pop-up birthday card", message: "Happy birthday!" },
  { id: "any", title: "Pop-up card for anyone", message: "This is for you!" },
]).forEach((c) => craft({
  id: `popup-${c.id}`, title: c.title, category: "occasions", age: "5+", stages: THREE_UP, skills: ["card", "pop-up", "writing"], eylf: ["4.2", "5.3", "5.4"],
  description: "Cut two slits and push the boxes through to make a pop-up card.",
  craft: { type: "popup_card", message: c.message }, need: [...BASIC.slice(0, 2), "Coloured paper (optional) to glue on the outside"],
  steps: [
    "Cut around the card. Fold it in half along the long dashed line, printed side inside.",
    "Keep it folded and cut along the short solid lines.",
    "Fold each flap back and forth along its dashed line, then open the card and push the flaps through to make boxes.",
    "Draw or glue a picture on the front of each box and write your message.",
  ],
}));

// ═══ Occasions: decorations and other makes ═══════════════════════════════════
craft({
  id: "christmas-decorations", title: "Christmas decorations", category: "occasions", skills: ["christmas", "decoration", "celebration"], eylf: ["2.1", "5.3"],
  description: "A star, tree, bauble, bell and stocking to colour and hang.",
  craft: { type: "ornaments", shapes: ["star", "tree", "bauble", "bell", "stocking", "star"] }, need: [...BASIC, "Hole punch", "Ribbon or string", "Glitter (optional)"],
  steps: ["Colour and decorate each shape.", "Cut around each one.", "Punch the hole and thread ribbon through.", "Hang them on a tree, a window or a branch."],
});
craft({
  id: "easter-eggs", title: "Hanging Easter eggs", category: "occasions", skills: ["easter", "decoration", "pattern"], eylf: ["2.1", "5.3", "4.1"],
  description: "Six patterned eggs to colour, cut and hang, or hide for an egg hunt.",
  craft: { type: "ornaments", shapes: ["egg"] }, need: [...BASIC, "Hole punch", "Ribbon or string"],
  steps: ["Colour each egg — make each pattern different.", "Cut around each egg.", "Punch the hole and thread string through.", "Hang them up, or hide them for an egg hunt."],
});
craft({
  id: "hearts", title: "Hanging hearts", category: "occasions", skills: ["heart", "decoration", "kindness"], eylf: ["1.4", "5.3"],
  description: "Six hearts: write a kind word on each and hang a kindness garland.",
  craft: { type: "ornaments", shapes: ["heart"] }, need: [...BASIC, "Hole punch", "String"],
  steps: ["Colour each heart.", "Write or draw something kind inside.", "Cut them out and punch the holes.", "Thread them on string to make a garland."],
});
craft({
  id: "lantern", title: "Paper lantern", category: "occasions", age: "4+", stages: THREE_UP, skills: ["lantern", "lunar new year", "diwali", "celebration"], eylf: ["2.1", "5.3", "4.2"],
  description: "A classic cut-and-roll paper lantern for Lunar New Year, Diwali, Christmas or any celebration of light.",
  craft: { type: "lantern" }, need: [...BASIC, "Stapler (adult)", "Glitter or sequins (optional)"],
  steps: [
    "Colour the lantern and handle. Cut both out along the outside lines.",
    "Fold the lantern in half along the long dashed line, printed side out.",
    "Cut along the solid lines from the fold. Stop where each line ends!",
    "Open it, roll it into a tube and glue the tab. Glue the handle across the top.",
  ],
});
craft({
  id: "diya", title: "Diya lamp (Diwali)", category: "occasions", skills: ["diwali", "festival of lights", "decoration", "culture"], eylf: ["2.2", "5.3"],
  description: "A big diya lamp to decorate with patterns, sequins or collage, plus two small ones for a garland.",
  craft: { type: "diya" }, need: [...BASIC, "Sequins, glitter or collage paper (optional)"],
  steps: ["Decorate the lamps with bright patterns, dots and collage.", "Colour the flames yellow, orange and red.", "Cut around each lamp and flame.", "Display them together, or string the small ones into a garland."],
});
craft({
  id: "red-envelope", title: "Lucky red envelope (Lunar New Year)", category: "occasions", age: "4+", stages: THREE_UP, skills: ["lunar new year", "envelope", "culture"], eylf: ["2.2", "5.3"],
  description: "Fold an envelope and fill it with a drawing or kind wish. Ask families what they put in theirs.",
  craft: { type: "envelope", label: "Good luck!" }, need: ["Red and gold pencils or crayons", "Scissors", "Glue stick"],
  steps: ["Colour the envelope red and gold.", "Cut around the outside line.", "Fold the side flaps back, then glue the bottom flap over them.", "Put a drawing or wish inside and tuck in the top flap."],
});
craft({
  id: "envelope-letter", title: "Envelope for post office play", age: "4+", stages: THREE_UP, skills: ["envelope", "letter writing", "post office", "writing"], eylf: ["5.4", "5.1"],
  description: "An envelope with 'To:' lines and a stamp box — great with the post office play space.",
  craft: { type: "envelope" }, need: [...BASIC],
  steps: ["Draw a stamp and write who it's to.", "Cut around the outside line.", "Fold the side flaps back, then glue the bottom flap over them.", "Write or draw a letter, pop it inside and post it!"],
});
craft({
  id: "basket-easter", title: "Easter basket", category: "occasions", age: "4+", stages: THREE_UP, skills: ["easter", "basket", "3d shape"], eylf: ["2.1", "4.2", "5.3"],
  description: "A fold-up basket with eggs on the sides, for an egg hunt.",
  craft: { type: "basket", decor: "eggs" }, need: [...BASIC, CARD_STOCK, "Stapler (adult)"],
  steps: ["Colour the basket and handle.", "Cut around the outside line.", "Fold up the four sides and glue the grey tabs inside.", "Glue or staple the handle across the top."],
});
craft({
  id: "basket-flowers", title: "Flower basket", age: "4+", stages: THREE_UP, skills: ["basket", "3d shape", "garden"], eylf: ["4.2", "5.3"],
  description: "A fold-up basket for nature treasures, a gift or a shop play space.",
  craft: { type: "basket", decor: "flowers" }, need: [...BASIC, CARD_STOCK, "Stapler (adult)"],
  steps: ["Colour the basket and handle.", "Cut around the outside line.", "Fold up the four sides and glue the grey tabs inside.", "Glue or staple the handle across the top."],
});
craft({
  id: "people-chain", title: "Harmony Day people chain", category: "occasions", age: "4+", stages: THREE_UP, skills: ["harmony day", "belonging", "diversity", "friendship"], eylf: ["2.2", "1.4", "2.1"],
  description: "Fold, cut and open a chain of people holding hands. Colour each one differently: everyone belongs.",
  craft: { type: "people_chain" }, need: ["Scissors", "Crayons or pencils", "Sticky tape to join chains"],
  steps: [
    "Cut out each strip along the outside line.",
    "Fold it like a fan along the dashed lines, with the person on top.",
    "Adult help: cut around the person through all the layers. Don't cut the red marks at the hands!",
    "Open it out. Colour each person to look like someone in your group, then join the chains together.",
  ],
});
([
  ["plain", "Paper chain: plain strips", "Plain strips to colour any way you like."],
  ["stripes", "Paper chain: stripes", "Striped strips to colour in."],
  ["dots", "Paper chain: spots", "Spotty strips to colour in."],
  ["hearts", "Paper chain: hearts", "Hearts on every strip for a kindness chain."],
  ["stars", "Paper chain: stars", "Stars on every strip for Christmas or end-of-year."],
  ["rainbow", "Paper chain: rainbow colours", "Each strip names its colour: red, orange, yellow, green, blue, purple. A colour-matching job!"],
  ["numbers", "Countdown chain 24 to 1", "24 numbered strips: tear one off each day to count down to Christmas, a holiday or big school."],
] as const).forEach(([pattern, title, description]) => craft({
  id: `chain-${pattern}`, title, category: "occasions", skills: ["paper chain", "decoration", ...(pattern === "numbers" ? ["counting", "number"] : pattern === "rainbow" ? ["colours"] : [])],
  eylf: pattern === "numbers" ? ["4.2", "5.4"] : ["5.3", "2.1"], description,
  craft: { type: "chain", pattern }, need: [...BASIC],
  steps: pattern === "numbers"
    ? ["Colour and cut out the strips.", "Make a loop with 1 and glue the grey end.", "Thread 2 through it, loop and glue. Keep going up to 24.", "Hang it up and tear off one loop each day."]
    : ["Colour each strip.", "Cut along the thick lines.", "Make a loop and glue the grey end.", "Thread the next strip through the loop and glue. How long can your chain get?"],
}));

export const CRAFT_ENTRIES: PrintableEntry[] = out;
