// All-ages additions to the ready-to-print library: babies, toddlers, twos,
// school age (OSHC), families and inclusion. Same rules as the rest of the
// library: original content written for DR. SparkPlay, static data only,
// zero AI credits, one A4 page per sheet, Australian words and places.
//
// Research notes behind the choices (genre-level, no competitor content):
//   - EYLF V2.0 and MTOP V2.0 share the same five outcomes, so codes below
//     are the same numbers for both frameworks (MTOP for school age).
//   - Babies and toddlers learn through adult-led, relational play: tummy
//     time (Australian 24-hour movement guidelines: at least 30 minutes a
//     day for babies not yet moving), serve-and-return talk, songs and
//     rhymes, high-contrast images, treasure baskets, peekaboo.
//   - "Fun for kids, staff and parents": educator play cards and group game
//     cards, family take-home cards with a slip that brings home learning
//     back to the centre, family challenges and trackers.
//   - Inclusion: visual routine / choice / first–then cards, home-language
//     word sheets, and First Nations perspectives taught WITH local Elders
//     and community. These sheets never invent language words or stories.
//
// Traditional nursery rhymes and playground games are named, not reproduced.

import type {
  PrintableEntry, SheetEntry, ClassicEntry, CategoryId, AgeBand, StageId, Audience, PlayCardData, MiniCard, HuntItem,
  ProjectBrief, ContrastPattern, TraceShape,
} from "./catalogue";

const out: PrintableEntry[] = [];
const sheet = (e: Omit<SheetEntry, "source">) => { out.push({ ...e, source: "sheet" }); };
const classic = (e: Omit<ClassicEntry, "source">) => { out.push({ ...e, source: "classic" }); };

interface CardDef {
  id: string; title: string; category: CategoryId; age: AgeBand; stages?: StageId[];
  skills: string[]; eylf: string[]; description: string; card: PlayCardData;
}
function playCard(audience: Audience, d: CardDef) {
  sheet({
    id: d.id, title: d.title, category: d.category, age: d.age, stages: d.stages, audience,
    skills: d.skills, eylf: d.eylf, description: d.description,
    spec: { kind: "play_card", card: audience === "family" ? { ...d.card, returnSlip: true } : d.card },
  });
}
const educatorCard = (d: CardDef) => playCard("educator", d);
const familyCard = (d: CardDef) => playCard("family", d);

const h = (emoji: string, label: string): HuntItem => ({ emoji, label });
const m = (emoji: string, title: string, ...lines: string[]): MiniCard => ({ emoji, title, lines });

const BIRTH_TO_FIVE: StageId[] = ["babies", "toddlers", "twos", "preschool"];
const ONE_TO_FIVE: StageId[] = ["toddlers", "twos", "preschool"];
const TWO_TO_FIVE: StageId[] = ["twos", "preschool"];
const TWO_TO_TWELVE: StageId[] = ["twos", "preschool", "school-age"];
const THREE_TO_TWELVE: StageId[] = ["preschool", "school-age"];
const ALL: StageId[] = ["babies", "toddlers", "twos", "preschool", "school-age"];
const OSHC: StageId[] = ["school-age"];

// ═══ BABIES (0–12 months) ════════════════════════════════════════════════════
educatorCard({
  id: "baby-tummy-time-mirror", title: "Tummy time: who's in the mirror?", category: "baby-play", age: "0+",
  skills: ["tummy time", "head control", "self-awareness"], eylf: ["3.2", "1.3"],
  description: "A short, happy tummy time with a baby-safe mirror to look at and talk about.",
  card: {
    emoji: "🪞", need: ["Baby-safe unbreakable mirror", "Soft mat or rug on the floor", "A rolled towel (optional)"],
    steps: [
      "Lie baby on their tummy on the mat, forearms under their shoulders.",
      "Stand the mirror up just in front of their face.",
      "Get down to baby's eye level, beside the mirror.",
      "Talk about what baby can see. Pause and wait for a reply.",
      "Stop while baby is still happy. Little and often is best.",
    ],
    say: ["\"Who's that? It's you!\"", "\"I can see your eyes… and your nose!\"", "Copy any coos or babbles back, then wait."],
    lookFor: ["Lifting and turning the head", "Pushing up on forearms", "Smiling at or reaching for the mirror"],
    easier: "Do tummy time on your chest, lying back on a cushion.",
    harder: "Move the mirror a little to one side so baby turns or pivots.",
    safety: "Always supervise. Babies sleep on their backs, play on their tummies.",
  },
});
educatorCard({
  id: "baby-reach-and-roll", title: "Tummy time: reach for it", category: "baby-play", age: "0+",
  skills: ["reaching", "rolling", "gross motor"], eylf: ["3.2", "4.1"],
  description: "A favourite toy placed just out of reach to encourage reaching, pivoting and rolling.",
  card: {
    emoji: "🧸", need: ["Soft mat", "2–3 bright toys that make a sound", "A small ball"],
    steps: [
      "With baby on their tummy, shake a toy to get their attention.",
      "Put it down just out of reach in front of them.",
      "Cheer each reach, wriggle or push, then let them get it.",
      "Slowly roll a ball across in front of baby so their eyes follow it.",
      "Try a toy at the side to tempt a roll.",
    ],
    say: ["\"Where's the rattle? Can you get it?\"", "\"You're reaching! Nearly there!\"", "\"You got it!\""],
    lookFor: ["Eyes following a moving toy", "Reaching with one hand while leaning on the other", "Pivoting or rolling"],
    easier: "Put the toy closer so baby gets it with a small stretch.",
    harder: "Put toys in a half circle so baby turns to reach each one.",
    safety: "Check toys are too big to swallow and have no loose parts.",
  },
});
educatorCard({
  id: "baby-peekaboo", title: "Peekaboo and where did it go?", category: "baby-play", age: "0+",
  skills: ["object permanence", "turn-taking", "attachment"], eylf: ["1.1", "4.1"],
  description: "Hide your face, then a toy, to play with the idea that things still exist when hidden.",
  card: {
    emoji: "🙈", need: ["A light scarf or cloth", "A small favourite toy"],
    steps: [
      "Sit face to face. Cover your face with your hands or the scarf.",
      "Pause… then uncover with a big smile: \"Peekaboo!\"",
      "Let baby pull the scarf off your face.",
      "Older babies: hide a toy half under the scarf. Then hide it fully.",
      "Swap: pop the scarf on baby's head and wait for them to pull it off.",
    ],
    say: ["\"Where's Mel? … Here I am!\"", "\"Where's teddy gone? Is he under there?\"", "\"You found him!\""],
    lookFor: ["Anticipating the reveal and smiling", "Pulling the scarf away", "Searching for a fully hidden toy (around 8–12 months)"],
    easier: "Hide just your eyes, very briefly.",
    harder: "Hide a toy under one of two cloths and see if baby picks the right one.",
  },
});
educatorCard({
  id: "baby-treasure-basket", title: "Treasure basket", category: "baby-play", age: "0+",
  skills: ["sensory exploration", "grasping", "curiosity"], eylf: ["4.1", "4.2"],
  description: "A low basket of everyday and natural objects for a sitting baby to explore with hands and mouth.",
  card: {
    emoji: "🧺", need: ["A sturdy, low basket", "6–10 safe objects: wooden spoon, metal measuring cup, large pinecone, soft brush, silk scarf, big shell, knitted ball"],
    steps: [
      "Sit baby supported, with the basket within easy reach.",
      "Let baby choose. Don't hand things over or show them how.",
      "Stay close and calm. Watch, and name things only when baby looks to you.",
      "Swap a few objects each week to keep it interesting.",
      "Wash or wipe objects after each session.",
    ],
    say: ["\"That's cold, isn't it? It's metal.\"", "\"Bang, bang! What a big sound.\"", "Mostly: quiet, interested watching."],
    lookFor: ["Passing objects hand to hand", "Mouthing, shaking, banging to find out about things", "Long, focused attention"],
    easier: "Fewer objects, all easy to grasp.",
    harder: "Add objects that open, nest or fit together.",
    safety: "Every object must be bigger than a film canister (choke test), clean, with no sharp edges or loose parts.",
  },
});
educatorCard({
  id: "baby-serve-and-return", title: "Serve and return: baby talk", category: "baby-play", age: "0+",
  skills: ["early communication", "turn-taking", "attachment"], eylf: ["5.1", "1.1"],
  description: "Notice what baby is 'serving' — a look, a sound, a point — and return it with words and warmth.",
  card: {
    emoji: "💬", need: ["Nothing but you", "A quiet moment: nappy change, bottle, lap time"],
    steps: [
      "Notice the serve: baby looks, coos, babbles, points or reaches.",
      "Return it: smile, copy the sound, or name what baby is looking at.",
      "Take turns: pause and give baby time to answer.",
      "Keep the back-and-forth going as long as baby is interested.",
      "Notice when baby turns away — that means they need a rest.",
    ],
    say: ["Copy baby: \"Ba-ba-ba!\" … wait …", "\"You're looking at the bird! Bird.\"", "Use your home language — every language helps."],
    lookFor: ["Baby waiting for your turn, then 'answering'", "New sounds or babble strings", "Pointing (around 9–12 months)"],
    easier: "Copy baby's facial expressions as well as sounds.",
    harder: "Add a gesture or simple sign to a word you use often (more, finished, milk).",
  },
});
educatorCard({
  id: "baby-bubbles", title: "Bubble watching", category: "baby-play", age: "0+",
  skills: ["visual tracking", "reaching", "cause and effect"], eylf: ["4.1", "3.2"],
  description: "Slow bubbles for baby to watch, follow and reach for — a lovely tummy-time or lying-down activity.",
  card: {
    emoji: "🫧", need: ["Bubble mixture and wand (for the adult only)"],
    steps: [
      "Lie baby on their back or tummy, or sit them supported.",
      "Blow a few slow bubbles above or in front of baby, not at their face.",
      "Talk about where they float and when they pop.",
      "Pause and wait — does baby kick, wave or look at you for more?",
      "Blow more when baby 'asks'.",
    ],
    say: ["\"Up, up, up… pop!\"", "\"More bubbles?\"", "\"Where did it go?\""],
    lookFor: ["Eyes tracking the bubbles", "Reaching or swiping", "Asking for more with sounds or movement"],
    harder: "Older babies: blow bubbles low so they can crawl after them.",
    safety: "Keep bubble mixture well away from baby's mouth and eyes.",
  },
});
educatorCard({
  id: "baby-kitchen-band", title: "Shake, bang, rattle", category: "baby-play", age: "0+", stages: ["babies", "toddlers"],
  skills: ["cause and effect", "rhythm", "grasping"], eylf: ["5.3", "4.1"],
  description: "Make music with everyday objects and copy each other's rhythms.",
  card: {
    emoji: "🥁", need: ["Pots, wooden spoons, a sealed bottle of rice, a metal bowl"],
    steps: [
      "Sit with baby and show one 'instrument' at a time.",
      "Let baby bang, shake or drop it — any sound is a great sound.",
      "Copy baby's rhythm back to them.",
      "Play loud and soft, fast and slow, and see if baby copies you.",
      "Sing a favourite song and bang along.",
    ],
    say: ["\"Bang! Bang! You made a big sound!\"", "\"Soft… shh… now LOUD!\"", "\"Your turn!\""],
    lookFor: ["Repeating an action to make the sound again", "Copying a rhythm", "Bouncing or 'dancing' to music"],
    safety: "Tape the rice bottle lid shut. Keep it gentle near little ears.",
  },
});
educatorCard({
  id: "baby-crawl-path", title: "Crawling tunnels and cushion mountains", category: "baby-play", age: "0+", stages: ["babies", "toddlers"],
  skills: ["crawling", "climbing", "body awareness"], eylf: ["3.2", "4.2"],
  description: "A soft obstacle path to crawl over, under and through for babies on the move.",
  card: {
    emoji: "🏔️", need: ["Cushions and pillows", "A big cardboard box open at both ends, or a play tunnel", "A favourite toy to crawl towards"],
    steps: [
      "Set up a short path: cushions to crawl over, a box to crawl through.",
      "Sit at the far end with the toy and call baby's name.",
      "Cheer every bit of effort, not just finishing.",
      "Change the order so it stays interesting.",
      "Let baby explore it their own way, even backwards!",
    ],
    say: ["\"Over the mountain!\"", "\"Through the tunnel… peekaboo!\"", "\"You climbed up!\""],
    lookFor: ["Crawling on hands and knees", "Pulling up on cushions", "Planning a way over or around"],
    easier: "Flat path with one low cushion.",
    harder: "Add a gentle slope (cushion against the couch) for toddlers.",
    safety: "Soft, stable things only, on a clear floor. Stay within arm's reach.",
  },
});
educatorCard({
  id: "baby-books", title: "Sharing books with babies", category: "baby-play", age: "0+", stages: ["babies", "toddlers"],
  skills: ["early literacy", "vocabulary", "attachment"], eylf: ["5.2", "5.1"],
  description: "Short, cosy book times where baby leads: pointing, patting, chewing and turning pages.",
  card: {
    emoji: "📚", need: ["Board books, cloth books or touch-and-feel books", "A cosy lap"],
    steps: [
      "Hold baby on your lap so you both see the book.",
      "Let baby choose, hold, pat or mouth the book.",
      "You don't have to read every word — talk about the pictures.",
      "Point and name. Make the animal sounds. Copy baby's sounds.",
      "Stop when baby wanders off. Try again later.",
    ],
    say: ["\"Look, a dog! Woof woof!\"", "\"Where's the duck? There it is!\"", "\"Shall we turn the page?\""],
    lookFor: ["Looking at pictures for longer", "Patting or pointing at pictures", "Helping turn thick pages"],
    harder: "Toddlers: ask \"Where's the…?\" and wait for them to point.",
  },
});
educatorCard({
  id: "baby-sensory-bottles", title: "Sensory bottles", category: "baby-play", age: "0+", stages: ["babies", "toddlers"],
  skills: ["visual tracking", "sensory exploration", "cause and effect"], eylf: ["4.1", "4.2"],
  description: "Sealed bottles of colour, glitter and things that move, to roll, shake and watch.",
  card: {
    emoji: "🍼", need: ["Clean clear plastic bottles", "Water, a drop of food colouring, glitter, beads, pompoms or rice", "Strong glue or tape for the lids"],
    steps: [
      "Fill bottles with different things: water and glitter, rice and beads, pompoms.",
      "Glue and tape the lids shut. Check them every day.",
      "Lay baby on their tummy and roll a bottle slowly in front of them.",
      "Let sitting babies hold, shake and roll them.",
      "Talk about what you both see and hear.",
    ],
    say: ["\"Look, it's sparkly!\"", "\"Shake, shake… listen!\"", "\"Roll it to me!\""],
    lookFor: ["Watching things settle", "Shaking to make sound again", "Rolling the bottle back"],
    safety: "Lids glued and taped. Throw away any bottle that cracks or leaks.",
  },
});
educatorCard({
  id: "baby-water-tray", title: "Splash tray", category: "baby-play", age: "0+", stages: ["babies", "toddlers"],
  skills: ["sensory exploration", "cause and effect", "fine motor"], eylf: ["4.1", "3.2"],
  description: "A shallow tray of water with cups and floating toys for babies who can sit up.",
  card: {
    emoji: "💦", need: ["A low tray with 2–3 cm of lukewarm water", "Cups, a sponge, floating toys", "Towels"],
    steps: [
      "Sit baby beside the tray on a towel, with you right next to them.",
      "Pat the water first to show the splash, then let baby try.",
      "Offer a cup to fill and tip, and a sponge to squeeze.",
      "Name the actions: splash, pour, squeeze, float.",
      "Empty the tray as soon as you finish.",
    ],
    say: ["\"Splash! Wet hands!\"", "\"Pour it out… all gone!\"", "\"The duck is floating.\""],
    lookFor: ["Patting and splashing on purpose", "Watching water pour", "Picking up floating toys"],
    safety: "Never leave a baby near water, even for a moment. Empty it straight after.",
  },
});
sheet({
  id: "baby-lap-rhymes", title: "Lap and finger rhyme cards", category: "baby-play", age: "0+", stages: ["babies", "toddlers"], audience: "educator",
  skills: ["rhyme", "rhythm", "attachment"], eylf: ["5.1", "1.1"],
  description: "Cut-out cards of traditional lap and finger rhymes with the actions — keep them on a ring in the baby room.",
  spec: {
    kind: "mini_cards",
    note: "Traditional rhymes. Sing them in any language your families use — ask them to teach you their favourites.",
    cards: [
      m("✋", "Round and round the garden", "Trace circles on baby's palm.", "Walk fingers up the arm.", "Gentle tickle under the chin."),
      m("🐷", "This little piggy", "Wiggle one toe for each line.", "Run fingers up to a tickle at the end."),
      m("🐴", "Horsey bounce", "Bounce baby gently on your knees.", "Slow, then faster, then a soft 'fall' into your arms."),
      m("👏", "Pat-a-cake", "Clap baby's hands together gently.", "Roll, pat and mark, then 'pop it in the oven'."),
      m("⭐", "Twinkle twinkle", "Open and close your hands like stars.", "Point up to the sky."),
      m("🚣", "Row, row, row your boat", "Sit facing each other holding hands.", "Rock gently forward and back."),
    ],
  },
});
const HC_SETS: { id: string; title: string; patterns: ContrastPattern[] }[] = [
  { id: "1", title: "High-contrast cards 1", patterns: ["bullseye", "stripes", "face", "checks"] },
  { id: "2", title: "High-contrast cards 2", patterns: ["spiral", "dots", "zigzag", "star"] },
  { id: "3", title: "High-contrast cards 3", patterns: ["face", "waves", "checks", "bullseye"] },
];
HC_SETS.forEach((s) => {
  sheet({
    id: `baby-high-contrast-${s.id}`, title: s.title, category: "baby-play", age: "0+", audience: "educator",
    skills: ["visual development", "focus", "tummy time"], eylf: ["4.1", "3.2"],
    description: "Bold black-and-white patterns newborns can see. Cut out, stand beside the change table or use in tummy time.",
    spec: { kind: "high_contrast", patterns: s.patterns },
  });
});
familyCard({
  id: "family-baby-tummy-time", title: "Tummy time at home", category: "family", age: "0+",
  skills: ["tummy time", "head control", "bonding"], eylf: ["3.2", "1.1"],
  description: "A take-home card for families: easy ways to fit in tummy time every day.",
  card: {
    emoji: "👶", need: ["A rug or mat on the floor", "You!"],
    steps: [
      "Do a little tummy time after each nappy change, when baby is awake and happy.",
      "Get down on the floor face to face — you are baby's favourite toy.",
      "Try tummy time on your chest, across your lap or on the bed with you right there.",
      "Start with a minute or two. Build up to about 30 minutes across the day.",
      "Stop before baby gets upset, and try again later.",
    ],
    say: ["Sing, chat and make funny faces.", "Talk in the language you speak at home.", "\"You lifted your head — clever you!\""],
    lookFor: ["Lifting head higher each week", "Pushing up on arms", "Rolling over"],
    safety: "Tummy time is for awake time with an adult watching. Baby always sleeps on their back.",
  },
});
sheet({
  id: "family-baby-tummy-tracker", title: "Our tummy time week", category: "family", age: "0+", audience: "family",
  skills: ["tummy time", "routines"], eylf: ["3.2"],
  description: "A week chart for families to tick off tummy time, songs and books — bring it back to share.",
  spec: {
    kind: "tracker", columns: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    rows: [h("🟢", "Tummy time (morning)"), h("🟡", "Tummy time (afternoon)"), h("🔵", "Tummy time (evening)"), h("🎵", "We sang together"), h("📚", "We shared a book"), h("🌳", "We went outside")],
    note: "Aim for about 30 minutes of tummy time across the day, in short bursts. Tell your educator what baby enjoyed!",
  },
});

// ═══ TODDLERS (1–2) ══════════════════════════════════════════════════════════
educatorCard({
  id: "toddler-posting", title: "Posting box", category: "toddler-play", age: "1+", stages: ["toddlers", "twos"],
  skills: ["hand–eye coordination", "object permanence", "fine motor"], eylf: ["4.2", "3.2"],
  description: "Post lids, pegs or blocks through a slot in a box — and find them again.",
  card: {
    emoji: "📮", need: ["A tissue box or tub with a slot or hole cut in the lid", "Big jar lids, blocks or pegs"],
    steps: [
      "Show the box and post one thing through: \"In it goes!\"",
      "Hand toddlers the next one and wait.",
      "Open the lid to find them all again: \"Here they are!\"",
      "Let them tip them out and start again (and again!).",
      "Try a round hole and a long slot for different shapes.",
    ],
    say: ["\"In! … In! … In!\"", "\"Where did it go?\"", "\"All gone! Let's find them.\""],
    lookFor: ["Turning an object to fit the slot", "Repeating the action", "Using one word, like \"in\" or \"gone\""],
    easier: "A big hole and big blocks.",
    harder: "A slot that only fits when the lid is turned the right way.",
    safety: "Use objects too big to swallow.",
  },
});
educatorCard({
  id: "toddler-stack-crash", title: "Build it up, knock it down", category: "toddler-play", age: "1+", stages: ["toddlers", "twos"],
  skills: ["stacking", "cause and effect", "turn-taking"], eylf: ["4.2", "4.1"],
  description: "Stack blocks, boxes or cups together, then the best bit — knock them over.",
  card: {
    emoji: "🧱", need: ["Big soft blocks, stacking cups or empty boxes"],
    steps: [
      "Build a tower of two or three together.",
      "Count as you go: \"one… two… three!\"",
      "Let your toddler knock it down. Cheer!",
      "Take turns building and knocking.",
      "Try a wall, a road or a bridge too.",
    ],
    say: ["\"Up, up, up!\"", "\"Ready, set… CRASH!\"", "\"My turn, your turn.\""],
    lookFor: ["Stacking two or more blocks", "Waiting for a turn", "Saying \"more\" or \"again\""],
    easier: "Stack big boxes that don't need careful placing.",
    harder: "Nest cups biggest to smallest.",
  },
});
educatorCard({
  id: "toddler-fill-empty", title: "Fill it, tip it", category: "toddler-play", age: "1+", stages: ["toddlers", "twos"],
  skills: ["fine motor", "early maths (full / empty)", "concentration"], eylf: ["4.2", "5.4"],
  description: "Scoop, fill and tip sand, water, leaves or pompoms — early capacity and maths words.",
  card: {
    emoji: "🪣", need: ["A tub of sand, water, leaves or big pompoms", "Cups, scoops, buckets and a funnel"],
    steps: [
      "Set out the tub and a few containers at toddler height.",
      "Let toddlers explore first — no right way.",
      "Join in beside them and fill a bucket slowly.",
      "Tip it out together.",
      "Name the words as they happen: full, empty, more, heavy.",
    ],
    say: ["\"It's full! Tip it out!\"", "\"Empty… all gone!\"", "\"Is it heavy?\""],
    lookFor: ["Filling a container on purpose", "Pouring from one container to another", "Using words like full, more, gone"],
    safety: "Supervise water play closely and empty tubs afterwards.",
  },
});
educatorCard({
  id: "toddler-animal-bag", title: "What's in the bag? Animal sounds", category: "toddler-play", age: "1+", stages: ["toddlers", "twos"],
  skills: ["first words", "listening", "animal names"], eylf: ["5.1", "5.2"],
  description: "Pull toy animals out of a bag one at a time and make their sounds together.",
  card: {
    emoji: "🐮", need: ["A cloth bag", "5–6 toy animals (cow, dog, duck, cat, kookaburra, kangaroo)"],
    steps: [
      "Shake the bag: \"What's in the bag?\"",
      "Pull out one animal slowly. Name it and make its sound.",
      "Pass it round so everyone can hold it.",
      "Let children take a turn to pull one out.",
      "Next time, make the sound first and see who guesses.",
    ],
    say: ["\"Moo! It's a cow!\"", "\"What does the duck say?\"", "\"Kookaburra laughs: ha-ha-ha!\""],
    lookFor: ["Copying animal sounds", "Naming an animal", "Waiting while someone else has a turn"],
    harder: "Twos: sing a farm song and add the animal from the bag.",
  },
});
educatorCard({
  id: "toddler-tea-party", title: "Teddy's tea party", category: "toddler-play", age: "1+", stages: ["toddlers", "twos"],
  skills: ["pretend play", "social skills", "vocabulary"], eylf: ["1.4", "5.1"],
  description: "Simple pretend play: feed teddy, pour the tea and share the food.",
  card: {
    emoji: "🫖", need: ["Teddies or dolls", "Plastic cups, plates, a teapot and play food", "A blanket"],
    steps: [
      "Sit the teddies on a blanket.",
      "Pretend to pour a cup for teddy, then one for you.",
      "Offer the teapot to the children and wait.",
      "Follow their lead — if teddy is suddenly going to bed, go with it!",
      "Pack up together: \"Bye-bye, tea party.\"",
    ],
    say: ["\"Teddy's hungry! What will he eat?\"", "\"One for you, one for me.\"", "\"Is it hot? Blow on it!\""],
    lookFor: ["Pretending one thing is another", "Feeding or caring for a doll", "Two-word phrases (\"teddy eat\")"],
    easier: "Just a cup and a teddy.",
    harder: "Add a phone or shopping bag to grow the story.",
  },
});
educatorCard({
  id: "toddler-ball-roll", title: "Roll it to me", category: "toddler-play", age: "1+", stages: ["toddlers", "twos"],
  skills: ["turn-taking", "gross motor", "social connection"], eylf: ["1.4", "3.2"],
  description: "Sit legs apart and roll a ball back and forth — first turn-taking games.",
  card: {
    emoji: "⚽", need: ["A big soft ball"],
    steps: [
      "Sit on the floor facing the child, legs apart to make a 'goal'.",
      "Roll the ball gently: \"To you!\"",
      "Wait for them to roll it back, then cheer.",
      "Add a third person to make a circle.",
      "Try sitting a little further apart.",
    ],
    say: ["\"Ready… roll!\"", "\"To you… to me!\"", "\"Who's next?\""],
    lookFor: ["Pushing the ball back on purpose", "Waiting for a turn", "Looking at the person they roll to"],
    harder: "Twos: stand and kick, or throw into a basket.",
  },
});
educatorCard({
  id: "toddler-big-scribble", title: "Big paper scribbling", category: "toddler-play", age: "1+", stages: ["toddlers", "twos"],
  skills: ["early mark making", "grasp", "self-expression"], eylf: ["5.3", "4.2"],
  description: "A whole table or floor covered in paper and chunky crayons — mark making with the whole arm.",
  card: {
    emoji: "🖍️", need: ["A big sheet of paper taped to the floor or a table", "Chunky crayons or thick chalk"],
    steps: [
      "Tape the paper down so it doesn't slide.",
      "Put out a few chunky crayons.",
      "Sit and draw too: big circles, lines and dots.",
      "Describe the marks: \"Round and round!\" \"Up and down!\"",
      "Write the child's words beside their marks, and date it.",
    ],
    say: ["\"Tell me about your drawing.\"", "\"Zoom, zoom — a fast line!\"", "\"Dot, dot, dot!\""],
    lookFor: ["Holding the crayon in a fist grip (that's normal)", "Making marks on purpose", "Naming a scribble"],
    harder: "Twos: try painting on the same paper with water and big brushes outside.",
  },
});
educatorCard({
  id: "toddler-nature-bag", title: "Nature collecting walk", category: "toddler-play", age: "1+", stages: ["toddlers", "twos", "preschool"],
  skills: ["exploring nature", "vocabulary", "walking"], eylf: ["2.4", "4.1"],
  description: "A slow walk around the yard with a bag to collect leaves, gumnuts and sticks.",
  card: {
    emoji: "🍂", need: ["A small paper bag each", "A tray for sorting afterwards"],
    steps: [
      "Give each child a bag and walk slowly around the yard.",
      "Stop wherever they stop. Look closely together.",
      "Name what they pick up: leaf, stick, gumnut, bark.",
      "Back inside, tip the bags onto a tray.",
      "Sort by size or colour, or just feel and smell them.",
    ],
    say: ["\"What did you find?\"", "\"Is it rough or smooth?\"", "\"Smell it — eucalyptus!\""],
    lookFor: ["Curiosity and close looking", "Pointing to share a find", "New words"],
    safety: "Check for mushrooms, berries and anything sharp before you go.",
  },
});
const BIG_SHAPES: { id: string; title: string; age: AgeBand; stages: StageId[]; shapes: TraceShape[]; label: string }[] = [
  { id: "circle", title: "Big circle to scribble, paint or sticker", age: "1+", stages: ["toddlers", "twos"], shapes: ["circle"], label: "circle" },
  { id: "heart", title: "Big heart to paint or collage", age: "1+", stages: ["toddlers", "twos"], shapes: ["heart"], label: "heart" },
  { id: "star", title: "Big star to paint or collage", age: "2+", stages: TWO_TO_FIVE, shapes: ["star"], label: "star" },
  { id: "circle-square", title: "Paint the shapes: circle and square", age: "2+", stages: TWO_TO_FIVE, shapes: ["circle", "square"], label: "" },
  { id: "triangle-heart", title: "Paint the shapes: triangle and heart", age: "2+", stages: TWO_TO_FIVE, shapes: ["triangle", "heart"], label: "" },
];
BIG_SHAPES.forEach((s) => {
  sheet({
    id: `big-shape-${s.id}`, title: s.title, category: "toddler-play", age: s.age, stages: s.stages,
    skills: ["mark making", "sensory art", "shapes"], eylf: ["5.3", "4.2"],
    description: "One huge, bold outline: scribble with chunky crayons, dab paint, stick stickers or glue on scrunched tissue paper.",
    spec: { kind: "big_shape", shapes: s.shapes, label: s.label || undefined },
  });
});
familyCard({
  id: "family-toddler-kitchen", title: "Play in the kitchen", category: "family", age: "1+", stages: ["toddlers", "twos"],
  skills: ["everyday learning", "vocabulary", "fine motor"], eylf: ["4.2", "5.1"],
  description: "Take-home ideas for toddlers while you cook: pots, plastic containers and lots of talk.",
  card: {
    emoji: "🍳", need: ["A low cupboard of safe things: plastic tubs, lids, wooden spoons, a pot"],
    steps: [
      "Give your toddler their own cupboard or box of safe kitchen things.",
      "Let them stack, bang, fill and empty while you cook.",
      "Talk about what you're doing: chop, stir, pour, hot, cold.",
      "Let them help: wash vegies, tear lettuce, stir a bowl.",
      "Name foods in your home language and in English.",
    ],
    say: ["\"I'm chopping the carrot. Crunch!\"", "\"Can you find the big lid?\"", "\"Stir, stir, stir!\""],
    lookFor: ["Copying what you do", "Matching lids to tubs", "New food words"],
    safety: "Keep little ones away from the stove, knives and cleaning cupboards.",
  },
});
familyCard({
  id: "family-toddler-bath", title: "Bath time science", category: "family", age: "1+", stages: ["toddlers", "twos", "preschool"],
  skills: ["early science", "vocabulary", "sensory play"], eylf: ["4.1", "4.2"],
  description: "Sink or float, pour and squeeze — easy science in the bath.",
  card: {
    emoji: "🛁", need: ["Bath toys, a plastic cup, a sponge, a funnel", "Things to test: a cork, a spoon, a plastic lid"],
    steps: [
      "Put one thing in the water: does it sink or float?",
      "Ask your child to guess first.",
      "Pour water through a funnel and over hands.",
      "Squeeze the sponge — where does the water go?",
      "Sing a bath song while you wash.",
    ],
    say: ["\"Will it sink or float?\"", "\"Down it goes — it sank!\"", "\"Squeeze! Drip, drip, drip.\""],
    lookFor: ["Guessing before testing", "Pouring carefully", "Using 'sink' and 'float'"],
    safety: "Stay with your child the whole time — babies and toddlers can drown in a few centimetres of water.",
  },
});
sheet({
  id: "family-read-together-tracker", title: "Read, sing and talk every day", category: "family", age: "1+", stages: BIRTH_TO_FIVE, audience: "family",
  skills: ["early literacy", "routines", "family partnership"], eylf: ["5.2", "5.1"],
  description: "A week chart for families: tick when you read, sing, talk about the day and play outside.",
  spec: {
    kind: "tracker", columns: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    rows: [h("📚", "We read a book"), h("🎵", "We sang a song"), h("💬", "We talked about our day"), h("🌳", "We played outside"), h("🗣️", "We used our home language")],
    note: "Every language counts! Books in your home language, stories you tell, songs from your culture all build strong readers.",
  },
});

// ═══ TWOS (2–3) ══════════════════════════════════════════════════════════════
const TWOS_STROKES: { id: string; title: string; rows: ("vertical" | "horizontal" | "circle" | "wave")[] }[] = [
  { id: "lines", title: "Big lines: up, down and across", rows: ["vertical", "horizontal", "vertical"] },
  { id: "round", title: "Big lines: round and round", rows: ["circle", "horizontal", "circle"] },
  { id: "wavy", title: "Big lines: wavy roads", rows: ["wave", "horizontal", "wave"] },
];
TWOS_STROKES.forEach((s, i) => {
  sheet({
    id: `twos-strokes-${s.id}`, title: s.title, category: "toddler-play", age: "2+", stages: TWO_TO_FIVE,
    skills: ["mark making", "pencil control", "fine motor"], eylf: ["4.2", "3.2"],
    description: "Just three rows, spaced out, for chunky crayons, finger paint or a paintbrush.",
    spec: { kind: "strokes", rows: s.rows }, theme: ["aussie", "transport", "farm"][i],
  });
});
educatorCard({
  id: "twos-colour-hunt", title: "Colour hunt", category: "toddler-play", age: "2+", stages: TWO_TO_FIVE,
  skills: ["colour names", "matching", "vocabulary"], eylf: ["5.4", "4.2"],
  description: "Pick a colour and search the room or yard for things that match.",
  card: {
    emoji: "🔴", need: ["A coloured card or a coloured basket", "Somewhere to search"],
    steps: [
      "Show the colour card: \"Today we're looking for red!\"",
      "Walk around together and find red things.",
      "Put small ones in the basket, point to big ones.",
      "Count how many you found.",
      "Next time, children pick the colour.",
    ],
    say: ["\"Is this red? Yes!\"", "\"Is that red or blue?\"", "\"What else is red?\""],
    lookFor: ["Matching colours (naming comes later)", "Saying a colour word", "Pointing to share finds"],
    easier: "Match to the card without naming.",
    harder: "Find two colours and sort them into two baskets.",
  },
});
educatorCard({
  id: "twos-dance-freeze", title: "Dance and freeze", category: "songs-games", age: "2+", stages: TWO_TO_TWELVE,
  skills: ["self-regulation", "listening", "gross motor"], eylf: ["3.2", "3.1"],
  description: "Dance while the music plays, freeze when it stops — great for practising stopping and starting.",
  card: {
    emoji: "💃", need: ["Music you can stop and start", "Space to move"],
    steps: [
      "Play music and dance together.",
      "Stop the music and freeze like a statue.",
      "Start again with a different way to move: hop, sway, stomp, tiptoe.",
      "Give everyone a turn to choose the next move.",
      "End with a slow, calm song and a big stretch.",
    ],
    say: ["\"Dance, dance… FREEZE!\"", "\"Can you freeze like a koala in a tree?\"", "\"Now tiptoe very quietly.\""],
    lookFor: ["Stopping when the music stops", "Trying new ways to move", "Laughing together"],
    easier: "Twos: freeze by sitting down — easier than staying still standing.",
    harder: "School age: anyone who moves becomes a judge, not 'out'.",
  },
});
educatorCard({
  id: "twos-playdough-squish", title: "Squish, roll and cut playdough", category: "toddler-play", age: "2+", stages: TWO_TO_FIVE,
  skills: ["hand strength", "fine motor", "creativity"], eylf: ["3.2", "5.3"],
  description: "Simple playdough play to strengthen little hands: squash, poke, roll and cut.",
  card: {
    emoji: "🟣", need: ["Soft playdough", "Rolling pin, plastic knife, cookie cutters, gumnuts or sticks"],
    steps: [
      "Give each child a ball of playdough.",
      "Squash it flat with your hands. Poke holes with fingers.",
      "Roll a snake together.",
      "Cut the snake into pieces with a plastic knife.",
      "Press gumnuts, shells or sticks into it to make patterns.",
    ],
    say: ["\"Squash! It's flat!\"", "\"Roll, roll, roll — a long snake!\"", "\"How many pieces?\""],
    lookFor: ["Using both hands together", "Rolling back and forth", "Telling you what they made"],
    harder: "Use the playdough mats in this library (numbers and letters).",
    safety: "Check for allergies (wheat) and watch for children eating it.",
  },
});
educatorCard({
  id: "twos-feelings-mirror", title: "Feelings faces in the mirror", category: "toddler-play", age: "2+", stages: TWO_TO_FIVE,
  skills: ["emotional literacy", "self-awareness", "vocabulary"], eylf: ["3.1", "1.3"],
  description: "Make happy, sad, cross and surprised faces together in a mirror and name the feelings.",
  card: {
    emoji: "😮", need: ["A big mirror", "Feelings picture cards (see Inclusion & routines)"],
    steps: [
      "Sit together in front of the mirror.",
      "Make a happy face. Name it: \"I'm happy!\"",
      "Show a feelings card and both make that face.",
      "Talk about when we feel that way.",
      "Finish with a calm face and a big slow breath.",
    ],
    say: ["\"Show me a sad face… what makes you sad?\"", "\"Your eyebrows went up — surprised!\"", "\"How do you feel today?\""],
    lookFor: ["Copying faces", "Naming a feeling", "Linking a feeling to something that happened"],
  },
});
educatorCard({
  id: "twos-doll-bath", title: "Washing the babies", category: "toddler-play", age: "2+", stages: TWO_TO_FIVE,
  skills: ["care and empathy", "self-help skills", "vocabulary"], eylf: ["1.4", "3.2"],
  description: "Bath the dolls with sponges and towels — caring play that practises body words and routines.",
  card: {
    emoji: "🧽", need: ["Dolls with washable bodies (a range of skin tones)", "A tub of warm soapy water, sponges, towels", "Nappies or clothes to dress them"],
    steps: [
      "Set up the doll bath outside or on towels.",
      "Show gentle washing: \"Wash baby's arms.\"",
      "Let children wash, dry and dress the dolls.",
      "Name body parts as you go.",
      "Talk about how we look after babies at home.",
    ],
    say: ["\"Is the water too hot? Check with your hand.\"", "\"Wash baby's toes!\"", "\"Wrap baby up so she's warm.\""],
    lookFor: ["Gentle, caring actions", "Naming body parts", "Following a routine (wash, dry, dress)"],
    safety: "Supervise water play and empty the tub afterwards.",
  },
});
educatorCard({
  id: "twos-obstacle-course", title: "Over, under, through", category: "toddler-play", age: "2+", stages: ["toddlers", "twos", "preschool"],
  skills: ["gross motor", "position words", "confidence"], eylf: ["3.2", "4.2"],
  description: "A simple obstacle course that teaches position words: over, under, through, around.",
  card: {
    emoji: "🧗", need: ["Cushions, a tunnel or box, a low beam or plank, hoops, a table to crawl under"],
    steps: [
      "Set up 4–5 stations in a loop.",
      "Walk it first and say each word: over, under, through, around.",
      "Children follow you, then go on their own.",
      "Let children change the course.",
      "Count how many times round they go.",
    ],
    say: ["\"Climb OVER the cushion.\"", "\"Crawl UNDER the table.\"", "\"Jump IN the hoop!\""],
    lookFor: ["Climbing and balancing with confidence", "Understanding position words", "Waiting for the child in front"],
    easier: "Two or three stations only.",
    harder: "Preschool: draw a map of the course first, then build it.",
    safety: "Soft landings and enough space between stations.",
  },
});
educatorCard({
  id: "twos-puppet-talk", title: "Puppet chat", category: "toddler-play", age: "2+", stages: TWO_TO_FIVE,
  skills: ["oral language", "confidence", "social skills"], eylf: ["5.1", "1.3"],
  description: "A puppet (or a sock!) who is shy, silly or needs help — children love talking to it.",
  card: {
    emoji: "🧦", need: ["A hand puppet or a sock with eyes drawn on"],
    steps: [
      "Bring the puppet out slowly. It's a bit shy!",
      "The puppet asks children their names and favourite things.",
      "The puppet gets something wrong — children correct it.",
      "Let children have a turn with the puppet.",
      "Use the puppet at tricky times: pack-up, washing hands.",
    ],
    say: ["\"Koala's never seen a sandpit. Can you tell him about it?\"", "\"Oops, Koala put his shoe on his head!\"", "\"How do you think he feels?\""],
    lookFor: ["Quieter children talking to the puppet", "Longer sentences", "Showing care for the puppet"],
  },
});
sheet({
  id: "animal-action-cards", title: "Animal action cards", category: "songs-games", age: "1+", stages: ["toddlers", "twos", "preschool"], audience: "educator",
  skills: ["gross motor", "listening", "imagination"], eylf: ["3.2", "5.1"],
  description: "Cut-out cards: children pick one and everyone moves like the animal. Great for transitions and rainy days.",
  spec: {
    kind: "mini_cards",
    cards: [
      m("🦘", "Hop like a kangaroo", "Feet together, big hops.", "Little joey hops: tiny ones!"),
      m("🐨", "Climb like a koala", "Hug a pretend tree and climb up.", "Then fall asleep!"),
      m("🐍", "Slither like a snake", "Tummy on the floor.", "Hiss quietly as you go."),
      m("🦀", "Scuttle like a crab", "Hands and feet, tummy up.", "Go sideways!"),
      m("🐘", "Stomp like an elephant", "Big heavy steps.", "Swing your trunk."),
      m("🦩", "Balance like a flamingo", "Stand on one leg.", "Count to five, swap legs."),
    ],
  },
});
familyCard({
  id: "family-twos-shopping", title: "Talk at the shops", category: "family", age: "2+", stages: TWO_TO_FIVE,
  skills: ["vocabulary", "early maths", "everyday learning"], eylf: ["5.1", "4.2"],
  description: "Turn the weekly shop into a talking, counting and finding game.",
  card: {
    emoji: "🛒", need: ["Your shopping list", "Your shopping trolley or basket"],
    steps: [
      "Before you go, draw or tell your child 3 things to find.",
      "At the shop, let them spot each one.",
      "Count things into the bag: \"3 apples!\"",
      "Talk about colours, sizes and how things feel.",
      "At home, let them help unpack and sort.",
    ],
    say: ["\"Can you find the bananas?\"", "\"Which is bigger?\"", "\"Let's count — one, two, three.\""],
    lookFor: ["Remembering what to find", "Counting small groups", "New food words"],
  },
});

// ═══ SONGS, MOVEMENT & GROUP GAMES (staff card sets) ═════════════════════════
sheet({
  id: "transition-game-cards", title: "Transition and waiting game cards", category: "songs-games", age: "2+", stages: TWO_TO_TWELVE, audience: "educator",
  skills: ["self-regulation", "listening", "group time"], eylf: ["3.1", "5.1"],
  description: "Quick games for lining up, waiting for lunch or packing away — keep them on a ring in your pocket.",
  spec: {
    kind: "mini_cards",
    cards: [
      m("👀", "I spy", "\"I spy something that is… blue.\"", "Younger: \"I spy a… cup!\""),
      m("👏", "Copy my clap", "Clap a short rhythm.", "Everyone copies. Children lead next."),
      m("🔊", "Guess the sound", "Eyes closed. Make a sound (keys, paper, a cup).", "Who can guess?"),
      m("🐾", "Move like…", "\"Walk to the door like a… penguin!\"", "Children pick the next animal."),
      m("🤫", "Whisper pass", "Whisper a word around the circle.", "Did it change?"),
      m("🧹", "Tidy-up countdown", "\"Can we tidy before I count to 30?\"", "Count slowly, cheer the team."),
    ],
  },
});
sheet({
  id: "group-game-cards-preschool", title: "Group game cards (2–5 years)", category: "songs-games", age: "3+", stages: TWO_TO_FIVE, audience: "educator",
  skills: ["turn-taking", "gross motor", "social skills"], eylf: ["1.4", "3.2"],
  description: "Traditional circle and chasing games with simple rules, written for young children.",
  spec: {
    kind: "mini_cards",
    cards: [
      m("🗿", "Musical statues", "Dance to the music, freeze when it stops.", "No one is 'out' — wobblers do a silly dance."),
      m("🐺", "What's the time, Mr Wolf?", "Children ask, the wolf says \"3 o'clock!\" — take 3 steps.", "\"Dinner time!\" — run back home."),
      m("🦴", "Doggy, doggy, where's your bone?", "The 'dog' sits facing away. Someone takes the bone.", "The dog has 3 guesses who has it."),
      m("🥔", "Hot potato", "Pass a beanbag round the circle while the music plays.", "Whoever holds it when it stops chooses the next song."),
      m("🚂", "Follow the leader", "The leader moves (hop, march, wave).", "Everyone copies. Swap leaders."),
      m("🪞", "Mirror me", "Face a partner. One moves slowly, the other copies.", "Swap after a minute."),
    ],
  },
});
sheet({
  id: "parachute-game-cards", title: "Parachute game cards", category: "songs-games", age: "2+", stages: TWO_TO_TWELVE, audience: "educator",
  skills: ["cooperation", "gross motor", "listening"], eylf: ["1.4", "3.2"],
  description: "Six parachute games from gentle to wild. Everyone holds the edge and works together.",
  spec: {
    kind: "mini_cards",
    note: "No parachute? A big old sheet or tablecloth works too.",
    cards: [
      m("🌊", "Waves", "Make little ripples, then big waves.", "Storm! Calm sea!"),
      m("🍿", "Popcorn", "Put soft balls on top and shake.", "Can we keep them on? Can we bounce them off?"),
      m("🍄", "Mushroom", "Lift the parachute high on \"3!\"", "Everyone steps in and sits inside."),
      m("🔄", "Swap places", "Lift high, call \"Everyone with a sister!\"", "They run under to a new spot."),
      m("🐊", "Crocodile", "Sit with legs under. One 'croc' crawls underneath.", "Croc gently tugs a foot — that person is the next croc."),
      m("🫧", "Calm down", "Float the parachute down slowly over everyone.", "Lie under it and breathe slowly."),
    ],
  },
});
sheet({
  id: "calm-body-cards", title: "Calm body breathing and stretch cards", category: "songs-games", age: "2+", stages: TWO_TO_TWELVE, audience: "educator",
  skills: ["self-regulation", "wellbeing", "body awareness"], eylf: ["3.1", "3.3"],
  description: "Breathing and stretching cards for rest time, after outdoor play or when a child (or adult!) needs a calm moment.",
  spec: {
    kind: "mini_cards",
    cards: [
      m("🌸", "Smell the flower, blow the candle", "Breathe in through your nose like smelling a flower.", "Blow out slowly like a birthday candle."),
      m("⭐", "Starfish hand", "Spread one hand like a star.", "Trace up each finger (breathe in) and down (breathe out)."),
      m("🎈", "Balloon breath", "Hands on your tummy. Breathe in to blow up the balloon.", "Breathe out slowly to let it down."),
      m("🐢", "Turtle shell", "Curl up small like a turtle in its shell.", "Count to 5, then slowly peek out."),
      m("🌳", "Tall tree", "Stand tall, arms up like branches.", "Sway gently in the breeze."),
      m("🐱", "Cat stretch", "Hands and knees. Round your back like a cat.", "Then let your tummy drop and look up."),
    ],
  },
});

// ═══ OUTDOORS & NATURE ═══════════════════════════════════════════════════════
sheet({
  id: "nature-bingo", title: "Nature bingo", category: "outdoors", age: "2+", stages: TWO_TO_FIVE,
  skills: ["observation", "exploring nature", "vocabulary"], eylf: ["2.4", "4.1"],
  description: "Find each thing in the yard or park and colour or tick its square. Three in a row — bingo!",
  spec: { kind: "hunt", mode: "bingo", items: [h("🍃", "leaf"), h("🪵", "stick"), h("🪨", "rock"), h("🌼", "flower"), h("🐜", "ant"), h("☁️", "cloud"), h("🐦", "bird"), h("🪶", "feather"), h("🌰", "gumnut")] },
});
sheet({
  id: "colour-hunt-outdoors", title: "Colour hunt outside", category: "outdoors", age: "2+", stages: TWO_TO_FIVE,
  skills: ["colour names", "observation"], eylf: ["5.4", "2.4"],
  description: "Find something in nature for each colour. Tick it, or tape a tiny piece on the square.",
  spec: { kind: "hunt", mode: "bingo", items: [h("🔴", "red"), h("🟠", "orange"), h("🟡", "yellow"), h("🟢", "green"), h("🔵", "blue"), h("🟣", "purple"), h("🟤", "brown"), h("⚪", "white"), h("⚫", "black")] },
});
sheet({
  id: "sensory-hunt", title: "Sensory nature hunt", category: "outdoors", age: "3+", stages: THREE_TO_TWELVE,
  skills: ["senses", "describing words", "observation"], eylf: ["4.1", "5.1"],
  description: "Use all your senses outside: find something for each and tick it off.",
  spec: {
    kind: "hunt", mode: "checklist",
    items: [h("🪶", "Something soft"), h("🪨", "Something rough"), h("🐚", "Something smooth"), h("🌿", "Something that smells nice"), h("🔊", "Something that makes a sound"), h("💧", "Something wet"), h("🔆", "Something warm from the sun"), h("🍂", "Something crunchy"), h("🌈", "Something colourful"), h("🔍", "Something tiny")],
    note: "Look, touch gently, smell and listen. Never taste plants or berries you find.",
  },
});
sheet({
  id: "minibeast-hunt", title: "Minibeast hunt", category: "outdoors", age: "3+", stages: THREE_TO_TWELVE,
  skills: ["science", "counting", "caring for living things"], eylf: ["2.4", "4.2"],
  description: "Look under leaves, logs and rocks. Tick each minibeast and tally how many you see.",
  spec: {
    kind: "hunt", mode: "checklist",
    items: [h("🐜", "Ant"), h("🐞", "Ladybird"), h("🪱", "Worm"), h("🐌", "Snail"), h("🕷️", "Spider (look, don't touch)"), h("🦋", "Butterfly"), h("🐝", "Bee (look, don't touch)"), h("🪲", "Beetle"), h("🦗", "Grasshopper"), h("🐛", "Caterpillar")],
    note: "Put logs and rocks back gently — they are someone's home. Wash hands after.",
  },
});
sheet({
  id: "beach-bingo", title: "Beach bingo", category: "outdoors", age: "3+", stages: TWO_TO_TWELVE,
  skills: ["observation", "exploring nature"], eylf: ["2.4", "4.1"],
  description: "For a beach excursion or a family beach day. Slip, slop, slap first!",
  spec: { kind: "hunt", mode: "bingo", items: [h("🐚", "shell"), h("🦀", "crab"), h("🌊", "wave"), h("🪸", "seaweed"), h("🏄", "surfer"), h("🐦", "seagull"), h("⛵", "boat"), h("🏰", "sandcastle"), h("🧴", "sunscreen on!")] },
});
sheet({
  id: "weather-watch", title: "Weather watch for the week", category: "outdoors", age: "3+", stages: THREE_TO_TWELVE,
  skills: ["observation", "science", "recording data"], eylf: ["4.2", "5.4"],
  description: "Look outside each day and tick the weather. At the end of the week, which weather did we have most?",
  spec: {
    kind: "tracker", columns: ["Mon", "Tue", "Wed", "Thu", "Fri"],
    rows: [h("☀️", "Sunny"), h("⛅", "Some clouds"), h("☁️", "Cloudy"), h("🌧️", "Rainy"), h("💨", "Windy"), h("⛈️", "Stormy"), h("🥵", "Hot"), h("🥶", "Cold")],
    note: "Which weather did we have most? What did we wear? Did we need our hats and sunscreen?",
  },
});
sheet({
  id: "nature-photo-bingo", title: "Nature challenge bingo (school age)", category: "outdoors", age: "6+", stages: OSHC,
  skills: ["observation", "teamwork", "exploring nature"], eylf: ["2.4", "4.1"],
  description: "Tricky nature finds for 5–12 year olds — find, sketch or photograph each one with your team.",
  spec: {
    kind: "hunt", mode: "bingo",
    items: [
      h("🍃", "Leaf bigger than your hand"), h("🌀", "Something spiral"), h("🐾", "Animal tracks or signs"), h("🌸", "Three different flowers"),
      h("🕸️", "A spider web"), h("🪨", "A rock with stripes"), h("🌳", "The oldest tree you can find"), h("🐦", "A bird you can name"),
      h("🔺", "Something triangle-shaped"), h("🍂", "Five colours of leaves"), h("🐜", "An ant trail"), h("☁️", "A cloud shape"),
      h("🌱", "A seedling"), h("🧭", "Which way is north?"), h("🗑️", "Rubbish to pick up"), h("🎧", "Sit still: hear 3 sounds"),
    ],
  },
});
educatorCard({
  id: "acknowledgement-with-children", title: "Acknowledgement of Country with children", category: "outdoors", age: "2+", stages: TWO_TO_TWELVE,
  skills: ["First Nations perspectives", "belonging", "respect"], eylf: ["2.2", "2.1"],
  description: "How to build an Acknowledgement of Country with the children, in their own words, connected to your local place.",
  card: {
    emoji: "🌏", need: ["The name of the Traditional Owners of the land your service is on (ask your local Aboriginal Land Council or community)", "Time outside together"],
    steps: [
      "Find out whose Country your service is on. Use the name local people use.",
      "Go outside. Ask children what they love about this place: the trees, birds, sky, water.",
      "Write their words down. Shape them into a short Acknowledgement together.",
      "Say it at the start of group times. Children can add actions.",
      "Invite local Elders or families to share, if and how they choose.",
    ],
    say: ["\"We are on … Country. Thank you for the land, the trees and the sky.\"", "\"How can we look after this place?\"", "Children's own words matter most."],
    lookFor: ["Children noticing and caring for the land", "Saying the Acknowledgement in their own words", "Respect for Aboriginal and Torres Strait Islander peoples"],
    harder: "School age: research the local area's history and create the Acknowledgement as a group project.",
    safety: "Never make up language words or stories. Learn them from local community, with permission.",
  },
});
sheet({
  id: "caring-for-country-challenge", title: "Caring for Country challenge", category: "outdoors", age: "3+", stages: THREE_TO_TWELVE,
  skills: ["sustainability", "First Nations perspectives", "responsibility"], eylf: ["2.4", "2.2"],
  description: "Ways we can look after the land, water and animals. Tick each one as your group does it.",
  spec: {
    kind: "hunt", mode: "checklist",
    items: [h("🗑️", "Pick up rubbish in our yard"), h("💧", "Water our plants"), h("🌱", "Plant a native plant"), h("🐦", "Put out a bird bath"), h("♻️", "Sort our recycling"), h("🍌", "Feed food scraps to the worm farm or compost"), h("🪵", "Leave logs and leaves as homes for minibeasts"), h("🚿", "Turn off taps tightly"), h("🗣️", "Learn the name of the Traditional Owners of our land"), h("🙏", "Say our Acknowledgement of Country")],
  },
});
classic({
  id: "draw-what-i-love-about-this-place", title: "Draw: what I love about this place", category: "outdoors", age: "3+", stages: THREE_TO_TWELVE,
  skills: ["belonging", "drawing", "connection to place"], eylf: ["2.4", "5.3"],
  description: "A drawing frame: children draw their favourite part of the land around them. Use it to build your Acknowledgement.",
  template: "drawing_frame", params: { title: "What I love about this place" },
});

// ═══ FAMILY & HOME PLAY ══════════════════════════════════════════════════════
familyCard({
  id: "family-kitchen-maths", title: "Kitchen maths", category: "family", age: "3+", stages: THREE_TO_TWELVE,
  skills: ["counting", "measuring", "sorting"], eylf: ["5.4", "4.2"],
  description: "Count, sort and measure with everyday kitchen things.",
  card: {
    emoji: "🥄", need: ["Cutlery, cups and spoons", "Ingredients for something simple (pikelets, fruit salad)"],
    steps: [
      "Sort the clean cutlery: knives, forks, spoons.",
      "Set the table: one plate for each person. Do we have enough?",
      "Cook together: measure cups and spoons of each ingredient.",
      "Cut fruit into halves and quarters.",
      "Share it out fairly — does everyone have the same?",
    ],
    say: ["\"How many forks do we need?\"", "\"Is this cup full, half full or empty?\"", "\"Who has more?\""],
    lookFor: ["Counting with one number for each thing", "Words like more, less, half, full", "Sharing fairly"],
    harder: "School age: double the recipe, or work out the cost.",
    safety: "An adult handles knives and the stove.",
  },
});
familyCard({
  id: "family-car-games", title: "Games on the go", category: "family", age: "2+", stages: TWO_TO_TWELVE,
  skills: ["talking and listening", "counting", "observation"], eylf: ["5.1", "4.1"],
  description: "Screen-free games for the car, bus, train or waiting room.",
  card: {
    emoji: "🚗", need: ["Nothing! Just eyes, ears and voices"],
    steps: [
      "I spy: \"I spy something… red!\" (or a sound: \"…starting with b\").",
      "Count the trucks, dogs or yellow cars you see.",
      "Sing a song and leave out the last word for your child to fill in.",
      "Tell a story one sentence each.",
      "Spot signs and letters: \"Can you see an S?\"",
    ],
    say: ["\"What else do you see?\"", "\"What do you think will happen next?\"", "\"Your turn!\""],
    lookFor: ["Taking turns", "New words and longer sentences", "Noticing letters and numbers in the world"],
  },
});
familyCard({
  id: "family-cubby", title: "Build a cubby", category: "family", age: "2+", stages: TWO_TO_TWELVE,
  skills: ["problem solving", "imagination", "teamwork"], eylf: ["4.2", "1.4"],
  description: "Sheets, chairs and cushions become a cubby, a cave, a spaceship…",
  card: {
    emoji: "⛺", need: ["Sheets or blankets", "Chairs, a table, cushions", "Pegs or bulldog clips", "A torch and some books"],
    steps: [
      "Let your child plan: what will the cubby be?",
      "Build it together. Let them solve problems (it keeps falling down!).",
      "Move in! Bring books, teddies and a torch.",
      "Play a pretend game inside.",
      "Pack up together, or leave it up for another day.",
    ],
    say: ["\"How can we stop the sheet sliding off?\"", "\"Who lives in your cubby?\"", "\"Tell me about your spaceship.\""],
    lookFor: ["Trying ideas and changing them", "Working together", "Pretend stories"],
  },
});
sheet({
  id: "family-weekend-challenge", title: "Family fun challenge", category: "family", age: "2+", stages: TWO_TO_TWELVE, audience: "family",
  skills: ["family partnership", "play", "wellbeing"], eylf: ["1.1", "3.2"],
  description: "Ten free things to do together. Tick them off over the holidays and bring the sheet back to share.",
  spec: {
    kind: "hunt", mode: "checklist",
    items: [h("🧺", "Have a picnic"), h("📚", "Visit the library"), h("💃", "Have a kitchen dance party"), h("⛺", "Build a cubby"), h("🍪", "Cook something together"), h("🌳", "Play at a new park"), h("🎲", "Play a board game or cards"), h("👵", "Call or visit a grandparent or friend"), h("🌙", "Look at the stars or moon"), h("🎨", "Make something from recycling")],
    note: "Bring this back to the centre — your child can tell their friends about it. Photos welcome too!",
  },
});
sheet({
  id: "family-move-together", title: "Move together every day", category: "family", age: "1+", stages: ["toddlers", "twos", "preschool"], audience: "family",
  skills: ["physical activity", "health", "family partnership"], eylf: ["3.2", "3.3"],
  description: "A week chart for active family play. Young children need lots of active play every day.",
  spec: {
    kind: "tracker", columns: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    rows: [h("🚶", "Walk or scoot"), h("⚽", "Ball games"), h("💃", "Dance"), h("🧗", "Climb at the park"), h("🤸", "Jump, hop or roll"), h("📵", "Screen-free play time")],
    note: "Australian guidelines: toddlers and preschoolers need about 3 hours of moving and playing each day, spread through the day, and no screens before age 2.",
  },
});
classic({
  id: "family-our-weekend", title: "Our weekend (draw it together)", category: "family", age: "2+", stages: TWO_TO_TWELVE, audience: "family",
  skills: ["oral language", "family partnership", "drawing"], eylf: ["1.1", "5.1"],
  description: "A take-home drawing frame: draw something from the weekend together and send it back for news time.",
  template: "drawing_frame", params: { title: "Our weekend — bring me back for news time!" },
});
sheet({
  id: "family-all-about-me", title: "All about me (for families)", category: "family", age: "0+", stages: BIRTH_TO_FIVE, audience: "family",
  skills: ["belonging", "family partnership", "transition"], eylf: ["1.1", "1.3"],
  description: "For starting care or a new room: families share what helps their child feel safe and happy.",
  spec: {
    kind: "word_table", columns: ["About me", "Families, please write here"],
    rows: [["My name, and what my family calls me"], ["Languages we speak at home"], ["People in my family (and pets!)"], ["Things I love to do"], ["Foods I like, and foods I don't eat"], ["What helps me settle or calm down"], ["How I show I'm tired, hungry or upset"], ["Celebrations and culture that matter to our family"], ["Anything else you'd like us to know"]],
    note: "Thank you! This helps educators get to know your child and build a strong relationship from day one.",
  },
});
sheet({
  id: "family-baby-routine", title: "My day at home (babies and toddlers)", category: "family", age: "0+", stages: ["babies", "toddlers"], audience: "family",
  skills: ["routines", "family partnership", "belonging"], eylf: ["1.1", "3.2"],
  description: "Families share baby's sleep, feeding and comfort routines so care feels the same at home and at the centre.",
  spec: {
    kind: "word_table", columns: ["My routine", "At home I…"],
    rows: [["Sleep: when, how long, how I fall asleep"], ["Comforters: dummy, toy, blanket, song"], ["Bottle / breastfeeding / solids"], ["Foods I'm trying now"], ["Nappy, toilet or skin care"], ["Words or signs I use"], ["Songs or rhymes I know"], ["My favourite toys and games"]],
    note: "Routines change fast in the first years. Please tell us when something changes!",
  },
});

// ═══ INCLUSION & ROUTINES ════════════════════════════════════════════════════
sheet({
  id: "visual-routine-cards", title: "Visual routine cards: our day", category: "inclusion", age: "1+", stages: ONE_TO_FIVE, audience: "educator",
  skills: ["routines", "communication", "inclusion"], eylf: ["1.1", "5.1"],
  description: "Picture cards for a visual timetable. Cut out, laminate and add velcro — helps every child know what's next.",
  spec: {
    kind: "mini_cards",
    cards: [m("👋", "Arrive"), m("🧼", "Wash hands"), m("🧸", "Play inside"), m("🍎", "Morning tea"), m("🌳", "Play outside"), m("🚽", "Toilet"), m("🍽️", "Lunch"), m("😴", "Rest"), m("📖", "Story"), m("🎵", "Music"), m("🧹", "Pack away"), m("🏠", "Home time")],
  },
});
sheet({
  id: "feelings-cards", title: "Feelings picture cards", category: "inclusion", age: "2+", stages: TWO_TO_TWELVE, audience: "educator",
  skills: ["emotional literacy", "communication", "inclusion"], eylf: ["3.1", "5.1"],
  description: "Twelve feelings to name, point to or match. Use with the feelings mirror card or a check-in board.",
  spec: {
    kind: "mini_cards",
    cards: [m("😀", "Happy"), m("😢", "Sad"), m("😠", "Angry"), m("😨", "Scared"), m("😴", "Tired"), m("🤩", "Excited"), m("😟", "Worried"), m("😌", "Calm"), m("🤕", "Hurt"), m("🤪", "Silly"), m("😊", "Proud"), m("🥺", "Lonely")],
  },
});
sheet({
  id: "i-need-cards", title: "\"I need\" communication cards", category: "inclusion", age: "1+", stages: ONE_TO_FIVE, audience: "educator",
  skills: ["communication", "self-advocacy", "inclusion"], eylf: ["5.1", "1.2"],
  description: "Cards a child can point to or hand over when words are hard: drink, help, break, toilet and more.",
  spec: {
    kind: "mini_cards",
    note: "Say the word as the child points. Many families also use Key Word Sign — ask them what they use at home.",
    cards: [m("💧", "Drink"), m("🍞", "Food"), m("🚽", "Toilet"), m("🙋", "Help"), m("⏸️", "Break"), m("🤗", "Hug"), m("🤫", "Quiet"), m("😴", "Sleep"), m("🤕", "Hurt"), m("✅", "Finished"), m("➕", "More"), m("✋", "Stop")],
  },
});
sheet({
  id: "play-choice-cards", title: "Play choice board cards", category: "inclusion", age: "1+", stages: ONE_TO_FIVE, audience: "educator",
  skills: ["choice making", "agency", "communication"], eylf: ["1.2", "5.1"],
  description: "Picture cards for a choice board, so every child can choose where to play — with or without words.",
  spec: {
    kind: "mini_cards",
    cards: [m("🧱", "Blocks"), m("🎨", "Painting"), m("🏖️", "Sandpit"), m("📚", "Books"), m("🟣", "Playdough"), m("👗", "Dress-ups"), m("🚲", "Bikes"), m("🧩", "Puzzles"), m("🥁", "Music"), m("🖍️", "Drawing"), m("💦", "Water play"), m("🏠", "Home corner")],
  },
});
sheet({
  id: "first-then-board", title: "First–then board", category: "inclusion", age: "1+", stages: ONE_TO_FIVE, audience: "educator",
  skills: ["routines", "transitions", "inclusion"], eylf: ["1.1", "3.1"],
  description: "Show what happens first and what comes next. Cut out the pictures or use any routine card.",
  spec: { kind: "first_then" },
});
sheet({
  id: "home-language-words", title: "Words in our home language", category: "inclusion", age: "0+", stages: ALL, audience: "family",
  skills: ["home languages", "belonging", "family partnership"], eylf: ["1.3", "2.2"],
  description: "Families write everyday words in their home language so educators can use them too.",
  spec: {
    kind: "word_table", columns: ["English", "In our language", "How to say it"],
    rows: [["Hello"], ["Goodbye"], ["Mum / Dad"], ["Grandma / Grandpa"], ["Eat"], ["Drink / water"], ["Sleep"], ["Toilet"], ["Are you hurt?"], ["Well done!"], ["I love you"], ["My comfort word or song"]],
    note: "Language: ____________________   Thank you for sharing your language with us. Children feel they belong when they hear it.",
  },
});

// ═══ SCHOOL AGE / OSHC (5–12, My Time, Our Place) ════════════════════════════
const PROJECTS: { id: string; title: string; age: AgeBand; brief: ProjectBrief; skills: string[] }[] = [
  {
    id: "paper-bridge", title: "STEM challenge: paper bridge", age: "6+", skills: ["engineering", "testing", "teamwork"],
    brief: { emoji: "🌉", challenge: "Build a bridge from paper that crosses a 20 cm gap between two books. How many coins can it hold?", materials: ["5 sheets of paper", "30 cm of tape", "Scissors", "Coins for testing"], rules: ["The bridge can't touch the table in the gap", "Only use the materials listed", "Test it three times"], record: ["What we changed", "Coins held"] },
  },
  {
    id: "tallest-tower", title: "STEM challenge: tallest tower", age: "6+", skills: ["engineering", "measuring", "teamwork"],
    brief: { emoji: "🗼", challenge: "Build the tallest tower that can stand on its own for 10 seconds.", materials: ["20 straws", "1 metre of tape", "10 paper clips", "A ruler or tape measure"], rules: ["It must stand without anyone holding it", "Not taped to the table", "15 minutes to build"], record: ["What we changed", "Height (cm)"] },
  },
  {
    id: "egg-drop", title: "STEM challenge: egg drop", age: "8+", skills: ["engineering", "forces", "problem solving"],
    brief: { emoji: "🥚", challenge: "Design something that protects an egg when it's dropped from head height.", materials: ["Paper, straws, cotton balls, a plastic bag, string, tape", "1 egg (or a water balloon)"], rules: ["The egg must be easy to take out to check", "Drop it from the same height each time", "Clean up any mess!"], record: ["What we built", "Did the egg survive?"] },
  },
  {
    id: "paper-planes", title: "STEM challenge: paper plane test flight", age: "6+", skills: ["forces", "measuring", "fair testing"],
    brief: { emoji: "✈️", challenge: "Make a paper plane that flies the furthest. Change one thing at a time to make it better.", materials: ["A4 paper", "Paper clips", "Tape measure", "Masking tape for a start line"], rules: ["Throw from the start line", "Measure from the line to where it lands", "Change only one thing each test"], record: ["What we changed", "Distance (m)"] },
  },
  {
    id: "foil-boats", title: "STEM challenge: foil boats", age: "6+", skills: ["floating and sinking", "design", "counting"],
    brief: { emoji: "⛵", challenge: "Make a boat from one piece of foil. How many marbles or coins can it carry before it sinks?", materials: ["A 20 cm square of foil", "A tub of water", "Marbles or coins"], rules: ["One piece of foil only", "Add cargo one at a time", "Count carefully!"], record: ["Our boat shape", "Cargo before sinking"] },
  },
  {
    id: "marble-run", title: "STEM challenge: marble run", age: "8+", skills: ["engineering", "gravity", "teamwork"],
    brief: { emoji: "🔮", challenge: "Build a marble run on a wall or box that takes as long as possible to reach the bottom.", materials: ["Toilet rolls, paper towel tubes, cardboard", "Masking tape", "A marble", "A timer"], rules: ["The marble must keep moving", "No pushing it!", "Time three runs"], record: ["What we changed", "Time (seconds)"] },
  },
  {
    id: "new-playground-game", title: "Design challenge: invent a playground game", age: "6+", skills: ["creativity", "fairness", "leadership"],
    brief: { emoji: "🎯", challenge: "Invent a brand-new game for our playground that everyone can join in, then teach it to the group.", materials: ["Anything from the sports shed", "Chalk", "Cones"], rules: ["Everyone can play, whatever their ability", "Explain the rules in 1 minute", "Play it, then make it better"], record: ["What happened", "Votes / thumbs up"] },
  },
  {
    id: "recycled-creature", title: "Design challenge: recycled creature", age: "6+", skills: ["creativity", "sustainability", "planning"],
    brief: { emoji: "🦖", challenge: "Create a creature or robot from clean recycling. Give it a name and a special power.", materials: ["Clean boxes, bottles, lids, tubes", "Tape, glue, string", "Paint or markers"], rules: ["Only use recycling and things from the craft trolley", "It must stand up by itself", "Tell the group its story"], record: ["Part we added", "How it worked"] },
  },
];
PROJECTS.forEach((p) => {
  sheet({
    id: `oshc-${p.id}`, title: p.title, category: "oshc", age: p.age, stages: OSHC,
    skills: p.skills, eylf: ["4.2", "4.1"],
    description: "A design brief with a plan box and a test-it table: plan, build, test, improve.",
    spec: { kind: "project", brief: p.brief },
  });
});
const WORD_SEARCHES: { id: string; title: string; age: AgeBand; size: number; words: string[] }[] = [
  { id: "aussie-animals", title: "Word search: Aussie animals", age: "6+", size: 9, words: ["KOALA", "WOMBAT", "EMU", "DINGO", "POSSUM", "ECHIDNA", "QUOLL", "GALAH"] },
  { id: "beach", title: "Word search: at the beach", age: "6+", size: 9, words: ["SAND", "WAVE", "SHELL", "CRAB", "SURF", "TOWEL", "HAT", "FLAGS"] },
  { id: "feelings", title: "Word search: feelings", age: "6+", size: 9, words: ["HAPPY", "PROUD", "CALM", "BRAVE", "SAD", "ANGRY", "WORRIED", "EXCITED"] },
  { id: "sport", title: "Word search: sport", age: "8+", size: 12, words: ["CRICKET", "NETBALL", "SOCCER", "SWIMMING", "TENNIS", "FOOTY", "HOCKEY", "RUGBY", "BASKETBALL", "SURFING"] },
  { id: "space", title: "Word search: space", age: "8+", size: 12, words: ["PLANET", "ROCKET", "COMET", "ORBIT", "GALAXY", "ASTRONAUT", "MOON", "SATURN", "TELESCOPE", "STARS"] },
  { id: "nature", title: "Word search: in the bush", age: "8+", size: 12, words: ["GUMTREE", "WATTLE", "KOOKABURRA", "BILLABONG", "LIZARD", "GUMNUT", "BANKSIA", "WALLABY", "CREEK", "LYREBIRD"] },
];
WORD_SEARCHES.forEach((w) => {
  sheet({
    id: `oshc-word-search-${w.id}`, title: w.title, category: "oshc", age: w.age, stages: OSHC,
    skills: ["spelling", "visual scanning", "vocabulary"], eylf: ["5.4", "4.2"],
    description: w.size > 10 ? "Words hide across, down and diagonally." : "Words hide across and down.",
    spec: { kind: "word_search", words: w.words, size: w.size },
  });
});
[12, 14].forEach((size, i) => {
  sheet({
    id: `oshc-maze-${i + 1}`, title: `Mega maze ${i + 1}`, category: "oshc", age: i === 0 ? "6+" : "8+", stages: OSHC,
    skills: ["problem solving", "planning", "persistence"], eylf: ["4.1", "4.2"],
    description: "A big maze for school-age children. Race a friend — or time yourself.",
    spec: { kind: "grid_maze", size, seed: 331 + i * 29 }, theme: ["space", "dinosaurs"][i],
  });
});
sheet({
  id: "oshc-get-to-know-you-bingo", title: "Get-to-know-you bingo", category: "oshc", age: "6+", stages: OSHC,
  skills: ["social skills", "belonging", "conversation"], eylf: ["1.4", "2.1"],
  description: "Find someone who… Ask around the room and write their name in the square. Great for the first week of term — staff can play too!",
  spec: {
    kind: "hunt", mode: "bingo",
    items: [
      h("🐶", "Has a pet"), h("🗣️", "Speaks two languages"), h("✈️", "Was born in another country"), h("🍫", "Hates chocolate"),
      h("🏊", "Can swim 50 metres"), h("🎂", "Has a birthday this month"), h("🎸", "Plays an instrument"), h("👟", "Is wearing white socks"),
      h("🦷", "Lost a tooth this year"), h("🏉", "Plays a team sport"), h("📚", "Has read a book this week"), h("👫", "Has a twin or a cousin here"),
      h("🥪", "Likes Vegemite"), h("🌏", "Has been to another state"), h("🎨", "Loves drawing"), h("😂", "Can tell a joke"),
    ],
    note: "Write the person's name in the square. You can only use each name once!",
  },
});
sheet({
  id: "oshc-team-game-cards", title: "Team game cards (school age)", category: "songs-games", age: "6+", stages: OSHC, audience: "educator",
  skills: ["teamwork", "fair play", "physical activity"], eylf: ["3.2", "1.4"],
  description: "Traditional playground games with quick rules for OSHC — let children choose and run them.",
  spec: {
    kind: "mini_cards",
    cards: [
      m("🚩", "Capture the flag", "Two teams, two flags. Grab theirs and get it home.", "Tagged? Go to 'jail' until a teammate frees you."),
      m("🟦", "Four square", "Bounce the ball into another square.", "Miss it, move to square 1. Aim for king square!"),
      m("🔗", "Chain tag", "When you're tagged, hold hands with the tagger.", "The chain grows until everyone's caught."),
      m("🪺", "Rob the nest", "Balls in the middle, four team 'nests' in the corners.", "Steal one ball at a time. Most in your nest wins."),
      m("🦈", "Sharks and minnows", "Minnows run across. Sharks tag them.", "Tagged minnows become sharks."),
      m("🤐", "Silent ball", "Throw the ball around the circle without a sound.", "Talk, drop it or bad throw: sit down for a round."),
    ],
  },
});
sheet({
  id: "oshc-rainy-day-cards", title: "Rainy day indoor game cards", category: "songs-games", age: "5+", stages: THREE_TO_TWELVE, audience: "educator",
  skills: ["group games", "thinking", "fun"], eylf: ["1.4", "4.1"],
  description: "Indoor games for wet days when everyone's restless.",
  spec: {
    kind: "mini_cards",
    cards: [
      m("🕵️", "Who's the leader?", "One child leaves the room. Someone leads a moving action, all copy.", "The detective guesses who's leading."),
      m("🎭", "Charades", "Act out an animal, a job or a sport.", "No talking! Team guesses."),
      m("🧠", "Memory tray", "Show 10 objects. Cover, take one away.", "What's missing?"),
      m("📝", "Pictionary", "Draw on the whiteboard, team guesses.", "Younger kids: draw an animal."),
      m("🪑", "Fruit salad", "Everyone is apple, banana or orange.", "Call a fruit — those children swap seats."),
      m("🗿", "Sleeping lions", "Everyone lies still. Spotters try to make lions laugh (no touching).", "Moved? Become a spotter."),
    ],
  },
});
sheet({
  id: "oshc-table-talk-cards", title: "Table talk question cards", category: "songs-games", age: "3+", stages: THREE_TO_TWELVE, audience: "educator",
  skills: ["conversation", "belonging", "listening"], eylf: ["5.1", "1.4"],
  description: "Conversation starters for meal times, group time or the walk to school. Kids, staff and families all answer!",
  spec: {
    kind: "mini_cards",
    cards: [
      m("🦸", "Superpower", "If you had a superpower, what would it be?", "What would you do first?"),
      m("🏝️", "Island", "You're on an island. What 3 things do you bring?"),
      m("🍕", "Food", "Would you rather eat only pizza or only ice-cream for a week?"),
      m("🐾", "Animal", "Which animal would you like to be for a day? Why?"),
      m("🌟", "Proud", "Tell us something you're proud of.", "Something you learned this week?"),
      m("🎁", "Kindness", "What's something kind someone did for you?", "What could you do for someone?"),
    ],
  },
});
sheet({
  id: "oshc-plan-next-week", title: "Have your say: plan next week", category: "oshc", age: "5+", stages: OSHC,
  skills: ["children's voice", "planning", "decision making"], eylf: ["1.2", "2.1"],
  description: "Children suggest and vote on next week's activities — real input into the program (MTOP: agency and children's voice).",
  spec: {
    kind: "word_table", columns: ["Day", "Activity idea", "Who suggested it", "Votes"],
    rows: [["Monday"], ["Tuesday"], ["Wednesday"], ["Thursday"], ["Friday"], ["Holiday idea"], ["Excursion idea"], ["Food we'd like to cook"]],
    note: "Educators: pin this up for a week, then build the most popular ideas into the program. Tell the children which ideas you used!",
  },
});
sheet({
  id: "oshc-club-agreement", title: "Our club agreement", category: "oshc", age: "5+", stages: THREE_TO_TWELVE,
  skills: ["fairness", "belonging", "rights and responsibilities"], eylf: ["2.1", "2.3"],
  description: "Children write the agreement together: how we treat each other and our space. Everyone signs it.",
  spec: {
    kind: "word_table", columns: ["At our club we agree to…", "Why it matters"],
    rows: [["Be kind to each other"], ["Include everyone in games"], ["Look after our things"], [""], [""], [""], ["Signed by all of us:"]],
  },
});
sheet({
  id: "oshc-reflection", title: "My week at OSHC", category: "oshc", age: "6+", stages: OSHC,
  skills: ["reflection", "self-expression", "wellbeing"], eylf: ["1.3", "3.1"],
  description: "A short reflection sheet children fill in at the end of the week — great for program evaluation too.",
  spec: {
    kind: "word_table", columns: ["Think about…", "My answer"],
    rows: [["The best thing this week was…"], ["Something new I tried…"], ["Someone I played with…"], ["I helped someone by…"], ["Something I'd change…"], ["Next week I'd like to…"], ["This week I felt… (circle) 😀 😐 😢 😠 😴"]],
  },
});
sheet({
  id: "oshc-active-tracker", title: "60 minutes of active play: weekly tracker", category: "oshc", age: "6+", stages: OSHC,
  skills: ["physical activity", "health", "goal setting"], eylf: ["3.2", "3.3"],
  description: "School-age children need at least 60 minutes of active play every day. Tick what you did.",
  spec: {
    kind: "tracker", columns: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    rows: [h("🏃", "Running games"), h("⚽", "Sport or ball skills"), h("🚲", "Ride, scoot or skate"), h("🧗", "Climbing"), h("💃", "Dance"), h("🏊", "Swimming"), h("⏱️", "60 minutes reached!")],
    note: "Australian guidelines for 5–17 year olds: at least 60 minutes of moderate to vigorous activity every day, and no more than 2 hours of recreational screen time.",
  },
});
sheet({
  id: "oshc-reading-tracker", title: "Reading challenge", category: "oshc", age: "6+", stages: OSHC,
  skills: ["reading", "goal setting", "literacy"], eylf: ["5.2"],
  description: "Log the books you read. Ten books earns a reading star on the club wall!",
  spec: {
    kind: "word_table", columns: ["#", "Book title", "Author", "Stars (out of 5)"],
    rows: [["1"], ["2"], ["3"], ["4"], ["5"], ["6"], ["7"], ["8"], ["9"], ["10"]],
  },
});
sheet({
  id: "oshc-holiday-bingo", title: "Holiday program bingo", category: "oshc", age: "5+", stages: OSHC,
  skills: ["trying new things", "belonging", "wellbeing"], eylf: ["1.2", "4.1"],
  description: "A bingo card to keep through the holiday program. Colour a square each time you try one.",
  spec: {
    kind: "hunt", mode: "bingo",
    items: [
      h("🎨", "Make an artwork"), h("🍳", "Help cook"), h("⚽", "Join a team game"), h("🤝", "Make a new friend"),
      h("📚", "Read a whole book"), h("🧩", "Finish a puzzle"), h("🌱", "Help in the garden"), h("🎭", "Perform something"),
      h("🧪", "Do a science experiment"), h("🎲", "Teach someone a game"), h("🗺️", "Go on the excursion"), h("😂", "Tell a joke to an educator"),
      h("🏗️", "Build something big"), h("🧘", "Try a calm activity"), h("💡", "Suggest an activity idea"), h("⭐", "Your choice!"),
    ],
  },
});
sheet({
  id: "oshc-reconciliation-project", title: "Project: learning about our local area", category: "oshc", age: "8+", stages: OSHC,
  skills: ["First Nations perspectives", "research", "community"], eylf: ["2.2", "2.1"],
  description: "A group research project on the Traditional Owners and history of your local area, using local sources.",
  spec: {
    kind: "word_table", columns: ["Question", "What we found out", "Where we found it"],
    rows: [["Whose Country is our club on?"], ["What does the local land look like (rivers, hills, plants)?"], ["What local animals and plants are important here?"], ["Are there local Aboriginal or Torres Strait Islander organisations, artists or events?"], ["How can we care for this place?"], ["What would we like to learn next?"]],
    note: "Use local sources: Aboriginal Land Councils, local libraries and council history pages, and community members who choose to share. Ask permission before using stories or art.",
  },
});

export const ALL_AGES_ENTRIES: PrintableEntry[] = out;
