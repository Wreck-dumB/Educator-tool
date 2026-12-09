import Anthropic from "@anthropic-ai/sdk";
import type { EylfOutcome, GeneratedActivity, NqsStandard, PolicyStep } from "@/lib/types/domain";
import type { Hazard, RiskLikelihood, RiskConsequence, RiskRating } from "@/lib/types/database.types";
import { splitIntoBlocks } from "@/lib/documentExtraction";
import { runToolCall, runTextCall } from "@/lib/ai/backend";
import { CLIPART_ITEMS } from "@/lib/clipart";
import { DOT_TO_DOT_SHAPES } from "@/lib/dotToDot";
import { TOPIC_TAG_IDS } from "@/lib/topicTags";
import type { ProgramBlock } from "@/lib/types/domain";
import { eachDateInRange, isWeekday } from "@/lib/programDates";

const SUGGESTED_TEMPLATE_VALUES = [
  "name_trace", "name_colouring", "name_label", "letter_colouring", "drawing_frame",
  "writing_lines", "card_set", "matching_pairs", "counting_groups",
  "letter_trace", "trace_maze", "dot_to_dot", "odd_one_out", "feelings_checkin", "cut_and_sort",
] as const;
type SuggestedTemplate = (typeof SUGGESTED_TEMPLATE_VALUES)[number];

export interface MealPlanAssignment {
  slot_date: string;
  meal_type: string;
  recipe_id: string | null;
  custom_title: string | null;
}

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5";

export interface ChildObservationSummary {
  noteText: string;
  observedAt: string;
  eylfCodes: string[];
}

export interface GenerationInput {
  mode: "materials" | "time" | "outcome" | "interest" | "surprise_me";
  surpriseMe?: boolean;
  materials?: string[];
  timeMinutes?: number;
  groupSize?: "solo" | "small_group" | "whole_group";
  energyLevel?: "calm" | "moderate" | "high";
  targetOutcomeCodes?: string[];
  childInterest?: string;
  // childName intentionally absent — never send a child's real name to the AI.
  childRecentObservations?: ChildObservationSummary[];
  additionalNeeds?: string;
  targetAgeBracket?: string;
  targetMilestone?: string;
  /** Curriculum-driven ask, e.g. "counting to 10", "letter sounds", "sharing and turn-taking" — distinct from childInterest, which is what the child likes rather than what the educator wants taught. */
  teachingPurpose?: string;
  /** Educator already has an activity idea — expand it into a full structured activity. */
  ideaDescription?: string;
}

export interface RawActivitySuggestion {
  title: string;
  summary: string;
  steps: string[];
  materials_used: string[];
  reflection_prompts: string[];
  age_range?: string;
  duration_minutes?: number;
  energy_level?: "calm" | "moderate" | "high";
  group_size_fit?: "solo" | "small_group" | "whole_group";
  eylf_codes: string[];
  suggested_template?: SuggestedTemplate | null;
  card_items?: string[];
  card_pairs?: boolean;
  image_subject?: string;
  /** Id of a pre-made icon (src/lib/clipart.ts) to use instead of generating an
   * image, when the AI found a good match — undefined/"none" means no match. */
  clipart_id?: string;
  letter_text?: string;
  matching_left?: string[];
  matching_right?: string[];
  counting_groups?: { emoji: string; label: string; count: number }[];
  maze_start_emoji?: string;
  maze_end_emoji?: string;
  dot_to_dot_shape?: string;
  odd_one_out_same?: string[];
  odd_one_out_different?: string;
  cut_and_sort_groups?: { label: string; items: string[] }[];
  topic_tags?: string[];
}

function makeActivitiesTool(count: number): Anthropic.Tool {
  return {
    name: "propose_activities",
    description: `Propose ${count} fun, play-based early childhood activities matching the educator's constraints, each linked to specific EYLF sub-outcome codes drawn only from the provided taxonomy.`,
    input_schema: {
      type: "object",
      properties: {
        activities: {
          type: "array",
          minItems: 1,
          maxItems: count,
          items: {
          type: "object",
          required: ["title", "summary", "steps", "materials_used", "reflection_prompts", "eylf_codes"],
          properties: {
            title: { type: "string" },
            summary: { type: "string", description: "One or two sentences describing the activity." },
            steps: { type: "array", items: { type: "string" }, description: "Short, concrete steps an educator can follow." },
            materials_used: { type: "array", items: { type: "string" } },
            reflection_prompts: {
              type: "array",
              items: { type: "string" },
              description: "Open questions the educator can ask children after the activity, to support the 'do, then reflect' approach.",
            },
            age_range: { type: "string", description: "e.g. '2-3 years' or 'toddlers'. If the educator gave a target age bracket, this MUST match it." },
            duration_minutes: { type: "integer" },
            energy_level: { type: "string", enum: ["calm", "moderate", "high"] },
            group_size_fit: { type: "string", enum: ["solo", "small_group", "whole_group"] },
            eylf_codes: {
              type: "array",
              items: { type: "string" },
              description: "EYLF sub-outcome codes (e.g. '1.2') that this activity supports. Must only use codes from the provided taxonomy.",
            },
            topic_tags: {
              type: "array",
              items: { type: "string", enum: TOPIC_TAG_IDS },
              minItems: 1,
              maxItems: 3,
              description: `1-3 domain/skill tags that best describe this activity, from: ${TOPIC_TAG_IDS.join(", ")}. Used to search/reuse activities later, independent of the printable template — e.g. a sensory bin activity that also builds fine motor skills gets ["sensory", "fine_motor"].`,
            },
            suggested_template: {
              type: "string",
              enum: [...SUGGESTED_TEMPLATE_VALUES],
              description: "Set this for activities where a printable template helps children engage: 'name_trace' — HANDWRITING PRACTICE tracing their own name (dotted trace-guide lines per child); 'name_colouring' — NAME RECOGNITION, the child's own name in big hollow letters to colour/glue/decorate (per child); 'name_label' — a plain SOLID (filled, not hollow or dotted) printing of the child's own name, ready to cut out — use this for place markers, cubby/desk labels, name tags, or table settings, or whenever the educator explicitly asks for the name in solid/filled text rather than something to trace or colour; 'letter_colouring' — a specific alphabet letter, number, or short word (NOT the child's own name) in a big hollow shape to colour (e.g. 'colour the letter S', 'decorate the word CAT') — always use this instead of image_subject for letters/numbers since AI-drawn text is unreliable; 'letter_trace' — STROKE/MOTOR PRACTICE tracing a specific letter, number, or short word (NOT the child's own name, NOT colouring) — dotted single-line tracing practice rows; REQUIRED field: letter_text; 'drawing_frame' — free drawing/illustrating/painting, blank bordered space per child; 'writing_lines' — handwriting practice beyond their own name, ruled lines per child; 'card_set' — the product IS a deck of physical cut-out cards (flashcards, memory/matching pairs, snap, go fish, sorting cards) — each card has one picture + label, printed as a grid to cut out; 'matching_pairs' — the activity EXPLICITLY has children DRAW LINES connecting two columns of paired items (e.g. 'match animal to its sound', 'connect number to quantity', 'match word to picture') — prints a two-column worksheet with blank space in the middle for children to draw lines; REQUIRED fields: matching_left + matching_right; 'counting_groups' — the activity EXPLICITLY has children COUNT groups of objects and WRITE the number (e.g. 'count the dinosaurs', 'how many of each?') — prints groups of emoji with a write-the-number blank below each; REQUIRED field: counting_groups; 'trace_maze' — the activity is about tracing/following A PATH from a start to an end (e.g. 'help the mouse find the cheese', 'trace the path'); REQUIRED fields: maze_start_emoji + maze_end_emoji; 'dot_to_dot' — the activity EXPLICITLY has children CONNECT NUMBERED DOTS to reveal a picture; REQUIRED field: dot_to_dot_shape; 'odd_one_out' — the activity has children CIRCLE THE PICTURE THAT'S DIFFERENT from a row of similar pictures; REQUIRED fields: odd_one_out_same + odd_one_out_different; 'feelings_checkin' — a wellbeing/emotional-awareness activity where children circle how they feel (e.g. morning circle time feelings check-in) — needs no extra fields; 'cut_and_sort' — the activity has children CUT OUT PICTURES and GLUE/SORT them into labelled categories/groups (NOT a matching-pairs line-drawing activity, NOT a card deck); REQUIRED field: cut_and_sort_groups. Leave absent only for purely oral, physical, or construction activities with no paper component.",
            },
            card_items: {
              type: "array",
              items: { type: "string" },
              description: "REQUIRED and must list every distinct card (e.g. ['Kangaroo', 'Koala', 'Wombat']) when — and only when — suggested_template is 'card_set'. One short label per card face. Omit entirely for every other suggested_template value.",
            },
            card_pairs: {
              type: "boolean",
              description: "Only relevant when suggested_template is 'card_set'. True (default) for matching/memory/snap games where each label prints as a PAIR. False for sorting or one-card-per-item sets.",
            },
            letter_text: {
              type: "string",
              description: "REQUIRED when — and only when — suggested_template is 'letter_colouring' or 'letter_trace'. The exact text to render, e.g. 'S', 'Ss', '5', 'CAT'. Keep it short. Omit entirely for every other suggested_template value.",
            },
            image_subject: {
              type: "string",
              description: "Set this whenever a craft/materials activity, a 'drawing_frame' activity, a 'name_colouring' activity, or a 'name_label' activity has one genuine, concrete, drawable subject — a short noun phrase an image generator can literally draw. The image generator draws animals, objects, and creatures well but consistently renders human children/people as unsettling realistic portraits, no matter the prompt — so NEVER describe a person, child, or generic 'character' (e.g. NOT 'a beloved storybook character'). Pick a concrete emblematic object or animal instead (e.g. 'a smiling sun', 'a friendly dinosaur', 'a cartoon fox in a scarf'). For 'name_colouring'/'name_label' specifically: only set this when the educator's request names or clearly implies a theme (e.g. 'name colouring sheet with a dinosaur', 'space-themed name sheet') — a plain 'colour in my name'/'name label' request with no theme should leave this OUT so the sheet prints with just the name. Leave OUT ENTIRELY whenever the activity is open-ended/free-choice with no specific depicted subject, or when using letter_colouring (never use image generation for letters/numbers). Never invent a subject just to fill this field.",
            },
            matching_left: {
              type: "array",
              items: { type: "string" },
              minItems: 3,
              maxItems: 6,
              description: "REQUIRED when — and only when — suggested_template is 'matching_pairs'. 3–6 short labels for the LEFT column (e.g. ['Cat', 'Dog', 'Cow', 'Sheep']). Must have the SAME COUNT as matching_right. List items in the ORDER that matches their matching_right partners — the worksheet shuffles the right side before printing. Omit entirely for every other suggested_template value.",
            },
            matching_right: {
              type: "array",
              items: { type: "string" },
              minItems: 3,
              maxItems: 6,
              description: "REQUIRED when — and only when — suggested_template is 'matching_pairs'. 3–6 short labels for the RIGHT column, in MATCHING ORDER with matching_left (e.g. if left is ['Cat','Dog','Cow'], right is ['Meow','Woof','Moo']). The worksheet shuffles this column before display so children must find the connections. Omit entirely for every other suggested_template value.",
            },
            counting_groups: {
              type: "array",
              minItems: 2,
              maxItems: 5,
              description: "REQUIRED when — and only when — suggested_template is 'counting_groups'. 2–5 groups for the counting worksheet. Omit entirely for every other suggested_template value.",
              items: {
                type: "object",
                required: ["emoji", "label", "count"],
                properties: {
                  emoji: { type: "string", description: "A single emoji to represent the objects being counted (e.g. '🦕', '🌸', '🍎'). Use a concrete, recognisable emoji." },
                  label: { type: "string", description: "Short noun label below the count box (e.g. 'dinosaurs', 'flowers'). Keep under 15 characters." },
                  count: { type: "integer", minimum: 1, maximum: 10, description: "How many emoji to display (children count these and write the number). Use varied counts across groups." },
                },
              },
            },
            maze_start_emoji: {
              type: "string",
              description: "REQUIRED when — and only when — suggested_template is 'trace_maze'. A single emoji for the start of the path (e.g. '🐭'). Omit entirely otherwise.",
            },
            maze_end_emoji: {
              type: "string",
              description: "REQUIRED when — and only when — suggested_template is 'trace_maze'. A single emoji for the end of the path (e.g. '🧀'), thematically linked to the start emoji. Omit entirely otherwise.",
            },
            dot_to_dot_shape: {
              type: "string",
              enum: DOT_TO_DOT_SHAPES.map((s) => s.id),
              description: `REQUIRED when — and only when — suggested_template is 'dot_to_dot'. Pick the closest available shape: ${DOT_TO_DOT_SHAPES.map((s) => s.id).join(", ")}. Omit entirely otherwise.`,
            },
            odd_one_out_same: {
              type: "array",
              items: { type: "string", enum: CLIPART_ITEMS.map((i) => i.id) },
              minItems: 3,
              maxItems: 4,
              description: `REQUIRED when — and only when — suggested_template is 'odd_one_out'. 3–4 clipart ids from the same category that all belong together, from: ${CLIPART_ITEMS.map((i) => i.id).join(", ")}. Omit entirely otherwise.`,
            },
            odd_one_out_different: {
              type: "string",
              enum: CLIPART_ITEMS.map((i) => i.id),
              description: "REQUIRED when — and only when — suggested_template is 'odd_one_out'. One clipart id that clearly doesn't belong with odd_one_out_same. Omit entirely otherwise.",
            },
            cut_and_sort_groups: {
              type: "array",
              minItems: 2,
              maxItems: 3,
              description: "REQUIRED when — and only when — suggested_template is 'cut_and_sort'. 2–3 labelled categories (e.g. 'Big'/'Small', 'Living'/'Not living') each with 2–4 clipart items belonging to it. Omit entirely otherwise.",
              items: {
                type: "object",
                required: ["label", "items"],
                properties: {
                  label: { type: "string", description: "Short category label, e.g. 'Big' or 'Living things'." },
                  items: {
                    type: "array",
                    items: { type: "string", enum: CLIPART_ITEMS.map((i) => i.id) },
                    minItems: 2,
                    maxItems: 4,
                    description: `Clipart ids belonging to this category, from: ${CLIPART_ITEMS.map((i) => i.id).join(", ")}.`,
                  },
                },
              },
            },
          },
        },
      },
    },
    required: ["activities"],
  },
};
}

// Deciding suggested_template (and its dependent fields: card_items,
// card_pairs, letter_text, image_subject, matching_left/right,
// counting_groups) is a real judgment call, and burying it as one field
// among ~15 in the main propose_activities schema made the model skip it
// almost every time — confirmed by direct testing (0/10 populated across a
// varied batch, with thinking on or off, tool_choice forced or not, and
// several prompt-reinforcement variants). Pulling the SAME decision out into
// its own small, single-purpose forced tool call scored 10/10 on the same
// test batch. This is that dedicated call — it runs as a second pass over
// activities generateActivitySuggestions/generateFollowUpActivity/
// generateGroupActivity have already produced, batched into one request
// regardless of how many activities there are.
export interface TemplateClassification {
  index: number;
  suggested_template: SuggestedTemplate | "none";
  image_subject?: string;
  clipart_id?: string;
  letter_text?: string;
  card_items?: string[];
  card_pairs?: boolean;
  matching_left?: string[];
  matching_right?: string[];
  counting_groups?: { emoji: string; label: string; count: number }[];
  maze_start_emoji?: string;
  maze_end_emoji?: string;
  dot_to_dot_shape?: string;
  odd_one_out_same?: string[];
  odd_one_out_different?: string;
  cut_and_sort_groups?: { label: string; items: string[] }[];
}

function makeClassifyTemplatesTool(): Anthropic.Tool {
  return {
    name: "classify_worksheet_templates",
    description: "For each already-written activity, decide which printable worksheet template (if any) fits it, and supply the data that template needs to render.",
    input_schema: {
      type: "object",
      required: ["classifications"],
      properties: {
        classifications: {
          type: "array",
          description: "Exactly one entry per input activity, in any order — matched back by 'index'.",
          items: {
            type: "object",
            required: ["index", "reasoning", "suggested_template"],
            properties: {
              index: { type: "integer", description: "The 0-based index of the activity this classification is for, matching the input list." },
              reasoning: {
                type: "string",
                description: "One short sentence: does this activity have a paper/printable component a child would use, and if so which category fits best and why. Answer this before picking suggested_template below.",
              },
              suggested_template: {
                type: "string",
                enum: [...SUGGESTED_TEMPLATE_VALUES, "none"],
                description: "'name_trace' — HANDWRITING PRACTICE tracing their own name (dotted trace-guide lines per child); 'name_colouring' — NAME RECOGNITION, the child's own name in big hollow letters to colour/glue/decorate; 'name_label' — a plain SOLID (filled, not hollow or dotted) printing of the child's own name, ready to cut out — place markers, cubby/desk labels, name tags, table settings; 'letter_colouring' — a specific alphabet letter, number, or short word (NOT the child's own name) in a big hollow shape to colour — always use this instead of image_subject for letters/numbers since AI-drawn text is unreliable; 'letter_trace' — STROKE/MOTOR PRACTICE tracing a specific letter, number, or short word (NOT the child's own name, NOT colouring) — REQUIRED field: letter_text; 'drawing_frame' — free drawing/illustrating/painting, OR colouring in a picture of a subject that isn't the child's own name or a letter (e.g. 'colour in a dinosaur', 'colour in a book character'); 'writing_lines' — handwriting practice beyond their own name, ruled lines per child; 'card_set' — the product IS a deck of physical cut-out cards (flashcards, memory/matching pairs, snap, go fish, sorting cards) — each card has one picture + label; 'matching_pairs' — the activity EXPLICITLY has children DRAW LINES connecting two columns of paired items; 'counting_groups' — the activity EXPLICITLY has children COUNT groups of objects and WRITE the number; 'trace_maze' — tracing/following a path from a start to an end — REQUIRED fields: maze_start_emoji + maze_end_emoji; 'dot_to_dot' — connecting numbered dots to reveal a picture — REQUIRED field: dot_to_dot_shape; 'odd_one_out' — circling the picture that's different from a row of similar pictures — REQUIRED fields: odd_one_out_same + odd_one_out_different; 'feelings_checkin' — a wellbeing/emotional-awareness activity where children circle how they feel (e.g. morning circle time feelings check-in) — no extra fields needed; 'cut_and_sort' — cutting out pictures and gluing/sorting them into labelled categories (NOT matching-pairs line-drawing, NOT a card deck) — REQUIRED field: cut_and_sort_groups; 'none' — purely oral, physical, or construction activity with no paper component at all.",
              },
              card_items: {
                type: "array",
                items: { type: "string" },
                description: "REQUIRED when — and only when — suggested_template is 'card_set'. One short label per distinct card (e.g. ['Kangaroo', 'Koala', 'Wombat']). Omit entirely otherwise.",
              },
              card_pairs: {
                type: "boolean",
                description: "Only relevant when suggested_template is 'card_set'. True (default) for matching/memory/snap games where each label prints as a PAIR. False for sorting or one-card-per-item sets.",
              },
              letter_text: {
                type: "string",
                description: "REQUIRED when — and only when — suggested_template is 'letter_colouring' or 'letter_trace'. The exact text to render, e.g. 'S', 'Ss', '5', 'CAT'. Omit entirely otherwise.",
              },
              image_subject: {
                type: "string",
                description: "Decide this independently of suggested_template, including when suggested_template is 'none' — set it whenever the activity has one genuine, concrete, drawable subject worth illustrating, a short noun phrase an image generator can literally draw. This matters just as much for an ordinary craft/materials activity (which prints as a materials checklist + picture) as for 'drawing_frame'/'name_colouring'/'name_label' — a craft activity with a real subject (e.g. cutting out shapes, making a paper plate animal) should get one too, not just 'none'-classified activities. The image generator draws animals, objects, and creatures well but consistently renders human children/people as unsettling realistic portraits instead of a cartoon, no matter how the prompt is worded — so NEVER describe a person, child, or generic 'character' (e.g. NOT 'a beloved storybook character', NOT 'a smiling child'). When the activity is about a book/story/character theme, pick a concrete emblematic OBJECT or ANIMAL from that world instead (e.g. for a book-themed colouring activity: 'a friendly cartoon fox in a scarf' or 'a stack of colourful storybooks', not the human/animal protagonist itself if it's human-shaped). For a shape-cutting activity, use the actual shapes (e.g. 'a circle, a square, a triangle, and a star, simple bold outlines'). Good examples: 'a friendly dinosaur', 'a smiling sun', 'a cartoon fox wearing a scarf', 'a stack of storybooks'. Leave out entirely for open-ended/free-choice activities with no specific depicted subject (e.g. free drawing, physical/outdoor activities), and always for letter_colouring. Never invent a subject just to fill this field.",
              },
              clipart_id: {
                type: "string",
                enum: [...CLIPART_ITEMS.map((i) => i.id), "none"],
                description: `Whenever image_subject is set, also check this list of pre-made icons: ${CLIPART_ITEMS.map((i) => `'${i.id}' (${i.keywords.join("/")})`).join(", ")}. If one is a close visual match for image_subject, set clipart_id to its exact id — this uses a reliable pre-made picture instead of an AI-generated one, so prefer a reasonably close match over 'none'. Set 'none' only when nothing in the list is a decent match for the actual subject. Never pick an id that doesn't genuinely match.`,
              },
              matching_left: {
                type: "array",
                items: { type: "string" },
                minItems: 3,
                maxItems: 6,
                description: "REQUIRED when — and only when — suggested_template is 'matching_pairs'. 3–6 short labels for the LEFT column, in the order matching matching_right. Omit entirely otherwise.",
              },
              matching_right: {
                type: "array",
                items: { type: "string" },
                minItems: 3,
                maxItems: 6,
                description: "REQUIRED when — and only when — suggested_template is 'matching_pairs'. 3–6 short labels for the RIGHT column, in the SAME matching order as matching_left. Omit entirely otherwise.",
              },
              counting_groups: {
                type: "array",
                minItems: 2,
                maxItems: 5,
                description: "REQUIRED when — and only when — suggested_template is 'counting_groups'. 2–5 groups. Omit entirely otherwise.",
                items: {
                  type: "object",
                  required: ["emoji", "label", "count"],
                  properties: {
                    emoji: { type: "string", description: "A single emoji representing the objects being counted." },
                    label: { type: "string", description: "Short noun label below the count box, under 15 characters." },
                    count: { type: "integer", minimum: 1, maximum: 10 },
                  },
                },
              },
              maze_start_emoji: {
                type: "string",
                description: "REQUIRED when — and only when — suggested_template is 'trace_maze'. A single emoji for the start of the path. Omit entirely otherwise.",
              },
              maze_end_emoji: {
                type: "string",
                description: "REQUIRED when — and only when — suggested_template is 'trace_maze'. A single emoji for the end of the path, thematically linked to the start emoji. Omit entirely otherwise.",
              },
              dot_to_dot_shape: {
                type: "string",
                enum: DOT_TO_DOT_SHAPES.map((s) => s.id),
                description: `REQUIRED when — and only when — suggested_template is 'dot_to_dot'. Pick the closest available shape: ${DOT_TO_DOT_SHAPES.map((s) => s.id).join(", ")}. Omit entirely otherwise.`,
              },
              odd_one_out_same: {
                type: "array",
                items: { type: "string", enum: CLIPART_ITEMS.map((i) => i.id) },
                minItems: 3,
                maxItems: 4,
                description: `REQUIRED when — and only when — suggested_template is 'odd_one_out'. 3–4 clipart ids from the same category that belong together, from: ${CLIPART_ITEMS.map((i) => i.id).join(", ")}. Omit entirely otherwise.`,
              },
              odd_one_out_different: {
                type: "string",
                enum: CLIPART_ITEMS.map((i) => i.id),
                description: "REQUIRED when — and only when — suggested_template is 'odd_one_out'. One clipart id that clearly doesn't belong with odd_one_out_same. Omit entirely otherwise.",
              },
              cut_and_sort_groups: {
                type: "array",
                minItems: 2,
                maxItems: 3,
                description: "REQUIRED when — and only when — suggested_template is 'cut_and_sort'. 2–3 labelled categories, each with 2–4 clipart items belonging to it. Omit entirely otherwise.",
                items: {
                  type: "object",
                  required: ["label", "items"],
                  properties: {
                    label: { type: "string", description: "Short category label, e.g. 'Big' or 'Living things'." },
                    items: {
                      type: "array",
                      items: { type: "string", enum: CLIPART_ITEMS.map((i) => i.id) },
                      minItems: 2,
                      maxItems: 4,
                      description: `Clipart ids belonging to this category, from: ${CLIPART_ITEMS.map((i) => i.id).join(", ")}.`,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  };
}

async function classifyWorksheetTemplates(
  activities: { title: string; steps: string[]; materials_used: string[] }[],
): Promise<TemplateClassification[]> {
  const userPrompt =
    `Here are ${activities.length} early-childhood activities. For each one, classify it using the classify_worksheet_templates tool.\n\n` +
    activities
      .map(
        (a, i) =>
          `${i}. "${a.title}"\nSteps: ${a.steps.join(" ")}\nMaterials: ${a.materials_used.join(", ") || "(none listed)"}`,
      )
      .join("\n\n");

  const result = await callTool<{ classifications?: unknown }>(
    "You classify early childhood activities into printable worksheet template categories for an Australian childcare app.",
    userPrompt,
    makeClassifyTemplatesTool(),
    Math.min(4096, Math.max(1024, activities.length * 300)),
  );
  return Array.isArray(result?.classifications) ? (result.classifications as TemplateClassification[]) : [];
}

// Runs the dedicated classification pass over already-generated activities
// and merges the result back in by index. Never lets a classification
// failure break the caller's generation — on any error, or for any activity
// the classifier didn't return, the activity is left with suggested_template
// undefined so the print-time keyword fallback (detectPrintTemplate) still
// applies rather than the whole request failing.
async function applyTemplateClassifications(activities: RawActivitySuggestion[]): Promise<RawActivitySuggestion[]> {
  let classifications: TemplateClassification[];
  try {
    classifications = await classifyWorksheetTemplates(
      activities.map((a) => ({ title: a.title, steps: a.steps, materials_used: a.materials_used })),
    );
  } catch (err) {
    console.error("classifyWorksheetTemplates failed - falling back to keyword detection at print time", err);
    return activities;
  }

  const byIndex = new Map(classifications.map((c) => [c.index, c]));
  return activities.map((activity, i) => {
    const c = byIndex.get(i);
    if (!c) return activity;
    // "none" means no specific template (name_trace/card_set/etc.) fits -
    // leave suggested_template unset so the print-time keyword fallback
    // (detectPrintTemplate) still decides it. But image_subject is a real,
    // independent judgment ("does this activity have one concrete visual
    // subject worth showing a picture of") that applies just as much to a
    // materials/craft activity that ends up as activity_sheet via that
    // fallback - discarding it here left activity_sheet printing with no
    // picture even when the classifier had a perfectly good one.
    const clipartId = c.clipart_id && c.clipart_id !== "none" ? c.clipart_id : undefined;
    if (c.suggested_template === "none") {
      return c.image_subject
        ? { ...activity, image_subject: c.image_subject, clipart_id: clipartId ?? activity.clipart_id }
        : activity;
    }
    return {
      ...activity,
      suggested_template: c.suggested_template,
      image_subject: c.image_subject ?? activity.image_subject,
      clipart_id: clipartId ?? activity.clipart_id,
      letter_text: c.letter_text ?? activity.letter_text,
      card_items: c.card_items ?? activity.card_items,
      card_pairs: c.card_pairs ?? activity.card_pairs,
      matching_left: c.matching_left ?? activity.matching_left,
      matching_right: c.matching_right ?? activity.matching_right,
      counting_groups: c.counting_groups ?? activity.counting_groups,
      maze_start_emoji: c.maze_start_emoji ?? activity.maze_start_emoji,
      maze_end_emoji: c.maze_end_emoji ?? activity.maze_end_emoji,
      dot_to_dot_shape: c.dot_to_dot_shape ?? activity.dot_to_dot_shape,
      odd_one_out_same: c.odd_one_out_same ?? activity.odd_one_out_same,
      odd_one_out_different: c.odd_one_out_different ?? activity.odd_one_out_different,
      cut_and_sort_groups: c.cut_and_sort_groups ?? activity.cut_and_sort_groups,
    };
  });
}

// ─── Shared-library submission review ──────────────────────────────────────
// First-pass, automated check run when an educator submits one of their own
// activities to the cross-tenant shared library. Two things are checked,
// independent of each other: copyright (does the text reference a specific
// copyrighted/trademarked character, franchise, brand, book, or song, rather
// than a generic equivalent — the same "generic emblematic object/animal,
// never the real IP" rule already enforced on image_subject, just checked
// against the written content here instead of an image prompt) and personal
// information (names, addresses, phone numbers, or other identifying detail
// that shouldn't appear in something meant to be reused by strangers). This
// is deliberately a single-purpose forced tool call, not a field bolted onto
// a bigger schema — see the classify_worksheet_templates comment above for
// why that pattern was chosen over a buried field after direct testing.
// It is a second, AI-judgment layer on top of (not a replacement for) the
// deterministic findEnrolledChildNameMentions() regex check the caller runs
// first — that catches known enrolled children's names with certainty; this
// catches everything else (other names, addresses, copyrighted references)
// an editor might reasonably ask about but can't be guaranteed against.
export interface SharedWorksheetReview {
  contains_copyrighted_content: boolean;
  copyright_concerns: string[];
  contains_personal_information: boolean;
  personal_info_concerns: string[];
  verdict: "clear" | "flagged";
  reasoning: string;
}

function makeReviewSharedWorksheetTool(): Anthropic.Tool {
  return {
    name: "review_shared_worksheet",
    description: "Review one early-childhood activity/worksheet that an educator wants to share into a cross-service community library, checking for copyright infringement and personal/identifying information.",
    input_schema: {
      type: "object",
      required: ["contains_copyrighted_content", "contains_personal_information", "verdict", "reasoning"],
      properties: {
        contains_copyrighted_content: {
          type: "boolean",
          description: "True if the text references a specific copyrighted or trademarked character, franchise, brand, book title, song, or other identifiable IP (e.g. 'Peppa Pig', 'Bluey', 'Frozen', a Disney character, a named pop song) rather than a generic equivalent (e.g. 'a friendly cartoon pig', 'a popular animated dog character').",
        },
        copyright_concerns: {
          type: "array",
          items: { type: "string" },
          description: "REQUIRED when — and only when — contains_copyrighted_content is true. The specific term(s)/reference(s) found. Omit entirely otherwise.",
        },
        contains_personal_information: {
          type: "boolean",
          description: "True if the text contains what looks like a real person's name (a child, family member, or staff member — not a generic placeholder), an address, phone number, email, or other identifying detail that shouldn't be shared with strangers.",
        },
        personal_info_concerns: {
          type: "array",
          items: { type: "string" },
          description: "REQUIRED when — and only when — contains_personal_information is true. What was found (describe the type, e.g. 'a child's first name in step 3' — do not repeat the actual name/detail back). Omit entirely otherwise.",
        },
        verdict: {
          type: "string",
          enum: ["clear", "flagged"],
          description: "'flagged' if either contains_copyrighted_content or contains_personal_information is true. 'clear' only if both are false.",
        },
        reasoning: {
          type: "string",
          description: "One or two sentences explaining the verdict — shown to both the submitting educator and the platform admin reviewing it.",
        },
      },
    },
  };
}

export async function reviewSharedWorksheet(activity: {
  title: string;
  summary?: string | null;
  steps: string[];
  materials_used: string[];
  reflection_prompts: string[];
  image_subject?: string | null;
  letter_text?: string | null;
}): Promise<SharedWorksheetReview> {
  const userPrompt =
    `Review this early-childhood activity before it's shared into a cross-service community library:\n\n` +
    `Title: ${activity.title}\n` +
    (activity.summary ? `Summary: ${activity.summary}\n` : "") +
    (activity.steps.length > 0 ? `Steps: ${activity.steps.join(" | ")}\n` : "") +
    (activity.materials_used.length > 0 ? `Materials: ${activity.materials_used.join(", ")}\n` : "") +
    (activity.reflection_prompts.length > 0 ? `Reflection prompts: ${activity.reflection_prompts.join(" | ")}\n` : "") +
    (activity.image_subject ? `Image subject: ${activity.image_subject}\n` : "") +
    (activity.letter_text ? `Letter/text content: ${activity.letter_text}\n` : "");

  return callTool<SharedWorksheetReview>(
    "You review early-childhood activities for copyright infringement and personal/identifying information before they're shared into a cross-service community library for an Australian childcare app. Be reasonably strict — err toward flagging anything ambiguous rather than letting it through, since this is shown to strangers at other centres.",
    userPrompt,
    makeReviewSharedWorksheetTool(),
    1024,
  );
}

function buildSystemPrompt(outcomes: EylfOutcome[]): string {
  const taxonomy = outcomes
    .map((o) => `${o.code} (Outcome ${o.outcome_number}: ${o.outcome_title}) — ${o.sub_outcome_text}`)
    .join("\n");

  return `You are an assistant for early childhood educators in Australia. You suggest fun, play-based activities that don't feel like forced lessons, following a "do, then reflect" approach. Every activity must be tagged with one or more EYLF (Early Years Learning Framework) sub-outcome codes, chosen ONLY from this exact list:

${taxonomy}

Never invent a code that isn't in this list. Keep activities playful, safe, age-appropriate, and achievable with ordinary classroom/home resources.

When additional needs/constraints are given (physical, emotional, disability, neurodiversity, family, environmental, or legal), adapt the activity practically and respectfully — focus on concrete accommodations (e.g. seated/standing alternatives, quieter sensory options, simpler instructions, alternative materials) rather than discussing or diagnosing the need itself. Take the educator's description at face value without speculating beyond what's stated.

PRIVACY: Never include or repeat any child's name, date of birth, or any personal identifier in your response. Refer to any child only as "the child" or "children". This is a child safety requirement.`;
}

function buildUserPrompt(input: GenerationInput, count: number): string {
  const lines: string[] = [];

  if (input.surpriseMe) {
    lines.push(
      "The educator wants to be surprised — be creative and vary the mix, but still respect any constraints given below.",
    );
  }

  if (input.materials && input.materials.length > 0) {
    lines.push(
      `Materials on hand: ${input.materials.join(", ")}. Every activity MUST primarily use these materials — do not propose an activity that ignores them.`,
    );
  }
  if (input.timeMinutes) {
    lines.push(`Time available: about ${input.timeMinutes} minutes.`);
  }
  if (input.groupSize) {
    lines.push(`Group size: ${input.groupSize.replace("_", " ")}.`);
  }
  if (input.energyLevel) {
    lines.push(`Desired energy/regulation level: ${input.energyLevel}.`);
  }
  if (input.targetAgeBracket) {
    lines.push(`Target age bracket: ${input.targetAgeBracket}. Every activity's age_range MUST reflect this bracket.`);
  }
  if (input.targetMilestone) {
    lines.push(
      `Target developmental milestone to build towards: "${input.targetMilestone}". Design at least one activity that genuinely supports practising or progressing this specific skill — this is a general developmental guide, not a diagnostic target, so keep it playful rather than drill-like.`,
    );
  }
  if (input.targetOutcomeCodes && input.targetOutcomeCodes.length > 0) {
    lines.push(`Target these EYLF outcome codes specifically: ${input.targetOutcomeCodes.join(", ")}.`);
  }
  if (input.teachingPurpose) {
    lines.push(
      `Teaching purpose / subject the educator wants covered: "${input.teachingPurpose}". Every activity MUST genuinely teach or give real practice at this specific skill or topic, not just gesture at it.`,
    );
  }
  if (input.childInterest) {
    lines.push(`A child's current interest to weave in if relevant: ${input.childInterest}.`);
  }

  if (input.additionalNeeds) {
    lines.push(
      `Additional needs/constraints to accommodate for a child in the group: ${input.additionalNeeds}. Adapt the activity practically (alternative materials, pacing, sensory load, positioning, etc.) so it's genuinely accessible, without making this the activity's whole focus.`,
    );
  }

  if (input.childRecentObservations && input.childRecentObservations.length > 0) {
    const summary = input.childRecentObservations
      .map((o) => {
        const codes = o.eylfCodes.length > 0 ? ` (EYLF ${o.eylfCodes.join(", ")})` : "";
        return `- ${o.observedAt}: ${o.noteText}${codes}`;
      })
      .join("\n");
    lines.push(
      `Recent observations logged about this child, most recent first:\n${summary}\nUse this real history to inform the activity — build on what this child has been doing or vary it meaningfully (e.g. extend a skill that's emerging, target an EYLF outcome not in this recent list, or revisit an interest from a fresh angle) rather than proposing something disconnected from their actual recent experience.`,
    );
  }

  if (input.ideaDescription) {
    lines.unshift(
      `The educator already has a specific activity idea: "${input.ideaDescription}". Your job is to expand this into one fully structured activity — add clear step-by-step instructions, a materials list, reflection prompts, EYLF links, estimated duration, energy level, and group size. Keep the spirit of their idea intact; do not replace it with a different activity.`,
    );
  }

  if (lines.length === 0) {
    lines.push("No specific constraints were given — propose a varied, generally useful set of activities.");
  }

  lines.push(`Propose ${count} activities using the propose_activities tool.`);
  return lines.join("\n");
}

export async function generateActivitySuggestions(
  input: GenerationInput,
  outcomes: EylfOutcome[],
  count = 5,
): Promise<RawActivitySuggestion[]> {
  const result = await callTool<{ activities?: unknown }>(
    buildSystemPrompt(outcomes),
    buildUserPrompt(input, count),
    makeActivitiesTool(count),
    Math.min(8192, Math.max(2048, count * 700)),
  );
  // deepParseJsonStrings (lib/ai/backend.ts) already recovers most of the
  // model's known malformed-JSON shapes, but its own string-parsing branch
  // silently gives up (returns the string unchanged) if that string still
  // isn't valid JSON - seen live as a raw.map is not a function crash three
  // layers downstream in /api/generate. Fail loudly here instead, inside the
  // try/catch every caller already wraps this in, so it surfaces as the
  // existing clean "Failed to generate activities" 502 rather than an
  // uncaught TypeError.
  if (!Array.isArray(result?.activities)) {
    console.error("generateActivitySuggestions: model response did not resolve to an activities array", result);
    throw new Error("Model did not return a valid activities array");
  }
  return applyTemplateClassifications(result.activities as RawActivitySuggestion[]);
}

// =========================================
// Risk assessment generation
// =========================================
// Standard Australian WHS-style 5x5 risk matrix (likelihood x consequence).
// We never trust the model's own risk rating — it's computed deterministically
// here, the same guardrail philosophy as validating EYLF codes against the
// seeded taxonomy: anything that could be relied on for compliance documentation
// gets checked in code, not taken on faith from the model's output.
const LIKELIHOOD_ORDER: RiskLikelihood[] = ["rare", "unlikely", "possible", "likely", "almost_certain"];
const CONSEQUENCE_ORDER: RiskConsequence[] = ["insignificant", "minor", "moderate", "significant", "major"];

// rows = likelihood index (0-4), cols = consequence index (0-4)
const RISK_MATRIX: RiskRating[][] = [
  ["low", "low", "low", "medium", "medium"], // rare
  ["low", "low", "medium", "medium", "high"], // unlikely
  ["low", "medium", "medium", "high", "high"], // possible
  ["medium", "medium", "high", "high", "extreme"], // likely
  ["medium", "high", "high", "extreme", "extreme"], // almost_certain
];

export function computeRiskRating(likelihood: RiskLikelihood, consequence: RiskConsequence): RiskRating {
  const row = LIKELIHOOD_ORDER.indexOf(likelihood);
  const col = CONSEQUENCE_ORDER.indexOf(consequence);
  return RISK_MATRIX[row]?.[col] ?? "medium";
}

export interface RawHazard {
  hazard: string;
  who_could_be_harmed: string;
  likelihood: RiskLikelihood;
  consequence: RiskConsequence;
  control_measures: string[];
}

export interface RawRiskAssessment {
  context_notes?: string;
  hazards: RawHazard[];
  involves_excursion: boolean;
  involves_sleep_rest: boolean;
  involves_water: boolean;
}

const PROPOSE_RISK_ASSESSMENT_TOOL: Anthropic.Tool = {
  name: "propose_risk_assessment",
  description:
    "Propose a baseline risk assessment for an early childhood activity, identifying realistic hazards and control measures following standard Australian WHS risk-management practice.",
  input_schema: {
    type: "object",
    properties: {
      context_notes: {
        type: "string",
        description: "Short note on the assumed setting, e.g. 'Indoor, small group, ages 2-3'.",
      },
      hazards: {
        type: "array",
        minItems: 2,
        maxItems: 8,
        items: {
          type: "object",
          required: ["hazard", "who_could_be_harmed", "likelihood", "consequence", "control_measures"],
          properties: {
            hazard: { type: "string", description: "A specific, concrete hazard arising from this activity's materials, steps, or setting." },
            who_could_be_harmed: { type: "string", description: "e.g. 'Children in the group', 'Educator', 'Children with allergies'." },
            likelihood: { type: "string", enum: LIKELIHOOD_ORDER },
            consequence: { type: "string", enum: CONSEQUENCE_ORDER },
            control_measures: {
              type: "array",
              items: { type: "string" },
              description: "Concrete control measures, preferring elimination/substitution/isolation over administrative controls or PPE where realistic, per the WHS hierarchy of controls.",
            },
          },
        },
      },
      involves_excursion: {
        type: "boolean",
        description: "True if this activity would normally involve leaving the service premises.",
      },
      involves_sleep_rest: {
        type: "boolean",
        description: "True if this activity involves children sleeping or resting.",
      },
      involves_water: {
        type: "boolean",
        description: "True if this activity involves water play, swimming, or other water-based risk.",
      },
    },
    required: ["hazards", "involves_excursion", "involves_sleep_rest", "involves_water"],
  },
};

const RISK_ASSESSMENT_SYSTEM_PROMPT = `You are an assistant helping Australian early childhood educators draft a BASELINE risk assessment for a specific activity, to be reviewed and added to by qualified staff before being relied on.

Follow standard Australian WHS risk-management practice: identify specific, realistic hazards (not generic boilerplate) arising from this activity's actual materials, steps, age range, and setting — consider physical hazards (choking, sharp edges, slips/trips, falls), chemical/allergen hazards (paints, food-based materials, allergens), supervision/ratio hazards (energetic or whole-group activities), and hygiene/infection hazards where relevant. For each hazard, rate likelihood and consequence honestly (most ordinary classroom hazards should NOT be rated as likely+major — reserve high ratings for genuinely serious risks), and give concrete control measures, preferring elimination/substitution/isolation of the hazard over administrative controls or PPE where realistic (the WHS hierarchy of controls).

Also flag whether this activity, by its nature, would involve an excursion (leaving the premises), sleep/rest, or water — these each require their own SEPARATE mandatory risk assessment under the Education and Care Services National Regulations (excursions: regs 100-103; sleep/rest; emergencies) that this baseline does not replace.`;

function buildRiskAssessmentUserPrompt(activity: GeneratedActivity): string {
  const lines: string[] = [
    `Activity: ${activity.title}`,
    `Summary: ${activity.summary}`,
  ];
  if (activity.steps.length > 0) lines.push(`Steps: ${activity.steps.join(" | ")}`);
  if (activity.materials_used.length > 0) lines.push(`Materials used: ${activity.materials_used.join(", ")}`);
  if (activity.age_range) lines.push(`Age range: ${activity.age_range}`);
  if (activity.group_size_fit) lines.push(`Group size: ${activity.group_size_fit.replace("_", " ")}`);
  if (activity.energy_level) lines.push(`Energy level: ${activity.energy_level}`);
  lines.push("Propose a baseline risk assessment using the propose_risk_assessment tool.");
  return lines.join("\n");
}

export async function generateRiskAssessment(activity: GeneratedActivity): Promise<RawRiskAssessment> {
  return callTool<RawRiskAssessment>(
    RISK_ASSESSMENT_SYSTEM_PROMPT,
    buildRiskAssessmentUserPrompt(activity),
    PROPOSE_RISK_ASSESSMENT_TOOL,
    2048,
  );
}

/** Attaches a deterministically-computed risk rating to each raw hazard.
 * Accepts `unknown` (not `RawHazard[]`) because this is a compliance
 * document (Risk Assessments / Safe Work Procedures) fed straight from the
 * AI's tool-call response, which isn't a hard type guarantee - a
 * non-array `hazards` field used to crash both callers' routes unguarded. */
export function scoreHazards(hazards: unknown): Hazard[] {
  if (!Array.isArray(hazards)) {
    console.error("scoreHazards: model response did not resolve to an array", hazards);
    return [];
  }
  return (hazards as RawHazard[])
    .filter((h) => h && LIKELIHOOD_ORDER.includes(h.likelihood) && CONSEQUENCE_ORDER.includes(h.consequence))
    .map((h) => ({
      hazard: h.hazard,
      who_could_be_harmed: h.who_could_be_harmed,
      likelihood: h.likelihood,
      consequence: h.consequence,
      risk_rating: computeRiskRating(h.likelihood, h.consequence),
      control_measures: Array.isArray(h.control_measures) ? h.control_measures : [],
    }));
}

/** Shared single-tool-call helper used by every generator in this file. Routes through
 * AI_BACKEND (proxy for $0 local dev/testing, api for production/real users) - see
 * src/lib/ai/backend.ts. */
async function callTool<T>(system: string, userPrompt: string, tool: Anthropic.Tool, maxTokens = 4096): Promise<T> {
  return runToolCall<T>({
    model: MODEL,
    system,
    messages: [{ role: "user", content: userPrompt }],
    tool,
    maxTokens,
  });
}

// A forced tool call's response is usually schema-shaped but never a hard
// type guarantee - deepParseJsonStrings (lib/ai/backend.ts) recovers most of
// the model's known malformed-JSON shapes, but its own string-parsing branch
// silently gives up (returns the string unchanged) when that string still
// isn't valid JSON. Every generator below expects a specific field to be an
// array; reading it with a bare `?? []` doesn't catch a wrong-TYPE value
// (only null/undefined), which is exactly what let `raw.map is not a
// function` crash three layers downstream in /api/generate before this was
// found and fixed (2026-08-18 QA pass). Use this everywhere instead so a
// malformed response fails loudly, inside the try/catch every route already
// wraps its generator call in, rather than crashing wherever it's next read.
function asArray<T>(value: unknown, context: string): T[] {
  if (!Array.isArray(value)) {
    console.error(`${context}: model response did not resolve to an array`, value);
    throw new Error(`Model did not return a valid ${context}`);
  }
  return value as T[];
}

// =========================================
// Safe work procedure generation
// =========================================
// NOT a legal "SWMS" (Safe Work Method Statement) - that term specifically
// covers 18 categories of high-risk CONSTRUCTION work under the WHS
// Regulations and doesn't apply to ordinary daycare tasks. This generates a
// safe-procedure baseline for genuinely hazardous routine staff tasks
// (chemical use, manual handling, ladder use, garden tools) instead.

export interface RawSafeWorkProcedure {
  ppe_required: string[];
  steps: string[];
  hazards: RawHazard[];
}

const PROPOSE_SAFE_WORK_PROCEDURE_TOOL: Anthropic.Tool = {
  name: "propose_safe_work_procedure",
  description:
    "Propose a baseline safe work procedure for a hazardous routine staff task in an Australian early childhood service.",
  input_schema: {
    type: "object",
    properties: {
      ppe_required: {
        type: "array",
        items: { type: "string" },
        description: "Personal protective equipment needed, if any (e.g. 'disposable gloves', 'closed shoes'). Empty array if none.",
      },
      steps: {
        type: "array",
        items: { type: "string" },
        description: "Ordered, concrete steps to carry out the task safely, from setup through to clean-up/storage.",
      },
      hazards: {
        type: "array",
        minItems: 1,
        maxItems: 8,
        items: {
          type: "object",
          required: ["hazard", "who_could_be_harmed", "likelihood", "consequence", "control_measures"],
          properties: {
            hazard: { type: "string" },
            who_could_be_harmed: { type: "string" },
            likelihood: { type: "string", enum: LIKELIHOOD_ORDER },
            consequence: { type: "string", enum: CONSEQUENCE_ORDER },
            control_measures: { type: "array", items: { type: "string" } },
          },
        },
      },
    },
    required: ["ppe_required", "steps", "hazards"],
  },
};

const SAFE_WORK_PROCEDURE_SYSTEM_PROMPT = `You are an assistant helping Australian early childhood services draft a BASELINE safe work procedure for a hazardous routine staff task (not a child activity) - e.g. using cleaning chemicals, manual handling/lifting, ladder use, garden tool use. This is a starting draft for staff to review and add to, not a finished compliance document.

This is explicitly NOT a "Safe Work Method Statement" (SWMS) in the legal sense - that term applies only to specific high-risk construction work under the WHS Regulations. Do not use the term SWMS anywhere in your output.

Follow standard Australian WHS risk-management practice: identify realistic hazards specific to this exact task, rate likelihood and consequence honestly, and give concrete control measures preferring elimination/substitution/isolation over administrative controls or PPE where realistic (the WHS hierarchy of controls). List any PPE actually needed, and give clear ordered steps for doing the task safely.`;

export async function generateSafeWorkProcedure(
  taskTitle: string,
  taskDescription: string,
): Promise<RawSafeWorkProcedure> {
  const userPrompt = `Task: ${taskTitle}\nDetails: ${taskDescription}\n\nPropose a baseline safe work procedure using the propose_safe_work_procedure tool.`;
  return callTool<RawSafeWorkProcedure>(
    SAFE_WORK_PROCEDURE_SYSTEM_PROMPT,
    userPrompt,
    PROPOSE_SAFE_WORK_PROCEDURE_TOOL,
  );
}

// =========================================
// Policy builder generation
// =========================================
export interface RawPolicy {
  title: string;
  purpose?: string;
  scope?: string;
  procedure_steps: PolicyStep[];
  related_legislation: string[];
  suggested_additions: string[];
}

// The tool-call schema declares related_legislation/suggested_additions as
// string arrays, but a forced tool call isn't a hard type guarantee - a
// missing/wrong-shaped field here used to crash the whole page client-side
// (relatedLegislation.join is not a function) or a raw DB not-null violation
// on save (null title). Centralized here so every caller of
// generatePolicy/regeneratePolicyFromReview gets the same safety net.
function sanitizeRawPolicy(raw: RawPolicy, fallbackTitle: string): RawPolicy {
  const asStringArray = (v: unknown): string[] =>
    Array.isArray(v)
      ? v.filter((s): s is string => typeof s === "string" && s.trim().length > 0)
      : typeof v === "string" && v.trim()
        ? [v.trim()]
        : [];

  return {
    title: typeof raw.title === "string" && raw.title.trim() ? raw.title.trim() : fallbackTitle,
    purpose: raw.purpose,
    scope: raw.scope,
    procedure_steps: Array.isArray(raw.procedure_steps) ? raw.procedure_steps : [],
    related_legislation: asStringArray(raw.related_legislation),
    suggested_additions: asStringArray(raw.suggested_additions),
  };
}

// Shared schema for one structural unit of a policy's procedure section -
// lets the AI (and the eventual Word export / on-screen view) tell a section
// heading apart from an ordinary paragraph or a bullet list item, instead of
// flattening everything into one undifferentiated numbered list.
const POLICY_STEP_SCHEMA = {
  type: "object" as const,
  required: ["type", "level", "text"],
  properties: {
    type: {
      type: "string" as const,
      enum: ["heading", "list_item", "paragraph"],
      description: "'heading' for a section title, 'list_item' for a bullet/numbered list entry, 'paragraph' for ordinary prose.",
    },
    level: {
      type: "integer" as const,
      description: "0 for a top-level heading/list item/paragraph; 1 for a nested sub-heading or sub-bullet.",
    },
    text: {
      type: "string" as const,
      description:
        "The step's text, with no markdown/formatting syntax. Do NOT prefix it with a number, letter, or bullet character (e.g. '1.', '3.2', '(a)', '-') - numbering and bullets are applied automatically when the document is rendered, based on 'type' and 'level'. Write only the clause's own words.",
    },
  },
};

const PROPOSE_POLICY_TOOL: Anthropic.Tool = {
  name: "propose_policy",
  description:
    "Draft a policy and procedure document for an Australian education and care service, based on the educator's description of their service's situation and approach.",
  input_schema: {
    type: "object",
    required: ["title", "procedure_steps", "related_legislation", "suggested_additions"],
    properties: {
      title: { type: "string", description: "A clear policy title, e.g. 'Incident, Injury, Trauma and Illness Policy'." },
      purpose: { type: "string", description: "Why this policy exists, in plain language." },
      scope: { type: "string", description: "Who and what this policy applies to." },
      procedure_steps: {
        type: "array",
        items: POLICY_STEP_SCHEMA,
        description: "Concrete, ordered procedure content reflecting what the educator described, written as policy clauses. Use 'heading' entries to break the procedure into named sections (e.g. 'Minor Injuries', 'Serious Injuries', 'Notifications') the way a real policy document would, with 'list_item'/'paragraph' entries underneath each.",
      },
      related_legislation: {
        type: "array",
        items: { type: "string" },
        description: "Relevant National Law/Regulations sections or NQS quality areas this policy relates to, where genuinely applicable - do not invent specific regulation numbers you are not confident about; describe the general area instead if unsure.",
      },
      suggested_additions: {
        type: "array",
        items: { type: "string" },
        description: "Specific things the educator's description did NOT cover that a complete policy in this category would normally need to address, or reasonable alternative approaches worth considering. Be concrete, not generic.",
      },
    },
  },
};

const POLICY_SYSTEM_PROMPT = `You are an assistant helping an Australian early childhood education and care service draft a BASELINE policy and procedure document, to be reviewed, customised, and approved by the service's approved provider/nominated supervisor before adoption - this is a starting draft, not a finished, legally-sufficient policy.

Write the policy's purpose, scope, and procedure steps based specifically on what the educator describes about their own service's situation and approach - do not write generic boilerplate that ignores their input. Structure the procedure section the way a real policy reads: break it into named sections using 'heading' steps (e.g. "Minor Injuries", "Serious Injuries", "Notifications"), with 'list_item'/'paragraph' steps underneath each - do not produce one flat list of steps with no section structure. Reference relevant National Law/Regulations areas only where you are genuinely confident they apply; if unsure of an exact regulation number, describe the general requirement area instead of inventing a citation.

Separately, and just as importantly: identify specific things the educator's description left out that a complete policy in this category would normally need to cover, and note any reasonable alternative approaches worth their consideration. This gap-check is as valuable as the draft itself - be concrete and specific to what's missing, not generic advice.

PRIVACY: policies and procedures must stay generic. Never include a real child's name or a specific real incident involving one in your output — refer to them generically (e.g. "a child") and flag it under suggested_additions if the input described one.`;

export async function generatePolicy(category: string, userInput: string): Promise<RawPolicy> {
  const userPrompt = `Policy category: ${category}\n\nThe educator's description of their service's situation/approach:\n${userInput}\n\nDraft the policy using the propose_policy tool.`;
  const raw = await callTool<RawPolicy>(POLICY_SYSTEM_PROMPT, userPrompt, PROPOSE_POLICY_TOOL);
  return sanitizeRawPolicy(raw, `${category} Policy`);
}

// Reworks an existing uploaded document (already run through the document
// reviewer) into a complete revised draft, folding in the gaps that review
// found plus whatever the educator asks to add/amend.
//
// Rather than asking the model to retype the whole document (slow, expensive,
// and no more than a promise of fidelity), the original text is split into
// numbered, TYPED blocks (heading/list_item/paragraph - see splitIntoBlocks)
// and the model returns a PATCH: for procedure_steps, each entry is either a
// block number ("reuse this verbatim, unchanged - including its original
// type/level") or a new step object ("this is new/modified content, with its
// own type/level"). Unchanged content is copied byte-for-byte (and
// type/level-for-type/level) in code, not regenerated - output size scales
// with the size of the edit, not the size of the document, which keeps this
// fast and cheap even on a genuinely long policy and gives a structural
// fidelity guarantee (both wording AND how it looked) instead of a
// prompt-only one.
const REVISE_POLICY_SYSTEM_PROMPT = `You are editing an Australian early childhood education and care service's EXISTING policy/procedure document, already reviewed for gaps against NQS/EYLF/WHS standards. The original document has been split into numbered, typed blocks below - this includes EVERYTHING in the document (title, purpose paragraph, scope paragraph, section headings, legislation list, as well as the actual procedure/step content), not just the procedure section. Each block is shown as "[N] (type, level L) text" where type is heading/list_item/paragraph. This is a starting draft, not a finished, legally-sufficient policy; it must still be reviewed, customised, and approved by the service's approved provider/nominated supervisor before adoption.

Produce procedure_steps as an ORDERED LIST containing ONLY the actual procedure/step content - never a block that is just the document's title, a section heading on its own (e.g. "Procedure", "Purpose"), or the purpose/scope paragraphs (those go in the separate purpose/scope fields instead) or the legislation list (that goes in related_legislation instead). Each entry in procedure_steps is EITHER:
- an integer referencing one of the numbered blocks, meaning "reuse this block exactly, unchanged - same text, same type, same level" - use this for every procedure-step block whose substance doesn't need to change, even if you could phrase it better or differently. Do not spend output retyping a block as an object if an unmodified integer reference would do.
- a step object {type, level, text}, ONLY for a procedure step that is genuinely new or whose substance is actually changing. When adding a genuinely new clause, give it its own "heading" step (a short section title) followed by one or more "paragraph"/"list_item" steps for its body - match the surrounding document's structure rather than appending a single unstructured paragraph.

Treat every procedure-step block as correct and worth keeping via its number unless it is one of the specific things you're changing per the gaps/amendments below. Only change, add, or remove the specific content needed to close the identified gaps and apply the educator's amendment instructions - everything else should be a number, not a retyped object. If you find yourself writing more than a handful of new step objects, stop and reconsider: you are very likely retyping content that should have been a number instead.

Every new/changed step object's text must read as if the ORIGINAL author of this specific document wrote it - match its vocabulary, sentence length, formality, and phrasing conventions (e.g. "educators must" vs "staff should", terminology it already uses for the service/children/families), not generic policy boilerplate. Look at the wording of nearby numbered blocks for cues before writing new text.

If an amendment instruction conflicts with a genuine regulatory requirement, follow the regulatory requirement and note the conflict in suggested_additions rather than silently dropping either one.

Reference relevant National Law/Regulations areas only where you are genuinely confident they apply; if unsure of an exact regulation number, describe the general requirement area instead of inventing a citation.

PRIVACY (overrides "reuse via number" above): policies and procedures must stay generic. If a block names a real child, or describes a specific real incident involving one, do NOT reference that block by number - instead include it as a new step object with that part rewritten generically (e.g. "a child", "an educator"), and note it under suggested_additions so staff know to double-check the source document too.`;

const PROPOSE_POLICY_PATCH_TOOL: Anthropic.Tool = {
  name: "propose_policy_patch",
  description: "Produce a revised policy as a patch against the original document's numbered blocks, for an Australian education and care service.",
  input_schema: {
    type: "object",
    required: ["title", "procedure_steps", "related_legislation", "suggested_additions"],
    properties: {
      title: { type: "string", description: "A clear policy title, e.g. 'Incident, Injury, Trauma and Illness Policy'." },
      purpose: { type: "string", description: "Why this policy exists, in plain language." },
      scope: { type: "string", description: "Who and what this policy applies to." },
      procedure_steps: {
        type: "array",
        items: {
          anyOf: [
            { type: "integer", description: "Index of an original numbered block to reuse verbatim, unchanged (text, type, and level)." },
            POLICY_STEP_SCHEMA,
          ],
        },
        description: "The complete ordered list of procedure steps for the revised policy, mixing block-number references (unchanged content) and new step objects (new/modified content).",
      },
      related_legislation: { type: "array", items: { type: "string" } },
      suggested_additions: {
        type: "array",
        items: { type: "string" },
        description: "Specific things the educator's amendment instructions did NOT cover that this policy would still benefit from, or reasonable alternatives worth considering. Be concrete, not generic.",
      },
    },
  },
};

interface RawPolicyPatch {
  title: string;
  purpose?: string;
  scope?: string;
  procedure_steps: (number | PolicyStep)[];
  related_legislation: string[];
  suggested_additions: string[];
}

export interface PriorDocumentReview {
  documentTypeDetected: string;
  gaps: string[];
  suggestions: string[];
  nqsAlignment: string[];
}

export async function regeneratePolicyFromReview(
  category: string,
  documentText: string,
  priorReview: PriorDocumentReview,
  amendmentNotes: string,
  onlyMyChanges = false,
): Promise<RawPolicy> {
  const blocks = splitIntoBlocks(documentText);
  const numberedBlocks = blocks
    .map((b, i) => `[${i + 1}] (${b.type}${b.level > 0 ? `, level ${b.level}` : ""}) ${b.text}`)
    .join("\n\n");

  const onlyModeText =
    "MODE: ONLY THE EDUCATOR'S CHANGES. Do NOT address review gaps or make any other improvement. Every procedure block that the instructions below don't touch MUST be a number reference. Keep the title, purpose and scope exactly as written in the document unless the instructions ask to change them (copy them word for word). Put anything else you'd recommend in suggested_additions instead of changing the policy.";
  const gapsText = `Gaps previously identified in this document:
${priorReview.gaps.length > 0 ? priorReview.gaps.map((g) => `- ${g}`).join("\n") : "(none)"}

Suggestions previously given for this document:
${priorReview.suggestions.length > 0 ? priorReview.suggestions.map((s) => `- ${s}`).join("\n") : "(none)"}`;

  const userPrompt = `Policy category: ${category}
Document type previously detected: ${priorReview.documentTypeDetected}

--- ORIGINAL DOCUMENT, NUMBERED BLOCKS ---
${numberedBlocks}
--- END NUMBERED BLOCKS ---

${onlyMyChanges ? onlyModeText : gapsText}

What the educator wants added or amended:
${amendmentNotes || "(no specific amendments requested — just address the gaps above)"}

Produce the revised policy using the propose_policy_patch tool. Remember: reference unchanged blocks by number, only write a new step object for what's actually new or changed.`;

  // The numbered-block patch still needs real headroom: a document with a
  // handful of large prose blocks (rather than many short ones) gets little
  // benefit from block-number references, and several substantive amendments
  // (e.g. a genuinely new clause) still have to be written out in full.
  // 20000 is the highest value the Anthropic SDK allows on a non-streaming
  // call before it demands streaming mode; pairs with maxDuration=60 on the
  // regenerate route.
  const patch = await callTool<RawPolicyPatch>(REVISE_POLICY_SYSTEM_PROMPT, userPrompt, PROPOSE_POLICY_PATCH_TOOL, 20000);

  return sanitizeRawPolicy(
    {
      title: patch.title,
      purpose: patch.purpose,
      scope: patch.scope,
      procedure_steps: Array.isArray(patch.procedure_steps)
        ? patch.procedure_steps
            .map((item) => (typeof item === "number" ? blocks[item - 1] : item))
            .filter((step): step is PolicyStep => Boolean(step && step.text.length > 0))
        : [],
      related_legislation: patch.related_legislation,
      suggested_additions: patch.suggested_additions,
    },
    `${category} Policy`,
  );
}

// =========================================
// General form template generation (permission slips, consent forms, and
// other miscellaneous templates whose wording genuinely varies by service
// - NOT used for enrolment or incident records, which have specific
// mandatory fields fixed by the National Regulations and get dedicated
// structured forms instead).
// =========================================
export interface RawFormTemplate {
  title: string;
  purpose?: string;
  fields_to_complete: string[];
  body_text?: string;
  requires_signature: boolean;
  suggested_additions: string[];
}

const PROPOSE_FORM_TEMPLATE_TOOL: Anthropic.Tool = {
  name: "propose_form_template",
  description: "Draft a form/template document for an Australian education and care service, based on the educator's description of what it's for.",
  input_schema: {
    type: "object",
    required: ["title", "fields_to_complete", "requires_signature", "suggested_additions"],
    properties: {
      title: { type: "string", description: "A clear form title, e.g. 'Excursion Permission Slip — Botanic Gardens Visit'." },
      purpose: { type: "string", description: "One or two sentences on what this form is for and why families/staff are being asked to complete it." },
      fields_to_complete: {
        type: "array",
        items: { type: "string" },
        description: "Plain list of blanks/fields the person filling this out needs to provide, e.g. 'Child's full name', 'Date of excursion', 'Emergency contact phone number'.",
      },
      body_text: { type: "string", description: "Any explanatory or consent wording that should appear on the form (e.g. what is being consented to), written in plain language." },
      requires_signature: { type: "boolean", description: "Whether this form needs a signature block (true for permission slips/consent forms, often false for an informational notice)." },
      suggested_additions: {
        type: "array",
        items: { type: "string" },
        description: "Specific things the educator's description did NOT cover that a complete form of this kind would normally need to address. Be concrete, not generic.",
      },
    },
  },
};

const FORM_TEMPLATE_SYSTEM_PROMPT = `You are an assistant helping an Australian early childhood education and care service draft a BASELINE form or template - permission slips, consent forms, and other one-off notices - to be reviewed and customised by the service before use. This is a starting draft, not a finished legal document.

Write the form's purpose, the fields it needs filled in, and any consent/explanatory wording based specifically on what the educator describes - do not write generic boilerplate that ignores their input.

Separately, identify specific things the educator's description left out that a complete form of this kind would normally need to cover (e.g. an excursion permission slip normally needs transport method and a medical-emergency consent line even if the educator didn't mention them) - be concrete and specific to what's missing, not generic advice.`;

export async function generateFormTemplate(category: string, userInput: string): Promise<RawFormTemplate> {
  const userPrompt = `Form category: ${category}\n\nThe educator's description of what this form is for:\n${userInput}\n\nDraft the form using the propose_form_template tool.`;
  return callTool<RawFormTemplate>(FORM_TEMPLATE_SYSTEM_PROMPT, userPrompt, PROPOSE_FORM_TEMPLATE_TOOL);
}

// =========================================
// Child-friendly recipe generation
// =========================================
export interface RawRecipe {
  title: string;
  description?: string;
  ingredients: string[];
  steps: string[];
  prep_time_minutes?: number;
  servings?: number;
  age_range?: string;
  dietary_tags: string[];
  allergens_present: string[];
  choking_hazard_notes?: string;
}

const PROPOSE_RECIPES_TOOL: Anthropic.Tool = {
  name: "propose_recipes",
  description: "Propose child-friendly recipes for an Australian early childhood education and care service.",
  input_schema: {
    type: "object",
    required: ["recipes"],
    properties: {
      recipes: {
        type: "array",
        items: {
          type: "object",
          required: ["title", "ingredients", "steps", "dietary_tags", "allergens_present"],
          properties: {
            title: { type: "string" },
            description: { type: "string", description: "One sentence on what makes this suitable for the setting described." },
            ingredients: { type: "array", items: { type: "string" } },
            steps: { type: "array", items: { type: "string" } },
            prep_time_minutes: { type: "integer" },
            servings: { type: "integer", description: "Number of child-sized servings." },
            age_range: { type: "string", description: "e.g. '2-3 years', 'toddlers and up'." },
            dietary_tags: { type: "array", items: { type: "string" }, description: "e.g. 'vegetarian', 'dairy-free', 'no added sugar'." },
            allergens_present: {
              type: "array",
              items: { type: "string" },
              description: "Common allergens genuinely present in this recipe as written (e.g. 'egg', 'dairy', 'tree nuts', 'gluten'). Empty array if none of the common allergens apply.",
            },
            choking_hazard_notes: {
              type: "string",
              description: "Any choking-hazard modifications needed for younger children (e.g. 'quarter grapes lengthwise for under-3s; avoid for children not yet eating modified-texture foods'), or omit if not applicable.",
            },
          },
        },
      },
    },
  },
};

const RECIPE_SYSTEM_PROMPT = `You are an assistant helping an Australian early childhood education and care service plan child-friendly recipes for snacks, meals, or cooking activities with children.

Safety comes first, ahead of variety or novelty:
- Actively avoid or modify known choking hazards for young children (whole grapes, whole nuts, popcorn, hard raw vegetable chunks, large chunks of meat/cheese, etc.) - if a recipe includes something like this, explicitly note the modification needed (e.g. quartering grapes) in choking_hazard_notes, don't just silently include the hazard.
- Always list allergens genuinely present in allergens_present (egg, dairy, tree nuts, peanuts, gluten, soy, sesame, shellfish, fish - whatever genuinely applies), even if not asked. Never omit a present allergen to make a recipe seem more accommodating than it is.
- When child-specific restrictions are given (e.g. "Emma: no dairy; Liam: peanut allergy"): strongly prefer recipes that are safe for ALL children without modification. If a recipe cannot avoid every restriction, include a clear substitution note in the steps or description — e.g. "For Emma (dairy-free): replace butter with coconut oil" — so the educator can prepare one safe version per affected child with minimal extra effort. Never suggest a recipe where an allergen cannot be easily substituted.
- If a restriction includes "ANAPHYLAXIS RISK", treat that allergen as an absolute exclusion — the recipe must not contain it at all, with no substitution path.
- If ingredients on hand are given, prefer using them, but you may suggest reasonable common pantry additions if the dish genuinely needs them.

This is a draft for the educator's own judgement, not a substitute for checking each child's actual enrolment/allergy record before serving.`;

export async function generateRecipes(
  userInput: string,
  ingredientsOnHand?: string[],
  avoidAllergensOrRestrictions?: string,
  servings?: number,
  count = 5,
): Promise<RawRecipe[]> {
  const lines = [`The educator's request:\n${userInput}`];
  if (ingredientsOnHand && ingredientsOnHand.length > 0) {
    lines.push(`Ingredients/pantry items on hand: ${ingredientsOnHand.join(", ")}.`);
  }
  if (avoidAllergensOrRestrictions) {
    lines.push(`Dietary restrictions for children eating today: ${avoidAllergensOrRestrictions}. Prefer recipes safe for all; where not possible, provide clear per-child substitutions.`);
  }
  if (servings) {
    lines.push(`Number of child-sized servings needed: ${servings}.`);
  }
  lines.push(`Propose ${count} recipes using the propose_recipes tool.`);

  const maxTokens = Math.min(8192, Math.max(2048, count * 700));
  const result = await callTool<{ recipes?: unknown }>(RECIPE_SYSTEM_PROMPT, lines.join("\n\n"), PROPOSE_RECIPES_TOOL, maxTokens);
  return asArray<RawRecipe>(result.recipes ?? [], "recipes");
}

// =========================================
// Cultural/national days generation
// =========================================
export interface RawCulturalDay {
  name: string;
  date: string;
  origin: string;
  note: string;
  confidence: "high" | "approximate";
}

const PROPOSE_CULTURAL_DAYS_TOOL: Anthropic.Tool = {
  name: "propose_cultural_days",
  description: "List cultural festivities, national days, and significant observances falling within a date range, for an Australian early childhood program.",
  input_schema: {
    type: "object",
    required: ["days"],
    properties: {
      days: {
        type: "array",
        items: {
          type: "object",
          required: ["name", "date", "origin", "note", "confidence"],
          properties: {
            name: { type: "string", description: "e.g. 'Diwali', 'Harmony Day', 'NAIDOC Week'." },
            date: { type: "string", description: "YYYY-MM-DD, within the requested range." },
            origin: { type: "string", description: "Country or culture of origin, e.g. 'India', 'Australia (First Nations)', 'Vietnam'." },
            note: { type: "string", description: "One sentence on what it is and a simple, respectful way young children could acknowledge it." },
            confidence: {
              type: "string",
              enum: ["high", "approximate"],
              description: "'high' for fixed-calendar-date observances you're confident about; 'approximate' for lunar/lunisolar or moveable-feast dates (Diwali, Lunar New Year, Eid, Easter, etc.) that shift yearly and need the educator to verify the exact current-year date.",
            },
          },
        },
      },
    },
  },
};

const CULTURAL_DAYS_SYSTEM_PROMPT = `You help Australian early childhood educators build culturally inclusive programs, in the spirit of EYLF Outcome 2: children responding to diversity with respect.

List genuine cultural festivities, national days, and significant observances that fall within the given date range. Favour a mix of three tiers: (1) Australian national days (Harmony Day, NAIDOC Week, Reconciliation Week, ANZAC Day, National Sorry Day, etc.), (2) Australian state/territory-specific observances when genuinely relevant (e.g. a state-specific public holiday or commemorative day — note which state(s) it applies to in the origin field, e.g. "Australia (Victoria)"), and (3) genuinely diverse international cultural/religious observances reflecting different countries of origin (e.g. Diwali, Lunar New Year, Eid al-Fitr, Hanukkah, Vesak, etc. when in range) - this is a planning aid for real diversity, not just a token gesture, so include observances beyond the most obvious ones when genuinely relevant to the date range.

Be honest about date certainty: mark fixed-calendar-date observances as "high" confidence, and mark anything based on a lunar/lunisolar calendar or a moveable feast as "approximate" - these shift every year and you are not a live calendar, so the educator must verify the exact current-year date before relying on it. Do not invent a day that doesn't genuinely fall in or near this range. It's fine to return an empty list if nothing relevant falls in range.`;

export async function generateCulturalDays(startDate: string, endDate: string): Promise<RawCulturalDay[]> {
  const userPrompt = `Date range: ${startDate} to ${endDate}.\n\nList relevant cultural/national days using the propose_cultural_days tool.`;
  const result = await callTool<{ days?: unknown }>(
    CULTURAL_DAYS_SYSTEM_PROMPT,
    userPrompt,
    PROPOSE_CULTURAL_DAYS_TOOL,
  );
  return asArray<RawCulturalDay>(result.days ?? [], "cultural days");
}

// =========================================
// Program planner generation
// =========================================
export interface RawProgramEntry {
  day_date: string;
  title: string;
  notes?: string;
  eylf_codes: string[];
  reused_activity_title?: string | null;
  block_key?: string | null;
}

function buildProposeProgramTool(blockKeys: string[]): Anthropic.Tool {
  return {
    name: "propose_program",
    description: "Draft a fun, inclusive educational program of learning experiences across a date range, linked to EYLF outcomes.",
    input_schema: {
      type: "object",
      required: ["entries"],
      properties: {
        entries: {
          type: "array",
          items: {
            type: "object",
            required: ["day_date", "title", "eylf_codes", "block_key"],
            properties: {
              day_date: { type: "string", description: "YYYY-MM-DD, within the program's date range." },
              title: { type: "string" },
              notes: { type: "string", description: "Brief practical note - what to do, or how it ties to a cultural day if relevant." },
              eylf_codes: { type: "array", items: { type: "string" }, description: "EYLF sub-outcome codes this entry targets, from the provided taxonomy only." },
              reused_activity_title: {
                type: "string",
                description: "If this entry reuses one of the educator's existing saved activities, its EXACT title as given. Omit/null if this is a new suggestion.",
              },
              block_key: {
                type: "string",
                enum: blockKeys,
                description: "Which block of the day this entry belongs to, from the given list of blocks. Every entry must be assigned to exactly one block.",
              },
            },
          },
        },
      },
    },
  };
}

function buildProgramSystemPrompt(outcomes: EylfOutcome[]): string {
  const taxonomy = outcomes.map((o) => `${o.code} — ${o.sub_outcome_text}`).join("\n");
  return `You help Australian early childhood educators write a fun, inclusive learning program as quickly as possible, so they can spend less time on paperwork and more time with the children. Every entry must use EYLF sub-outcome codes ONLY from this list:

${taxonomy}

Never invent a code outside this list. Prefer reusing the educator's existing saved activities (listed below) where they genuinely fit a day/outcome well — that's less prep work for them — rather than always inventing something new. When you do reuse one, set reused_activity_title to its EXACT title as given; do not paraphrase it. Spread coverage across the outcomes that need it most (also listed below) rather than repeating the same one or two outcomes every day. Where a cultural/national day genuinely falls on or near one of the program's dates, consider weaving in a simple, age-appropriate, respectful entry for it — but don't force one in if nothing fits naturally.

The educator's day is divided into fixed blocks of the day (routine segments) which are given to you in order below. Every weekday in range needs one entry for EVERY block, so the finished program has no empty gaps in the daily routine. For curriculum-style blocks (free play, group time, indoor/outdoor play) write a genuine learning experience with real EYLF links. For care-routine blocks (meals, rest, home time) it's fine for the entry to be a short, practical routine note rather than a full activity — e.g. "Lunch" with notes about what's happening or a simple tied-in idea (a mindful eating moment, a cultural-day connection). Only include eylf_codes that genuinely apply (Outcome 3 health/wellbeing often fits meal/rest/transition entries) — leave eylf_codes as an empty array rather than force a code that doesn't really fit. Tag every entry with the block_key it belongs to.`;
}

function buildProgramUserPrompt(
  startDate: string,
  endDate: string,
  blocks: ProgramBlock[],
  outcomeGaps: { code: string; subOutcomeText: string; timesCovered: number }[],
  culturalDays: RawCulturalDay[],
  existingActivities: { title: string; eylfCodes: string[] }[],
  recentlyUsedTitles: string[],
  educatorNotes?: string,
): string {
  const lines: string[] = [`Program date range: ${startDate} to ${endDate}.`];

  lines.push(
    `Blocks of the day, in order (use these exact keys for block_key):\n${blocks.map((b) => `- ${b.key}: ${b.label}`).join("\n")}`,
  );

  if (outcomeGaps.length > 0) {
    lines.push(
      `Outcomes needing attention (least recently/often covered first):\n${outcomeGaps
        .slice(0, 8)
        .map((g) => `- ${g.code} (covered ${g.timesCovered}x recently): ${g.subOutcomeText}`)
        .join("\n")}`,
    );
  }

  if (culturalDays.length > 0) {
    lines.push(
      `Cultural/national days in this range:\n${culturalDays
        .map((d) => `- ${d.date}: ${d.name} (${d.origin})${d.confidence === "approximate" ? " [date approximate]" : ""}`)
        .join("\n")}`,
    );
  }

  if (existingActivities.length > 0) {
    lines.push(
      `Educator's existing saved activities, available to reuse:\n${existingActivities
        .map((a) => `- "${a.title}" (EYLF: ${a.eylfCodes.join(", ") || "none tagged"})`)
        .join("\n")}`,
    );
  }

  if (recentlyUsedTitles.length > 0) {
    lines.push(
      `Used in this centre's last few programs — favor different activities for variety across the week unless there's a good reason to repeat one (e.g. a genuinely weekly routine like a library visit):\n${recentlyUsedTitles
        .map((t) => `- ${t}`)
        .join("\n")}`,
    );
  }

  if (educatorNotes) {
    lines.push(`Educator's guidance for this program: ${educatorNotes}`);
  }

  lines.push(
    "Propose the program entries using the propose_program tool — exactly one entry for every block listed above, for every weekday (Mon–Fri) in the range. Skip weekends entirely.",
  );
  return lines.join("\n\n");
}

export async function generateProgram(
  startDate: string,
  endDate: string,
  blocks: ProgramBlock[],
  outcomes: EylfOutcome[],
  outcomeGaps: { code: string; subOutcomeText: string; timesCovered: number }[],
  culturalDays: RawCulturalDay[],
  existingActivities: { title: string; eylfCodes: string[] }[],
  recentlyUsedTitles: string[],
  educatorNotes?: string,
): Promise<RawProgramEntry[]> {
  // One entry per block per weekday — scale the token budget with the date
  // range so a long program doesn't get its tool call truncated mid-JSON.
  const weekdayCount = eachDateInRange(startDate, endDate).filter(isWeekday).length;
  const expectedEntries = weekdayCount * blocks.length;
  const maxTokens = Math.min(24576, Math.max(4096, expectedEntries * 130));

  const result = await callTool<{ entries?: unknown }>(
    buildProgramSystemPrompt(outcomes),
    buildProgramUserPrompt(startDate, endDate, blocks, outcomeGaps, culturalDays, existingActivities, recentlyUsedTitles, educatorNotes),
    buildProposeProgramTool(blocks.map((b) => b.key)),
    maxTokens,
  );
  return asArray<RawProgramEntry>(result.entries ?? [], "program entries");
}

// =========================================
// Poster/flier copy generation
// =========================================
export interface RawPosterCopy {
  title: string;
  subtitle?: string;
  body_text?: string;
  footer_text?: string;
  image_search_suggestion?: string;
}

const PROPOSE_POSTER_COPY_TOOL: Anthropic.Tool = {
  name: "propose_poster_copy",
  description:
    "Draft the wording for a poster or flier for an Australian early childhood education and care service.",
  input_schema: {
    type: "object",
    required: ["title"],
    properties: {
      title: { type: "string", description: "Short, punchy headline — a handful of words that read well in very large type." },
      subtitle: { type: "string", description: "One supporting line under the headline (e.g. the date/time/place for an event), if useful." },
      body_text: { type: "string", description: "The main message in a few short, warm sentences or lines. Keep it scannable — this is a poster, not a letter." },
      footer_text: { type: "string", description: "A small closing line if useful — RSVP details, a contact, or a friendly sign-off." },
      image_search_suggestion: {
        type: "string",
        description: "Two or three words the educator could type into a stock-photo search to find a fitting picture, e.g. 'children gardening'.",
      },
    },
  },
};

const POSTER_COPY_SYSTEM_PROMPT = `You write the wording for posters and fliers pinned up in an Australian early childhood education and care service — event notices for families, reminders (hats, sign-in, gate safety), celebration posters, room displays.

Poster text is read in two seconds from across a hallway: headline first, tiny amount of supporting text, nothing that needs concentration. Keep the tone warm and community-minded, use Australian English spelling, and include only details the educator actually gave you — never invent dates, times, or contact details they didn't mention. If they gave specifics (a date, a time, 'bring a plate'), those must appear.`;

export async function generatePosterCopy(userInput: string): Promise<RawPosterCopy> {
  const userPrompt = `The educator's description of the poster/flier they need:\n${userInput}\n\nDraft the wording using the propose_poster_copy tool.`;
  return callTool<RawPosterCopy>(POSTER_COPY_SYSTEM_PROMPT, userPrompt, PROPOSE_POSTER_COPY_TOOL, 1024);
}

// =========================================
// Quality Improvement Plan (QIP) generation
// =========================================
export interface RawQipItem {
  quality_area_number: number;
  standard_code?: string | null;
  item_type: "strength" | "improvement";
  description: string;
  priority?: "low" | "medium" | "high" | null;
  success_measure?: string | null;
  steps?: string[];
  timeframe?: string | null;
}

function buildQipSystemPrompt(standards: NqsStandard[]): string {
  const taxonomy = standards
    .map((s) => `${s.code} (QA${s.quality_area_number} ${s.quality_area_title} — "${s.standard_title}"): ${s.standard_text}`)
    .join("\n");

  return `You are an assistant helping an Australian early childhood education and care service write entries for their Quality Improvement Plan (QIP) under the National Quality Standard (NQS).

The current NQS has 7 Quality Areas and 15 Standards. When you reference a standard, choose ONLY from this exact list of codes — never invent one:

${taxonomy}

A QIP does not need to address every standard — focus on what the educator actually describes. For each thing they mention, produce either:
- a "strength" item (something working well, worth recording as a strength against a quality area), or
- an "improvement" item (an identified area for improvement), which should also include a concrete success_measure ("how will we know this has been achieved"), realistic steps, and a timeframe.

standard_code is optional — omit it (or set null) if an item is genuinely about a whole quality area rather than one specific standard. Do not force-fit every item to a standard code.

Be concrete and specific to what the educator describes, not generic continuous-improvement boilerplate. This is a working draft for the educator to refine, not a finished, certified self-assessment.`;
}

function buildQipUserPrompt(userInput: string, targetQualityAreas?: number[]): string {
  const lines = [`The educator's notes on current practice, strengths, and known issues:\n${userInput}`];
  if (targetQualityAreas && targetQualityAreas.length > 0) {
    lines.push(`Focus specifically on Quality Area(s): ${targetQualityAreas.join(", ")}.`);
  }
  lines.push("Propose QIP items using the propose_qip_items tool.");
  return lines.join("\n\n");
}

const PROPOSE_QIP_ITEMS_TOOL: Anthropic.Tool = {
  name: "propose_qip_items",
  description: "Propose Quality Improvement Plan (strength/improvement) entries for an Australian education and care service, based on the educator's notes.",
  input_schema: {
    type: "object",
    required: ["items"],
    properties: {
      items: {
        type: "array",
        items: {
          type: "object",
          required: ["quality_area_number", "item_type", "description"],
          properties: {
            quality_area_number: { type: "integer", minimum: 1, maximum: 7, description: "Which of the 7 NQS quality areas this item relates to." },
            standard_code: { type: "string", description: "e.g. '1.1' — MUST be one of the standard codes given, or omitted entirely if the item is about a whole quality area rather than one standard." },
            item_type: { type: "string", enum: ["strength", "improvement"] },
            description: { type: "string", description: "For a strength: what's working well. For an improvement: the identified issue/area for improvement." },
            priority: { type: "string", enum: ["low", "medium", "high"], description: "Only for improvement items." },
            success_measure: { type: "string", description: "Only for improvement items: how will the service know this has been achieved." },
            steps: { type: "array", items: { type: "string" }, description: "Only for improvement items: concrete steps to get there." },
            timeframe: { type: "string", description: "Only for improvement items, e.g. 'Next 3 months', 'By end of Term 4'." },
          },
        },
      },
    },
  },
};

export async function generateQipItems(
  standards: NqsStandard[],
  userInput: string,
  targetQualityAreas?: number[],
): Promise<RawQipItem[]> {
  const result = await callTool<{ items?: unknown }>(
    buildQipSystemPrompt(standards),
    buildQipUserPrompt(userInput, targetQualityAreas),
    PROPOSE_QIP_ITEMS_TOOL,
  );
  return asArray<RawQipItem>(result.items ?? [], "QIP items");
}

// =========================================
// Activity personalisation
// =========================================
export interface RawPersonalisedActivity {
  title: string;
  summary: string;
  steps: string[];
  materials_used: string[];
  reflection_prompts: string[];
  adaptation_notes: string[];
  eylf_codes: string[];
}

const PERSONALISE_ACTIVITY_TOOL: Anthropic.Tool = {
  name: "personalise_activity",
  description:
    "Adapt an existing early childhood activity for a specific child, making only the targeted changes needed to accommodate their needs, interests, or context — preserving as much of the original activity as possible.",
  input_schema: {
    type: "object",
    required: ["title", "summary", "steps", "materials_used", "reflection_prompts", "adaptation_notes", "eylf_codes"],
    properties: {
      title: {
        type: "string",
        description: "Keep close to the original title, optionally noting the personalisation e.g. 'Name Tracing — adapted for individual'.",
      },
      summary: {
        type: "string",
        description: "One or two sentences — keep close to the original summary, noting any personalisation.",
      },
      steps: {
        type: "array",
        items: { type: "string" },
        description: "The adapted steps. Keep unchanged steps verbatim; only modify steps that genuinely need adapting for this child.",
      },
      materials_used: { type: "array", items: { type: "string" } },
      reflection_prompts: {
        type: "array",
        items: { type: "string" },
        description: "Personalised prompts — reference the child's interests or learning journey rather than copying the originals verbatim.",
      },
      adaptation_notes: {
        type: "array",
        items: { type: "string" },
        description: "One item per distinct change from the original — say specifically what changed and why, e.g. 'Replaced scissors with tearing (fine motor support for Luca)'. Omit if nothing changed for a step.",
      },
      eylf_codes: {
        type: "array",
        items: { type: "string" },
        description: "EYLF sub-outcome codes this adapted version supports. Must only use codes from the provided taxonomy.",
      },
    },
  },
};

const PERSONALISE_SYSTEM_PROMPT_TEMPLATE = `You are an assistant for early childhood educators in Australia. You adapt an existing activity for a specific child — making only the targeted changes needed to accommodate their needs, interests, or context, while preserving as much of the original activity as possible.

Adaptation principles:
- Change the minimum necessary. Keep unchanged steps verbatim.
- Make accommodations practical and concrete: alternative materials, seated option, simplified instruction, quieter sensory version, adjusted pacing — not vague advice.
- Frame adaptations around the child's strengths and interests, not just their limitations.
- Where additional needs are given, adapt respectfully and practically — focus on concrete accommodations without diagnosing or discussing the need itself beyond what the educator described.
- Personalise reflection prompts to this child (reference their interests, frame prompts around their specific learning journey) rather than copying the originals.
- adaptation_notes must be specific: "what changed FROM THE ORIGINAL and why" in plain language the educator can read at a glance — not generic inclusion language.

EYLF taxonomy:
{TAXONOMY}

Never use a code that isn't in the above list.`;

export async function personaliseActivity(
  activity: import("@/lib/types/domain").GeneratedActivity & { eylf_codes?: string[] },
  interests: string | null,
  additionalNeeds: string | null,
  recentObservations: ChildObservationSummary[],
  outcomes: EylfOutcome[],
): Promise<RawPersonalisedActivity> {
  const taxonomy = outcomes
    .map((o) => `${o.code} — ${o.sub_outcome_text}`)
    .join("\n");
  const system = PERSONALISE_SYSTEM_PROMPT_TEMPLATE.replace("{TAXONOMY}", taxonomy);

  const lines: string[] = [
    `Original activity: "${activity.title}"`,
    `Summary: ${activity.summary}`,
    `Steps:\n${activity.steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}`,
  ];
  if (activity.materials_used.length > 0) {
    lines.push(`Materials: ${activity.materials_used.join(", ")}`);
  }
  if (activity.reflection_prompts.length > 0) {
    lines.push(`Reflection prompts:\n${activity.reflection_prompts.map((p) => `- ${p}`).join("\n")}`);
  }
  if (activity.eylf_codes && activity.eylf_codes.length > 0) {
    lines.push(`EYLF codes: ${activity.eylf_codes.join(", ")}`);
  }

  lines.push("---");
  lines.push("Personalise for: the child");
  if (interests) lines.push(`Current interests: ${interests}`);
  if (additionalNeeds) {
    lines.push(
      `Additional needs/constraints for this child: ${additionalNeeds}. Adapt practically so the activity is genuinely accessible — without making the adaptation the activity's whole focus.`,
    );
  }
  if (recentObservations.length > 0) {
    const obs = recentObservations
      .map((o) => {
        const codes = o.eylfCodes.length > 0 ? ` (EYLF ${o.eylfCodes.join(", ")})` : "";
        return `- ${o.observedAt}: ${o.noteText}${codes}`;
      })
      .join("\n");
    lines.push(`Recent observations for this child:\n${obs}`);
  }
  if (!interests && !additionalNeeds && recentObservations.length === 0) {
    lines.push("No specific child context provided — personalise for a generic individual child (solo focus) rather than a whole group.");
  }

  lines.push("\nAdapt this activity using the personalise_activity tool.");

  return callTool<RawPersonalisedActivity>(system, lines.join("\n"), PERSONALISE_ACTIVITY_TOOL, 2048);
}

// =========================================
// Follow-up activity generation
// =========================================

export interface FollowUpInput {
  observationNote: string;
  childInterests: string | null;
  eylfCodes: string[];
  previousActivityTitle?: string | null;
}

export async function generateFollowUpActivity(
  input: FollowUpInput,
  outcomes: EylfOutcome[],
): Promise<RawActivitySuggestion> {
  const taxonomy = outcomes
    .map((o) => `${o.code} (Outcome ${o.outcome_number}) — ${o.sub_outcome_text}`)
    .join("\n");

  const system = `You are an expert early childhood educator using the Australian Early Years Learning Framework (EYLF V2.0).
Your job is to read an observation made about a child and propose ONE specific follow-up activity that extends and deepens what was observed.

EYLF V2.0 taxonomy:
${taxonomy}

Rules:
- The follow-up must directly connect to the observation — extend an interest, deepen a skill, or revisit something the child is working through
- Propose exactly ONE activity
- Only use EYLF codes from the taxonomy above — never invent codes
- Make it practical and doable in a typical early childhood setting`;

  const lines = [
    input.childInterests ? `Current interests: ${input.childInterests}` : "",
    input.previousActivityTitle ? `This observation came from activity: "${input.previousActivityTitle}"` : "",
    `Observation: "${input.observationNote}"`,
    input.eylfCodes.length > 0 ? `EYLF outcomes already linked: ${input.eylfCodes.join(", ")}` : "",
    "",
    "Propose a single follow-up activity that extends this observation. Use the propose_activities tool with exactly one activity.",
  ].filter(Boolean);

  const result = await callTool<{ activities?: RawActivitySuggestion[] }>(
    system,
    lines.join("\n"),
    makeActivitiesTool(1),
    2048,
  );
  const activity = result.activities?.[0];
  if (!activity) throw new Error("No activity returned");
  const [classified] = await applyTemplateClassifications([activity]);
  return classified;
}

// =========================================
// Daily routine generation
// =========================================

export interface RoutineBlockRaw {
  time: string;
  title: string;
  duration_minutes: number;
  notes?: string;
  type: "routine" | "activity" | "meal" | "rest" | "outdoor" | "transition";
}

export interface DailyRoutineInput {
  date: string;
  dayName: string;
  childCount: number;
  ageRange?: string;
  roomName?: string;
  focusTopic?: string;
  plannedActivities: string[];
}

const ROUTINE_TOOL = {
  name: "set_daily_routine",
  description: "Output the complete time-blocked daily routine for an early childhood centre day",
  input_schema: {
    type: "object" as const,
    required: ["blocks"],
    properties: {
      blocks: {
        type: "array" as const,
        description: "The time blocks in chronological order",
        items: {
          type: "object" as const,
          required: ["time", "title", "duration_minutes", "type"],
          properties: {
            time: { type: "string" as const, description: "Start time in 24h HH:MM format, e.g. 08:30" },
            title: { type: "string" as const },
            duration_minutes: { type: "number" as const, minimum: 5, maximum: 180 },
            notes: { type: "string" as const, description: "Optional notes for staff, e.g. setup, transition tips" },
            type: {
              type: "string" as const,
              enum: ["routine", "activity", "meal", "rest", "outdoor", "transition"],
            },
          },
        },
      },
    },
  },
};

export async function generateDailyRoutine(
  input: DailyRoutineInput,
): Promise<RoutineBlockRaw[]> {
  const system = `You are an expert early childhood educator planning a time-blocked daily routine for an Australian early childhood centre.
Create a realistic, developmentally appropriate routine that:
- Runs from approximately 7:30–8:00 AM arrival to 5:30–6:00 PM departure
- Includes adequate transition times, meals, rest/sleep (for under-3s), and outdoor time
- Weaves in planned learning activities at appropriate times
- Leaves breathing room between transitions — don't over-schedule
PRIVACY: Never include or repeat any child's name, date of birth, or any personal identifier in your response.`;

  const activityList = input.plannedActivities.length > 0
    ? `Planned activities for today:\n${input.plannedActivities.map((a, i) => `${i + 1}. ${a}`).join("\n")}`
    : "No specific activities pre-planned for today — suggest appropriate ones.";

  const userMsg = [
    `Date: ${input.dayName} ${input.date}`,
    `Children attending: ~${input.childCount}`,
    input.ageRange ? `Age range: ${input.ageRange}` : "",
    input.roomName ? `Room: ${input.roomName}` : "",
    input.focusTopic ? `Focus topic: ${input.focusTopic}` : "",
    "",
    activityList,
    "",
    "Generate a complete, realistic daily routine using the set_daily_routine tool.",
  ].filter(Boolean).join("\n");

  const result = await callTool<{ blocks?: unknown }>(system, userMsg, ROUTINE_TOOL, 2048);
  return asArray<RoutineBlockRaw>(result.blocks ?? [], "daily routine blocks");
}

// =========================================
// Group activity generation from follow-ups
// =========================================

export async function generateGroupActivity(
  followUpNotes: string[],
  outcomes: EylfOutcome[],
): Promise<RawActivitySuggestion> {
  const taxonomy = outcomes
    .map((o) => `${o.code} (Outcome ${o.outcome_number}) — ${o.sub_outcome_text}`)
    .join("\n");

  const system = `You are an expert early childhood educator using the Australian Early Years Learning Framework (EYLF V2.0).
You are given a list of follow-up intentions for different children — things educators want to explore next with each child.
Your job is to propose ONE group activity that addresses as many of these interests and learning threads as possible, suitable for a whole group or small group setting.

EYLF V2.0 taxonomy:
${taxonomy}

Rules:
- Propose exactly ONE group activity
- The activity must meaningfully connect to ALL or most of the listed follow-up intentions
- Choose EYLF outcomes that are genuinely covered by the activity — only from the taxonomy above
- Make it practical, inclusive, and doable in a typical early childhood centre
PRIVACY: Never include or repeat any child's name, date of birth, or any personal identifier in your response.`;

  const noteList = followUpNotes.map((n, i) => `${i + 1}. ${n}`).join("\n");
  const userMsg = `Here are the follow-up intentions for different children in the group:\n\n${noteList}\n\nPropose one group activity that addresses as many of these threads as possible. Use the propose_activities tool with exactly one activity.`;

  const result = await callTool<{ activities?: RawActivitySuggestion[] }>(system, userMsg, makeActivitiesTool(1), 2048);
  const activity = result.activities?.[0];
  if (!activity) throw new Error("No activity returned");
  const [classified] = await applyTemplateClassifications([activity]);
  return classified;
}

// =========================================
// Brain Breaks generation — digital/interactive mode
// Each break is designed to run on a classroom screen; no paper, no printing.
// =========================================

export interface RawBrainBreak {
  title: string;
  type: "movement" | "mindfulness" | "cognitive" | "creative" | "sensory";
  duration_minutes: number;
  energy_impact: "settles" | "energises" | "refocuses";
  /** Short tagline shown on the preview card. */
  screen_intro: string;
  /** movement: short on-screen action commands shown one at a time ("JUMP 5 TIMES! 🦘") */
  actions?: string[];
  /** cognitive: interactive multiple-choice questions displayed on screen */
  quiz_questions?: {
    question: string;
    options: string[];
    answer: string;
    /** Delightful extra fact revealed after the answer */
    fun_fact?: string;
  }[];
  /** mindfulness: parameters for the animated breathing circle */
  breathing?: {
    inhale_seconds: number;
    hold_seconds: number;
    exhale_seconds: number;
    cycles: number;
    /** Short calming phrase shown during the exercise */
    mantra?: string;
  };
  /** sensory: awareness prompts shown one at a time ("Close your eyes… name 3 sounds you can hear") */
  sensory_steps?: string[];
  /** creative: big on-screen challenge the whole group does together */
  creative_prompt?: string;
  /** Optional follow-up question shown at the end of creative/sensory breaks */
  discussion_question?: string;
  /** Exact phrase the educator says to bring the group back to work */
  transition_line: string;
  eylf_connection?: string;
}

export interface BrainBreakInput {
  ageGroup: string;
  roomEnergy: "too_high" | "too_low" | "scattered";
  durationMinutes: number;
  breakType?: string;
}

function makeBrainBreaksTool(count: number): Anthropic.Tool {
  return {
    name: "propose_brain_breaks",
    description: `Propose ${count} digital, interactive Brain Break activities that run on a classroom screen — no paper, no printing, no materials.`,
    input_schema: {
      type: "object",
      properties: {
        brain_breaks: {
          type: "array",
          minItems: 1,
          maxItems: count,
          items: {
            type: "object",
            required: ["title", "type", "duration_minutes", "energy_impact", "screen_intro", "transition_line"],
            properties: {
              title: { type: "string", description: "Short, catchy name shown on the card and on-screen header." },
              type: { type: "string", enum: ["movement", "mindfulness", "cognitive", "creative", "sensory"] },
              duration_minutes: { type: "integer", minimum: 1, maximum: 12 },
              energy_impact: {
                type: "string",
                enum: ["settles", "energises", "refocuses"],
                description: "'settles' calms a hyper room; 'energises' lifts a flat room; 'refocuses' restores attention without big energy change.",
              },
              screen_intro: {
                type: "string",
                description: "1–2 sentence tagline shown on the preview card so the educator can preview before launching.",
              },
              actions: {
                type: "array",
                description: "REQUIRED for 'movement' type. Short, punchy on-screen action commands children respond to physically — think Simon Says on a screen. Make them silly and physical. 6–10 actions. Examples: 'JUMP 5 TIMES! 🦘', 'WIGGLE YOUR WHOLE BODY! 🌊', 'ROAR LIKE A T-REX! 🦖', 'SPIN AROUND TWICE! 🌀', 'BALANCE ON ONE FOOT FOR 5 SECONDS! 🦩'.",
                items: { type: "string" },
              },
              quiz_questions: {
                type: "array",
                description: "REQUIRED for 'cognitive' type. Age-appropriate questions with big tappable options displayed on screen. Children shout out or come tap the screen. 3–5 questions.",
                items: {
                  type: "object",
                  required: ["question", "options", "answer"],
                  properties: {
                    question: { type: "string", description: "Fun, age-appropriate question — about animals, colours, counting, nature, the world." },
                    options: { type: "array", items: { type: "string" }, minItems: 2, maxItems: 4, description: "Short answer options (1–4 words each)." },
                    answer: { type: "string", description: "Must exactly match one of the options." },
                    fun_fact: { type: "string", description: "A short delightful extra fact shown after the answer is revealed — the 'wow!' moment." },
                  },
                },
              },
              breathing: {
                type: "object",
                description: "REQUIRED for 'mindfulness' type. Drives an animated breathing circle on screen that grows on inhale and shrinks on exhale. Children watch and breathe along.",
                required: ["inhale_seconds", "hold_seconds", "exhale_seconds", "cycles"],
                properties: {
                  inhale_seconds: { type: "integer", minimum: 2, maximum: 6 },
                  hold_seconds: { type: "integer", minimum: 0, maximum: 4 },
                  exhale_seconds: { type: "integer", minimum: 2, maximum: 6 },
                  cycles: { type: "integer", minimum: 3, maximum: 8, description: "How many full breath cycles." },
                  mantra: { type: "string", description: "Short calming phrase shown on screen during the exercise, e.g. 'I am calm. I am safe. I am ready.'" },
                },
              },
              sensory_steps: {
                type: "array",
                description: "REQUIRED for 'sensory' type. Sensory awareness prompts shown one at a time on screen — children close their eyes or focus attention then share. 4–7 steps. Examples: 'Close your eyes… how many sounds can you hear?', 'Press your feet flat on the floor. What does it feel like?'",
                items: { type: "string" },
              },
              creative_prompt: {
                type: "string",
                description: "REQUIRED for 'creative' type. A single big, playful creative challenge displayed large on screen — the whole group does it together. Examples: 'Use your body to make the shape of a letter — hold it while we guess!', 'Make the funniest face you can and freeze for 5 seconds!', 'Act like a slow-motion robot — move EVERY part of your body in slow motion.'",
              },
              discussion_question: {
                type: "string",
                description: "Optional. For creative/sensory types: a fun follow-up question shown on screen after the main activity, e.g. 'What was the trickiest part?' or 'If you were an animal, which one felt like you today?'",
              },
              transition_line: {
                type: "string",
                description: "The exact phrase the educator says to bring the group back to learning — warm, brief, ready. E.g. 'Shake it out — great work! Now let's bring those fresh brains back to the table.'",
              },
              eylf_connection: {
                type: "string",
                description: "One sentence naming the EYLF outcome this supports, e.g. 'EYLF 3.2 — children take increasing responsibility for their own health and physical wellbeing.'",
              },
            },
          },
        },
      },
      required: ["brain_breaks"],
    },
  };
}

export async function generateBrainBreaks(input: BrainBreakInput, count = 3): Promise<RawBrainBreak[]> {
  const AGE_LABELS: Record<string, string> = {
    toddlers_1_2: "toddlers aged 1–2 years",
    toddlers_2_3: "toddlers aged 2–3 years",
    preschool_3_4: "preschool children aged 3–4 years",
    preschool_4_5: "preschool children aged 4–5 years",
    kindy_5_plus: "kindergarten/school-age children aged 5+",
    mixed: "a mixed-age group",
  };
  const ENERGY_LABELS: Record<string, string> = {
    too_high: "too high — the room is loud, excited, or chaotic; children need to settle and refocus",
    too_low: "too low — children are disengaged, flat, or tired; they need energising to re-engage",
    scattered: "scattered/unfocused — attention is fragmented; children need a gentle reset without a big energy spike",
  };

  const ageLabel = AGE_LABELS[input.ageGroup] ?? input.ageGroup;
  const energyLabel = ENERGY_LABELS[input.roomEnergy] ?? input.roomEnergy;
  const typeInstruction =
    input.breakType && input.breakType !== "any"
      ? `Preferred type: ${input.breakType} — use this type for all ${count} suggestions.`
      : `Vary the types across the ${count} suggestions for variety.`;

  const systemPrompt = `You are an assistant for early childhood educators in Australia. You generate digital, on-screen "Brain Break" activities — interactive experiences that run on a classroom screen or device and that children engage with directly on the spot. These are NOT paper-based.

Critical context: children have been doing hands-on paper activities all day. Brain Breaks are a screen-based reward and energy reset — something fun to look forward to, and something that inadvertently keeps learning active without it feeling like work.

Design principle: EVERYTHING happens on the screen. No printing, no paper, no materials needed.
- movement: action commands appear on screen one at a time; children respond with their bodies (like Simon Says but on screen)
- mindfulness: an animated breathing circle on screen guides children through breath cycles
- cognitive: big, colourful multiple-choice questions appear on screen; children shout out or tap the answer; a fun fact is revealed after each answer
- creative: one big creative challenge fills the screen — the whole group does it together and laughs
- sensory: short awareness prompts appear on screen one at a time; children close their eyes or focus inward then share

Make the content exciting, silly, surprising, and age-appropriate. Cognitive questions should be genuinely fun (animal facts, surprising nature trivia, counting challenges). Movement actions should be delightfully silly. Creative prompts should make children laugh.

PRIVACY: Never include any child's name, date of birth, or personal identifier. Refer to children as "children" or "the group". This is a child safety requirement.`;

  const userPrompt = `Age group: ${ageLabel}
Current room energy: ${energyLabel}
Time available: approximately ${input.durationMinutes} minutes
${typeInstruction}

Propose ${count} digital Brain Break ideas using the propose_brain_breaks tool.`;

  const result = await callTool<{ brain_breaks?: unknown }>(systemPrompt, userPrompt, makeBrainBreaksTool(count), 4096);
  return asArray<RawBrainBreak>(result.brain_breaks ?? [], "brain breaks");
}

// ────────────────────────────────────────────────────────────────────────────
// Transition statement generator
// Produces a structured, professional transition statement for a child moving
// to school, to a new room, or between services. Observations are anonymised
// before being sent to the API.
// ────────────────────────────────────────────────────────────────────────────

export interface TransitionStatementInput {
  transitionType: "to_school" | "between_rooms" | "between_services";
  childAgeMonths?: number | null;
  childInterests?: string | null;
  recentObservations?: ChildObservationSummary[];
  additionalContext?: string;
}

export interface RawTransitionStatement {
  opening: string;
  strengths: string;
  interests_and_learning_style: string;
  social_and_emotional: string;
  next_steps: string;
  family_note: string;
}

export async function generateTransitionStatement(
  input: TransitionStatementInput,
): Promise<RawTransitionStatement> {
  const typeLabel =
    input.transitionType === "to_school"
      ? "transitioning to primary school"
      : input.transitionType === "between_rooms"
        ? "moving between rooms within the same service"
        : "moving to a different early childhood service";

  const observationContext =
    input.recentObservations && input.recentObservations.length > 0
      ? input.recentObservations
          .slice(0, 6)
          .map((o) => `- ${o.noteText} (${o.observedAt})${o.eylfCodes.length > 0 ? ` [EYLF: ${o.eylfCodes.join(", ")}]` : ""}`)
          .join("\n")
      : "No recent observations available.";

  const systemPrompt = `You are an experienced early childhood educator in Australia helping write professional, warm, and strengths-based transition statements for children. Transition statements support continuity of learning when a child moves to a new setting.

Write in Australian English. Be warm, specific, and professional. Focus on strengths, interests, and what helps this child learn best. Avoid deficit language. Reference the Early Years Learning Framework (EYLF) where relevant.

PRIVACY REQUIREMENT: Never use the child's name, date of birth, or any identifying information in your output. Refer to "the child" or "they/them".`;

  const userPrompt = `Write a transition statement for a child who is ${typeLabel}.

Child age: ${input.childAgeMonths ? `${Math.floor(input.childAgeMonths / 12)} years ${input.childAgeMonths % 12} months` : "Not specified"}
Child interests: ${input.childInterests || "Not specified"}
${input.additionalContext ? `Additional context: ${input.additionalContext}` : ""}

Recent observations:
${observationContext}

Use the write_transition_statement tool to produce the statement.`;

  const transitionStatementTool: Anthropic.Tool = {
    name: "write_transition_statement",
    description: "Write a structured transition statement for a child moving to a new learning environment.",
    input_schema: {
      type: "object" as const,
      required: ["opening", "strengths", "interests_and_learning_style", "social_and_emotional", "next_steps", "family_note"],
      properties: {
        opening: { type: "string", description: "One or two sentences introducing the child's time at the service." },
        strengths: { type: "string", description: "2-3 sentences describing the child's key strengths and achievements." },
        interests_and_learning_style: { type: "string", description: "2-3 sentences on the child's current interests and how they learn best." },
        social_and_emotional: { type: "string", description: "2-3 sentences on the child's social skills, friendships, and emotional regulation." },
        next_steps: { type: "string", description: "1-2 sentences on what the receiving educator might focus on to support continued growth." },
        family_note: { type: "string", description: "One warm sentence acknowledging the family's partnership in the child's learning." },
      },
    },
  };

  return callTool<RawTransitionStatement>(systemPrompt, userPrompt, transitionStatementTool, 2048);
}

// ────────────────────────────────────────────────────────────────────────────
// Text translation
// Used for multilingual broadcast notices. Returns the translated text only.
// ────────────────────────────────────────────────────────────────────────────

const SUPPORTED_LANGUAGES: Record<string, string> = {
  arabic: "Arabic",
  cantonese: "Cantonese (Traditional Chinese)",
  hindi: "Hindi",
  italian: "Italian",
  japanese: "Japanese",
  korean: "Korean",
  mandarin: "Mandarin (Simplified Chinese)",
  punjabi: "Punjabi",
  somali: "Somali",
  spanish: "Spanish",
  tagalog: "Tagalog (Filipino)",
  thai: "Thai",
  turkish: "Turkish",
  urdu: "Urdu",
  vietnamese: "Vietnamese",
};

export { SUPPORTED_LANGUAGES };

export async function translateBroadcast(
  title: string,
  body: string,
  targetLanguageKey: string,
): Promise<{ title: string; body: string }> {
  const languageName = SUPPORTED_LANGUAGES[targetLanguageKey] ?? targetLanguageKey;

  const raw = await runTextCall({
    model: MODEL,
    maxTokens: 1024,
    messages: [
      {
        role: "user",
        content: `Translate the following childcare service announcement into ${languageName}. Preserve the meaning exactly. Return ONLY the translated text with no introduction or commentary. Separate the translated title and body with the delimiter "|||".

TITLE:
${title}

BODY:
${body}`,
      },
    ],
  });

  const parts = raw.split("|||");
  return {
    title: (parts[0] ?? title).trim(),
    body: (parts[1] ?? body).trim(),
  };
}

export async function generateMealPlanAssignments(input: {
  weekStartDate: string;
  emptySlots: { slot_date: string; meal_type: string }[];
  children: { first_name: string; dietary_restrictions: string | null; medical_conditions: string | null; is_anaphylaxis_risk: boolean }[];
  recipes: { id: string; title: string; dietary_tags: string[]; allergens_present: string[]; age_range: string | null }[];
}): Promise<MealPlanAssignment[]> {
  const restrictions = input.children
    .flatMap((c) => {
      const parts: string[] = [];
      if (c.is_anaphylaxis_risk) parts.push(`${c.first_name}: ANAPHYLAXIS RISK — check allergens carefully`);
      if (c.dietary_restrictions) parts.push(`${c.first_name}: ${c.dietary_restrictions}`);
      if (c.medical_conditions) parts.push(`${c.first_name} (medical): ${c.medical_conditions}`);
      return parts;
    })
    .filter(Boolean);

  const mealPlanTool: Anthropic.Tool = {
    name: "assign_meal_plan",
    description: "Assign a saved recipe or custom meal title to each provided slot",
    input_schema: {
      type: "object" as const,
      properties: {
        assignments: {
          type: "array",
          items: {
            type: "object",
            properties: {
              slot_date: { type: "string", description: "YYYY-MM-DD" },
              meal_type: { type: "string" },
              recipe_id: { type: "string", description: "ID of a saved recipe, or null" },
              custom_title: { type: "string", description: "Short meal title when no saved recipe fits, or null" },
            },
            required: ["slot_date", "meal_type"],
          },
        },
      },
      required: ["assignments"],
    },
  };

  const data = await runToolCall<{ assignments?: unknown }>({
    model: MODEL,
    // Was 2048 - fine when nearly every slot was a short recipe_id
    // reference, too tight once custom_title (a real meal name written out
    // in full) became the common case rather than the fallback.
    maxTokens: 4096,
    tool: mealPlanTool,
    messages: [
      {
        role: "user",
        content: `Plan meals for a childcare centre for the week starting ${input.weekStartDate}.

ENROLLED CHILDREN — DIETARY RESTRICTIONS / ALLERGENS:
${restrictions.length > 0 ? restrictions.join("\n") : "None recorded — always apply standard childcare food safety."}

SAVED RECIPES (use recipe_id for a genuinely good fit — see rules below on how often):
${
  input.recipes.length > 0
    ? input.recipes
        .map((r) => `ID: ${r.id} | ${r.title} | allergens: ${r.allergens_present.join(", ") || "none"} | tags: ${r.dietary_tags.join(", ") || "none"}`)
        .join("\n")
    : "None saved yet — use custom_title for all slots."
}

SLOTS TO FILL:
${input.emptySlots.map((s) => `${s.slot_date} ${s.meal_type}`).join("\n")}

Rules:
- NEVER use a recipe whose allergens conflict with any child's restrictions
- Real weekly variety matters most: never assign the same recipe_id, and never write the same (or a near-identical) custom_title meal, more than once across this whole batch of slots — not just on consecutive days. A family looking at the whole week should see a genuinely different meal in every slot of the same meal_type.
- The saved recipe list is a small, reusable pool, not the only source of ideas — don't default to cycling through it just because it's there. Use recipe_id only where a saved recipe is a genuinely strong fit for that slot; write a fresh, specific custom_title for every other slot rather than repeating a saved recipe a second time this week.
- Match meal weight to type: light snack for morning_tea/afternoon_tea, substantial for lunch
- Keep every meal (saved or custom) practical, child-friendly, and realistic for an ordinary centre kitchen to prepare at scale — no elaborate or hard-to-scale dishes`,
      },
    ],
  });

  return asArray<MealPlanAssignment>(data.assignments ?? [], "meal plan assignments");
}

// =========================================
// SparkPlay Learning: play ideas for families to try at home
// =========================================
// Families see this as "SparkPlay at Home". Every idea here is drafted for an
// educator to check and edit before it reaches a family (phase 2). The child's
// name is never sent: callers pass "the child" in free text (see
// childNameGuard.ts) and the UI adds the name back.

export interface HomeIdeaInput {
  /** e.g. "about 3 years old". Never a date of birth. */
  ageDescription: string | null;
  interests: string | null;
  /** Observations already shared with the family, names redacted. */
  sharedObservations: ChildObservationSummary[];
  /** The observation the educator is suggesting from, if any (may be unshared; educator reviews the draft). */
  sourceObservation: string | null;
  /** Milestones the educator has recorded, as plain text with their domain. */
  recordedMilestones: string[];
  /** Food or material restrictions that must never appear in the idea. */
  restrictions: string | null;
  /** Additional needs, only when the educator chose to include them. */
  supportNeeds: string | null;
  /** Optional steer: indoors, outdoors, 10 minutes, rainy day, kitchen... */
  focus: string | null;
}

export interface RawHomeIdea {
  title: string;
  why_this_idea: string;
  materials: string[];
  steps: string[];
  conversation_starters: string[];
  make_it_easier?: string;
  make_it_harder?: string;
  safety_note?: string;
  eylf_codes: string[];
}

const PROPOSE_HOME_IDEA_TOOL: Anthropic.Tool = {
  name: "propose_home_idea",
  description: "Propose one simple play experience a family can do with their child at home.",
  input_schema: {
    type: "object",
    required: ["title", "why_this_idea", "materials", "steps", "conversation_starters", "eylf_codes"],
    properties: {
      title: { type: "string", description: "Short, warm and playful, under 8 words." },
      why_this_idea: {
        type: "string",
        description:
          "One or two sentences for the family, starting with what the child has been enjoying or practising at the service. Refer to the child as 'your child'. Positive framing only: what they are practising or enjoying, never a gap, delay or concern.",
      },
      materials: {
        type: "array",
        items: { type: "string" },
        description: "Things most Australian homes already have. Nothing to buy. 2 to 6 items.",
      },
      steps: { type: "array", items: { type: "string" }, description: "3 to 5 short, plain-English steps." },
      conversation_starters: {
        type: "array",
        items: { type: "string" },
        description: "2 or 3 open questions or comments a parent can use while playing.",
      },
      make_it_easier: { type: "string", description: "One way to make it simpler." },
      make_it_harder: { type: "string", description: "One way to stretch it." },
      safety_note: {
        type: "string",
        description:
          "Include whenever the idea involves water, small parts, cooking or food, heat, heights, cords, or being outdoors near roads. Omit otherwise.",
      },
      eylf_codes: {
        type: "array",
        items: { type: "string" },
        description: "EYLF outcome codes this idea supports, from the list given.",
      },
    },
  },
};

function buildHomeIdeaSystemPrompt(outcomes: EylfOutcome[]): string {
  const outcomeList = outcomes
    .map((o) => `${o.code} (Outcome ${o.outcome_number}: ${o.outcome_title}) — ${o.sub_outcome_text}`)
    .join("\n");
  return `You write play ideas that Australian families can do with their young child at home, on behalf of the child's early childhood educators.

Who reads it: busy parents and carers with no early childhood training. Write warmly and simply, in Australian English, like a friendly educator talking at pick-up. No jargon, no EYLF codes or terms in the family-facing text.

What a good idea looks like:
- Builds on the child's real interests and what educators have seen them enjoying or practising.
- Takes 10 to 20 minutes, uses everyday household things, needs no preparation or purchases.
- Suits the child's age. Is open-ended, so there's no wrong way to play.

Rules you must follow:
- Never use or suggest any food, ingredient or material listed under restrictions. If a restriction mentions ANAPHYLAXIS, keep that allergen out completely and avoid food-based ideas involving related foods.
- Never give medical, therapy, diagnostic or behaviour-management advice. Never describe the child as behind, delayed or struggling. Describe development only as what the child is practising or enjoying.
- Never invent facts about the child beyond what you are given. Never mention other children.
- Choking hazards: no small objects for children under 3, and say so in the safety note when relevant.

EYLF outcomes you may tag (eylf_codes only, never in the family text). Never invent a code not in this list:
${outcomeList}

PRIVACY: Never include any child's name or personal identifier. In the family text, say "your child".`;
}

// Seen in testing (2026-12-07): the model sometimes returns a string-array
// field as one string with its outer brackets and quotes stripped, e.g.
//   Paper", "Pencils or textas", "Stapler
// deepParseJsonStrings leaves that untouched (it doesn't look like JSON), so
// a whole idea was being thrown away over one list. Only applied to fields
// the schema says are string arrays, never to shared generator code.
function recoverStringList(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (trimmed === "") return [];
  // Variants seen: outer [" "] both missing, or only one end missing. Strip
  // whatever is left of the brackets/quotes at each end and rebuild them.
  const core = trimmed.replace(/^[\s[]*"?/, "").replace(/"?[\s\]]*$/, "");
  for (const candidate of [trimmed, `[${trimmed}]`, `["${core}"]`]) {
    try {
      const parsed = JSON.parse(candidate);
      if (Array.isArray(parsed) && parsed.every((s) => typeof s === "string")) return parsed;
    } catch {
      // try the next shape
    }
  }
  // Plain text list: one item per line (bullets stripped), else a single item.
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
    .filter(Boolean);
  return lines.length > 0 ? lines : [trimmed];
}

export async function generateHomeIdea(input: HomeIdeaInput, outcomes: EylfOutcome[]): Promise<RawHomeIdea> {
  const lines: string[] = [];
  lines.push(`Child's age: ${input.ageDescription ?? "not given (assume 2 to 5 years)"}.`);
  if (input.interests) lines.push(`Current interests: ${input.interests}`);
  if (input.sourceObservation) {
    lines.push(`What the educator just observed (base the idea on this):\n${input.sourceObservation}`);
  }
  if (input.sharedObservations.length > 0) {
    lines.push(
      "Recent observations shared with the family:\n" +
        input.sharedObservations.map((o) => `- (${o.observedAt}) ${o.noteText}`).join("\n"),
    );
  }
  if (input.recordedMilestones.length > 0) {
    lines.push(`Milestones educators have recorded recently:\n${input.recordedMilestones.map((m) => `- ${m}`).join("\n")}`);
  }
  if (input.supportNeeds) {
    lines.push(
      `Support needs the educator asked you to keep in mind (adapt the idea quietly; do not mention these in the family text):\n${input.supportNeeds}`,
    );
  }
  lines.push(`Restrictions (never include): ${input.restrictions ?? "none recorded"}.`);
  if (input.focus) lines.push(`The idea should suit: ${input.focus}.`);
  lines.push("Propose exactly one idea using the propose_home_idea tool.");

  const raw = await callTool<Partial<RawHomeIdea>>(
    buildHomeIdeaSystemPrompt(outcomes),
    lines.join("\n\n"),
    PROPOSE_HOME_IDEA_TOOL,
    2048,
  );

  const strings = (v: unknown, context: string) =>
    asArray<unknown>(recoverStringList(v) ?? [], context)
      .filter((s): s is string => typeof s === "string" && s.trim() !== "")
      .map((s) => s.trim());
  const optional = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

  const title = optional(raw.title);
  const steps = strings(raw.steps, "home idea steps");
  if (!title || steps.length === 0) {
    throw new Error("Model did not return a usable home idea");
  }

  return {
    title,
    why_this_idea: optional(raw.why_this_idea) ?? "",
    materials: strings(raw.materials, "home idea materials"),
    steps,
    conversation_starters: strings(raw.conversation_starters, "home idea conversation starters"),
    make_it_easier: optional(raw.make_it_easier),
    make_it_harder: optional(raw.make_it_harder),
    safety_note: optional(raw.safety_note),
    eylf_codes: strings(raw.eylf_codes, "home idea EYLF codes"),
  };
}

// =========================================
// Amend a centre's OWN saved policy: small, targeted wording changes only.
// Returns a list of edits (never a rewritten policy), so nothing the educator
// didn't ask about can change. Each edit is shown to them side by side and
// they tick which to keep (src/app/(app)/policies/[id]/edit).
// =========================================
export type PolicyEditTarget = "title" | "purpose" | "scope" | "step" | "legislation";

export interface PolicyEdit {
  target: PolicyEditTarget;
  /** 1-based step / legislation line number (for step/legislation targets). */
  number?: number;
  action: "replace" | "insert_after" | "delete";
  new_text?: string;
  new_type?: "heading" | "list_item" | "paragraph";
  reason: string;
}

export interface PolicyAmendResult {
  edits: PolicyEdit[];
  /** Things the AI didn't do (unclear, conflicts with regulations, would need a bigger rewrite). */
  notes: string[];
}

const AMEND_POLICY_SYSTEM_PROMPT = `You are helping an Australian early childhood education and care service make a SMALL, SPECIFIC change to THEIR OWN existing policy. This is their document, in their words. Your job is like a careful editor using tracked changes, not a writer.

Rules:
- Change ONLY what the educator's instruction asks for. Do not improve, tidy, modernise, reorder, re-title or "fix" anything else, even if you think it could be better.
- Keep every unchanged word exactly as it is. When you replace a line, copy it and alter only the words that must change (e.g. "nominated supervisor" -> "Responsible Person" changes just those words; the rest of the sentence stays identical, including punctuation and spelling style).
- If the instruction says to change a word or phrase "everywhere"/"throughout", return a separate replace edit for EVERY line that contains it, and only those lines.
- Add a new line (insert_after) only when the instruction asks for something new. Write it in the same voice, terms and sentence style as the surrounding lines. number 0 with insert_after means "before the first step".
- Delete only when asked.
- Prefer the fewest edits that do what was asked.
- If the instruction conflicts with the Education and Care Services National Law/Regulations, or is unclear, do NOT guess: make no edit for that part and explain in notes. Never invent regulation numbers.
- Policies must stay generic: never add a real child's name or a specific real incident.
- Every edit needs a short plain-English reason tied to the instruction.`;

const AMEND_POLICY_TOOL: Anthropic.Tool = {
  name: "propose_policy_edits",
  description: "Return the minimal list of tracked-change style edits that carry out the educator's instruction on their existing policy.",
  input_schema: {
    type: "object",
    required: ["edits", "notes"],
    properties: {
      edits: {
        type: "array",
        items: {
          type: "object",
          required: ["target", "action", "reason"],
          properties: {
            target: { type: "string", enum: ["title", "purpose", "scope", "step", "legislation"] },
            number: { type: "integer", description: "For step/legislation: the line number shown in [brackets]. For insert_after, 0 = before the first line." },
            action: { type: "string", enum: ["replace", "insert_after", "delete"] },
            new_text: { type: "string", description: "The full new text of the line (for replace / insert_after). For replace, identical to the original except for the words that must change." },
            new_type: { type: "string", enum: ["heading", "list_item", "paragraph"], description: "Only for a new step (insert_after). Match the surrounding steps." },
            reason: { type: "string" },
          },
        },
      },
      notes: { type: "array", items: { type: "string" }, description: "Anything you did not change and why. Empty if everything was done." },
    },
  },
};

export async function amendPolicyText(
  policy: { title: string; purpose: string | null; scope: string | null; procedure_steps: PolicyStep[]; related_legislation: string[] },
  instruction: string,
): Promise<PolicyAmendResult> {
  const steps = policy.procedure_steps
    .map((s, i) => `[${i + 1}] (${s.type}${s.level > 0 ? ", indented" : ""}) ${s.text}`)
    .join("\n");
  const legislation = policy.related_legislation.map((l, i) => `[${i + 1}] ${l}`).join("\n");
  const userPrompt = `TITLE: ${policy.title}
PURPOSE: ${policy.purpose ?? "(none)"}
SCOPE: ${policy.scope ?? "(none)"}

PROCEDURE STEPS:
${steps || "(none)"}

RELATED LEGISLATION LINES:
${legislation || "(none)"}

THE EDUCATOR'S INSTRUCTION (do only this):
${instruction}

Return the edits with the propose_policy_edits tool.`;

  const raw = await callTool<{ edits?: unknown; notes?: unknown }>(AMEND_POLICY_SYSTEM_PROMPT, userPrompt, AMEND_POLICY_TOOL, 8000);
  const edits: PolicyEdit[] = (Array.isArray(raw.edits) ? raw.edits : [])
    .filter((e): e is Record<string, unknown> => !!e && typeof e === "object")
    .map((e) => ({
      target: e.target as PolicyEditTarget,
      number: typeof e.number === "number" ? e.number : undefined,
      action: e.action as PolicyEdit["action"],
      new_text: typeof e.new_text === "string" ? e.new_text.trim() : undefined,
      new_type: (["heading", "list_item", "paragraph"] as const).includes(e.new_type as "heading") ? (e.new_type as PolicyEdit["new_type"]) : undefined,
      reason: typeof e.reason === "string" ? e.reason : "",
    }))
    .filter((e) => ["title", "purpose", "scope", "step", "legislation"].includes(e.target) && ["replace", "insert_after", "delete"].includes(e.action));
  const notes = (Array.isArray(raw.notes) ? raw.notes : []).filter((n): n is string => typeof n === "string" && n.trim().length > 0);
  return { edits, notes };
}
