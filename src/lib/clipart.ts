export interface ClipArtItem {
  id: string;
  label: string;
  category: string;
  src: string;
  /** Synonyms/plain-language matches used to map an AI-picked subject to this icon. */
  keywords: string[];
}

export const CLIPART_CATEGORIES = [
  { id: "all", label: "All" },
  { id: "celebrations", label: "🎉 Celebrations" },
  { id: "nature", label: "🌿 Nature" },
  { id: "animals", label: "🐾 Animals" },
  { id: "symbols", label: "💬 Symbols" },
  { id: "shapes", label: "🔷 Shapes" },
  { id: "fun", label: "🎨 Fun" },
  { id: "transport", label: "🚒 Transport" },
  { id: "food", label: "🍎 Food" },
  { id: "people", label: "🧒 People" },
  { id: "everyday", label: "🎒 Everyday" },
  { id: "holidays", label: "🎄 Holidays" },
] as const;

export const CLIPART_ITEMS: ClipArtItem[] = [
  // Celebrations
  { id: "balloon", label: "Balloon", category: "celebrations", src: "/clipart/celebrations/balloon.svg", keywords: ["balloon"] },
  { id: "balloons", label: "Balloons", category: "celebrations", src: "/clipart/celebrations/balloons.svg", keywords: ["balloons"] },
  { id: "star", label: "Star", category: "celebrations", src: "/clipart/celebrations/star.svg", keywords: ["star", "stars"] },
  { id: "gift", label: "Gift", category: "celebrations", src: "/clipart/celebrations/gift.svg", keywords: ["gift", "present"] },
  { id: "party-hat", label: "Party Hat", category: "celebrations", src: "/clipart/celebrations/party-hat.svg", keywords: ["party hat", "party"] },
  { id: "confetti", label: "Confetti", category: "celebrations", src: "/clipart/celebrations/confetti.svg", keywords: ["confetti"] },
  // Nature
  { id: "sun", label: "Sun", category: "nature", src: "/clipart/nature/sun.svg", keywords: ["sun", "sunshine", "sunny"] },
  { id: "rainbow", label: "Rainbow", category: "nature", src: "/clipart/nature/rainbow.svg", keywords: ["rainbow"] },
  { id: "cloud", label: "Cloud", category: "nature", src: "/clipart/nature/cloud.svg", keywords: ["cloud", "clouds"] },
  { id: "tree", label: "Tree", category: "nature", src: "/clipart/nature/tree.svg", keywords: ["tree", "trees"] },
  { id: "flower", label: "Flower", category: "nature", src: "/clipart/nature/flower.svg", keywords: ["flower", "flowers"] },
  { id: "butterfly", label: "Butterfly", category: "nature", src: "/clipart/nature/butterfly.svg", keywords: ["butterfly"] },
  { id: "bee", label: "Bee", category: "nature", src: "/clipart/nature/bee.svg", keywords: ["bee", "bumblebee"] },
  { id: "leaf", label: "Leaf", category: "nature", src: "/clipart/nature/leaf.svg", keywords: ["leaf", "leaves"] },
  // Animals
  { id: "cat", label: "Cat", category: "animals", src: "/clipart/animals/cat.svg", keywords: ["cat", "kitten", "kitty"] },
  { id: "dog", label: "Dog", category: "animals", src: "/clipart/animals/dog.svg", keywords: ["dog", "puppy"] },
  { id: "bird", label: "Bird", category: "animals", src: "/clipart/animals/bird.svg", keywords: ["bird"] },
  { id: "fish", label: "Fish", category: "animals", src: "/clipart/animals/fish.svg", keywords: ["fish"] },
  { id: "frog", label: "Frog", category: "animals", src: "/clipart/animals/frog.svg", keywords: ["frog"] },
  { id: "rabbit", label: "Rabbit", category: "animals", src: "/clipart/animals/rabbit.svg", keywords: ["rabbit", "bunny"] },
  { id: "dinosaur", label: "Dinosaur", category: "animals", src: "/clipart/animals/dinosaur.svg", keywords: ["dinosaur", "dino", "t-rex", "trex", "reptile"] },
  { id: "elephant", label: "Elephant", category: "animals", src: "/clipart/animals/elephant.svg", keywords: ["elephant"] },
  { id: "bear", label: "Bear", category: "animals", src: "/clipart/animals/bear.svg", keywords: ["bear", "teddy", "teddy bear"] },
  { id: "lion", label: "Lion", category: "animals", src: "/clipart/animals/lion.svg", keywords: ["lion"] },
  // Symbols
  { id: "heart", label: "Heart", category: "symbols", src: "/clipart/symbols/heart.svg", keywords: ["heart"] },
  { id: "checkmark", label: "Tick", category: "symbols", src: "/clipart/symbols/checkmark.svg", keywords: ["checkmark", "tick", "check"] },
  { id: "pencil", label: "Pencil", category: "symbols", src: "/clipart/symbols/pencil.svg", keywords: ["pencil"] },
  { id: "book", label: "Book", category: "symbols", src: "/clipart/symbols/book.svg", keywords: ["book", "books", "storybook"] },
  { id: "house", label: "House", category: "symbols", src: "/clipart/symbols/house.svg", keywords: ["house", "home"] },
  { id: "calendar", label: "Calendar", category: "symbols", src: "/clipart/symbols/calendar.svg", keywords: ["calendar"] },
  // Shapes
  { id: "circle", label: "Circle", category: "shapes", src: "/clipart/shapes/circle.svg", keywords: ["circle"] },
  { id: "square", label: "Square", category: "shapes", src: "/clipart/shapes/square.svg", keywords: ["square"] },
  { id: "triangle", label: "Triangle", category: "shapes", src: "/clipart/shapes/triangle.svg", keywords: ["triangle"] },
  // Fun
  { id: "ice-cream", label: "Ice Cream", category: "fun", src: "/clipart/fun/ice-cream.svg", keywords: ["ice cream", "icecream"] },
  { id: "music-note", label: "Music", category: "fun", src: "/clipart/fun/music-note.svg", keywords: ["music", "music note"] },
  { id: "crown", label: "Crown", category: "fun", src: "/clipart/fun/crown.svg", keywords: ["crown"] },
  { id: "rocket", label: "Rocket", category: "fun", src: "/clipart/fun/rocket.svg", keywords: ["rocket", "spaceship"] },
  { id: "magnifier", label: "Search", category: "fun", src: "/clipart/fun/magnifier.svg", keywords: ["magnifier", "magnifying glass", "search"] },
  { id: "ball", label: "Ball", category: "fun", src: "/clipart/fun/ball.svg", keywords: ["ball", "beach ball"] },
  { id: "car", label: "Car", category: "fun", src: "/clipart/fun/car.svg", keywords: ["car"] },

  // Added 2026-12-10: Australian animals, farm/garden, transport, food, weather
  { id: "kangaroo", label: "Kangaroo", category: "animals", src: "/clipart/animals/kangaroo.svg", keywords: ["kangaroo", "roo", "joey", "wallaby"] },
  { id: "koala", label: "Koala", category: "animals", src: "/clipart/animals/koala.svg", keywords: ["koala"] },
  { id: "wombat", label: "Wombat", category: "animals", src: "/clipart/animals/wombat.svg", keywords: ["wombat"] },
  { id: "emu", label: "Emu", category: "animals", src: "/clipart/animals/emu.svg", keywords: ["emu"] },
  { id: "platypus", label: "Platypus", category: "animals", src: "/clipart/animals/platypus.svg", keywords: ["platypus"] },
  { id: "echidna", label: "Echidna", category: "animals", src: "/clipart/animals/echidna.svg", keywords: ["echidna"] },
  { id: "kookaburra", label: "Kookaburra", category: "animals", src: "/clipart/animals/kookaburra.svg", keywords: ["kookaburra"] },
  { id: "cockatoo", label: "Cockatoo", category: "animals", src: "/clipart/animals/cockatoo.svg", keywords: ["cockatoo", "parrot"] },
  { id: "duck", label: "Duck", category: "animals", src: "/clipart/animals/duck.svg", keywords: ["duck", "duckling"] },
  { id: "pig", label: "Pig", category: "animals", src: "/clipart/animals/pig.svg", keywords: ["pig", "piglet"] },
  { id: "cow", label: "Cow", category: "animals", src: "/clipart/animals/cow.svg", keywords: ["cow", "calf"] },
  { id: "sheep", label: "Sheep", category: "animals", src: "/clipart/animals/sheep.svg", keywords: ["sheep", "lamb"] },
  { id: "turtle", label: "Turtle", category: "animals", src: "/clipart/animals/turtle.svg", keywords: ["turtle", "tortoise"] },
  { id: "snail", label: "Snail", category: "animals", src: "/clipart/animals/snail.svg", keywords: ["snail"] },
  { id: "ladybug", label: "Ladybird", category: "animals", src: "/clipart/animals/ladybug.svg", keywords: ["ladybug", "ladybird", "beetle"] },
  { id: "owl", label: "Owl", category: "animals", src: "/clipart/animals/owl.svg", keywords: ["owl"] },
  { id: "penguin", label: "Penguin", category: "animals", src: "/clipart/animals/penguin.svg", keywords: ["penguin"] },
  { id: "fire-truck", label: "Fire Truck", category: "transport", src: "/clipart/fun/fire-truck.svg", keywords: ["fire truck", "fire engine", "firetruck"] },
  { id: "bus", label: "Bus", category: "transport", src: "/clipart/fun/bus.svg", keywords: ["bus", "school bus"] },
  { id: "train", label: "Train", category: "transport", src: "/clipart/fun/train.svg", keywords: ["train", "steam train", "locomotive"] },
  { id: "tractor", label: "Tractor", category: "transport", src: "/clipart/fun/tractor.svg", keywords: ["tractor"] },
  { id: "boat", label: "Boat", category: "transport", src: "/clipart/fun/boat.svg", keywords: ["boat", "sailboat", "sail boat", "yacht"] },
  { id: "plane", label: "Plane", category: "transport", src: "/clipart/fun/plane.svg", keywords: ["plane", "aeroplane", "airplane", "jet"] },
  { id: "bicycle", label: "Bicycle", category: "transport", src: "/clipart/fun/bicycle.svg", keywords: ["bicycle", "bike"] },
  { id: "helicopter", label: "Helicopter", category: "transport", src: "/clipart/fun/helicopter.svg", keywords: ["helicopter"] },
  { id: "apple", label: "Apple", category: "food", src: "/clipart/food/apple.svg", keywords: ["apple"] },
  { id: "banana", label: "Banana", category: "food", src: "/clipart/food/banana.svg", keywords: ["banana"] },
  { id: "carrot", label: "Carrot", category: "food", src: "/clipart/food/carrot.svg", keywords: ["carrot"] },
  { id: "strawberry", label: "Strawberry", category: "food", src: "/clipart/food/strawberry.svg", keywords: ["strawberry"] },
  { id: "watermelon", label: "Watermelon", category: "food", src: "/clipart/food/watermelon.svg", keywords: ["watermelon", "melon"] },
  { id: "cupcake", label: "Cupcake", category: "food", src: "/clipart/food/cupcake.svg", keywords: ["cupcake", "cake", "muffin"] },
  { id: "pizza", label: "Pizza", category: "food", src: "/clipart/food/pizza.svg", keywords: ["pizza"] },
  { id: "egg", label: "Egg", category: "food", src: "/clipart/food/egg.svg", keywords: ["egg", "fried egg"] },
  { id: "rain-cloud", label: "Rain", category: "nature", src: "/clipart/nature/rain-cloud.svg", keywords: ["rain", "rain cloud", "raining", "rainy"] },
  { id: "umbrella", label: "Umbrella", category: "nature", src: "/clipart/nature/umbrella.svg", keywords: ["umbrella"] },
  { id: "snowflake", label: "Snowflake", category: "nature", src: "/clipart/nature/snowflake.svg", keywords: ["snowflake", "snow"] },
  { id: "moon", label: "Moon", category: "nature", src: "/clipart/nature/moon.svg", keywords: ["moon", "crescent moon"] },
  { id: "lightning", label: "Lightning", category: "nature", src: "/clipart/nature/lightning.svg", keywords: ["lightning", "thunder", "storm"] },
  { id: "mushroom", label: "Mushroom", category: "nature", src: "/clipart/nature/mushroom.svg", keywords: ["mushroom", "toadstool"] },
  { id: "cactus", label: "Cactus", category: "nature", src: "/clipart/nature/cactus.svg", keywords: ["cactus"] },
  // Added 2026-12-10 (batch 2): people, clothes, school/home, holidays, sea/bush animals
  { id: "boy", label: "Boy", category: "people", src: "/clipart/people/boy.svg", keywords: ["boy", "child", "kid"] },
  { id: "girl", label: "Girl", category: "people", src: "/clipart/people/girl.svg", keywords: ["girl"] },
  { id: "baby", label: "Baby", category: "people", src: "/clipart/people/baby.svg", keywords: ["baby", "newborn"] },
  { id: "teacher", label: "Educator", category: "people", src: "/clipart/people/teacher.svg", keywords: ["teacher", "educator", "adult"] },
  { id: "hand", label: "Hand", category: "people", src: "/clipart/body/hand.svg", keywords: ["hand", "hands", "handprint"] },
  { id: "foot", label: "Foot", category: "people", src: "/clipart/body/foot.svg", keywords: ["foot", "feet", "footprint"] },
  { id: "hat", label: "Sun Hat", category: "everyday", src: "/clipart/clothes/hat.svg", keywords: ["hat", "sun hat", "sunhat"] },
  { id: "t-shirt", label: "T-shirt", category: "everyday", src: "/clipart/clothes/t-shirt.svg", keywords: ["t-shirt", "tshirt", "shirt"] },
  { id: "dress", label: "Dress", category: "everyday", src: "/clipart/clothes/dress.svg", keywords: ["dress"] },
  { id: "shoe", label: "Shoe", category: "everyday", src: "/clipart/clothes/shoe.svg", keywords: ["shoe", "shoes", "sneaker", "runner"] },
  { id: "sock", label: "Sock", category: "everyday", src: "/clipart/clothes/sock.svg", keywords: ["sock", "socks"] },
  { id: "jumper", label: "Jumper", category: "everyday", src: "/clipart/clothes/jumper.svg", keywords: ["jumper", "sweater"] },
  { id: "backpack", label: "Backpack", category: "everyday", src: "/clipart/school/backpack.svg", keywords: ["backpack", "school bag", "bag"] },
  { id: "scissors", label: "Scissors", category: "everyday", src: "/clipart/school/scissors.svg", keywords: ["scissors"] },
  { id: "paintbrush", label: "Paintbrush", category: "everyday", src: "/clipart/school/paintbrush.svg", keywords: ["paintbrush", "paint brush", "brush"] },
  { id: "crayon", label: "Crayon", category: "everyday", src: "/clipart/school/crayon.svg", keywords: ["crayon", "crayons"] },
  { id: "paint-palette", label: "Paint Palette", category: "everyday", src: "/clipart/school/paint-palette.svg", keywords: ["palette", "paint", "painting", "paints"] },
  { id: "blocks", label: "Blocks", category: "everyday", src: "/clipart/school/blocks.svg", keywords: ["blocks", "block", "abc blocks", "letter blocks"] },
  { id: "toothbrush", label: "Toothbrush", category: "everyday", src: "/clipart/home/toothbrush.svg", keywords: ["toothbrush", "teeth"] },
  { id: "cup", label: "Cup", category: "everyday", src: "/clipart/home/cup.svg", keywords: ["cup", "mug"] },
  { id: "bed", label: "Bed", category: "everyday", src: "/clipart/home/bed.svg", keywords: ["bed", "bedtime", "sleep"] },
  { id: "chair", label: "Chair", category: "everyday", src: "/clipart/home/chair.svg", keywords: ["chair"] },
  { id: "christmas-tree", label: "Christmas Tree", category: "holidays", src: "/clipart/holidays/christmas-tree.svg", keywords: ["christmas tree", "christmas"] },
  { id: "easter-egg", label: "Easter Egg", category: "holidays", src: "/clipart/holidays/easter-egg.svg", keywords: ["easter egg", "easter"] },
  { id: "pumpkin", label: "Pumpkin", category: "holidays", src: "/clipart/holidays/pumpkin.svg", keywords: ["pumpkin"] },
  { id: "snowman", label: "Snowman", category: "holidays", src: "/clipart/holidays/snowman.svg", keywords: ["snowman"] },
  { id: "birthday-cake", label: "Birthday Cake", category: "holidays", src: "/clipart/holidays/birthday-cake.svg", keywords: ["birthday cake", "birthday"] },
  { id: "sandcastle", label: "Sandcastle", category: "holidays", src: "/clipart/holidays/sandcastle.svg", keywords: ["sandcastle", "sand castle", "beach"] },
  { id: "bucket-spade", label: "Bucket and Spade", category: "holidays", src: "/clipart/holidays/bucket-spade.svg", keywords: ["bucket and spade", "bucket", "spade"] },
  { id: "sunglasses", label: "Sunglasses", category: "holidays", src: "/clipart/holidays/sunglasses.svg", keywords: ["sunglasses"] },
  { id: "crab", label: "Crab", category: "animals", src: "/clipart/animals/crab.svg", keywords: ["crab"] },
  { id: "octopus", label: "Octopus", category: "animals", src: "/clipart/animals/octopus.svg", keywords: ["octopus"] },
  { id: "whale", label: "Whale", category: "animals", src: "/clipart/animals/whale.svg", keywords: ["whale"] },
  { id: "shark", label: "Shark", category: "animals", src: "/clipart/animals/shark.svg", keywords: ["shark"] },
  { id: "fish-tropical", label: "Clownfish", category: "animals", src: "/clipart/animals/fish-tropical.svg", keywords: ["clownfish", "tropical fish", "reef fish"] },
  { id: "snake", label: "Snake", category: "animals", src: "/clipart/animals/snake.svg", keywords: ["snake"] },
  { id: "crocodile", label: "Crocodile", category: "animals", src: "/clipart/animals/crocodile.svg", keywords: ["crocodile", "croc", "alligator"] },
  { id: "monkey", label: "Monkey", category: "animals", src: "/clipart/animals/monkey.svg", keywords: ["monkey"] },
  { id: "giraffe", label: "Giraffe", category: "animals", src: "/clipart/animals/giraffe.svg", keywords: ["giraffe"] },
  { id: "zebra", label: "Zebra", category: "animals", src: "/clipart/animals/zebra.svg", keywords: ["zebra"] },
  { id: "horse", label: "Horse", category: "animals", src: "/clipart/animals/horse.svg", keywords: ["horse", "pony"] },
  { id: "chicken", label: "Chicken", category: "animals", src: "/clipart/animals/chicken.svg", keywords: ["chicken", "hen", "chook"] },
  { id: "spider", label: "Spider", category: "animals", src: "/clipart/animals/spider.svg", keywords: ["spider"] },
  { id: "sea-shell", label: "Shell", category: "nature", src: "/clipart/nature/sea-shell.svg", keywords: ["shell", "seashell", "sea shell"] },
  { id: "sunflower", label: "Sunflower", category: "nature", src: "/clipart/nature/sunflower.svg", keywords: ["sunflower"] },
  { id: "gum-leaf", label: "Gum Leaf", category: "nature", src: "/clipart/nature/gum-leaf.svg", keywords: ["gum leaf", "eucalyptus", "gumleaf"] },
  { id: "star-night", label: "Night Stars", category: "nature", src: "/clipart/nature/star-night.svg", keywords: ["night sky", "stars at night", "starry night"] },
];

/**
 * The library picture a plain subject like "a happy cat" or "Sun" asks for,
 * or null. Only when exactly one library item matches (whole words), so "a
 * cat and a dog" or "a cat wearing a crown" still goes to the AI.
 */
export function matchClipart(subject: string): ClipArtItem | null {
  const text = ` ${subject.toLowerCase().replace(/[^a-z\s-]/g, " ").replace(/\s+/g, " ")} `;
  // Each item's longest matching phrase. Where one item's phrase sits inside
  // another's ("hat" in "party hat", "egg" in "easter egg"), the longer wins.
  const hits = CLIPART_ITEMS.map((item) => ({
    id: item.id,
    phrase: item.keywords.filter((k) => text.includes(` ${k} `)).sort((a, b) => b.length - a.length)[0],
  })).filter((h): h is { id: string; phrase: string } => !!h.phrase);
  const kept = hits.filter((h) => !hits.some((o) => o !== h && o.phrase.length > h.phrase.length && ` ${o.phrase} `.includes(` ${h.phrase} `)));
  const ids = new Set(kept.map((h) => h.id));
  if (ids.has("balloons")) ids.delete("balloon");
  if (ids.size !== 1) return null;
  // Too much else going on (e.g. "a cat riding a bicycle in the rain"): let the AI try.
  const words = text.trim().split(" ").filter((w) => !["a", "an", "the", "one", "single", "happy", "cute", "little", "big", "small", "smiling", "friendly", "cartoon", "simple", "picture", "of"].includes(w));
  if (words.length > 3) return null;
  return CLIPART_ITEMS.find((i) => i.id === [...ids][0]) ?? null;
}
