import Link from "next/link";
import type { Metadata } from "next";
import { getMyLinkedChildren } from "@/lib/supabase/children";
import {
  CATEGORIES,
  PRINTABLE_LIBRARY,
  STAGES,
  ageLabel,
  audienceOf,
  stagesOf,
  type PrintableEntry,
  type StageId,
} from "@/lib/printables/catalogue";

export const metadata: Metadata = { title: "Play at home · DR. SparkPlay" };

// "Play at home": the centre's ready-to-print library, as a family shelf.
// Free sheets families can print and do together, filtered to their
// children's ages. Educator-only game cards aren't offered.

function stageFor(dob: string | null): StageId | null {
  if (!dob) return null;
  const months = (Date.now() - Date.parse(dob)) / (1000 * 60 * 60 * 24 * 30.44);
  if (!Number.isFinite(months) || months < 0) return null;
  if (months < 12) return "babies";
  if (months < 24) return "toddlers";
  if (months < 36) return "twos";
  if (months < 60) return "preschool";
  return "school-age";
}

// Shelves, in the order families see them.
const SHELVES: { id: string; title: string; blurb: string; match: (e: PrintableEntry) => boolean }[] = [
  { id: "together", title: "🏡 Play together", blurb: "Easy games and challenges for the kitchen, the bath, the car and the shops.", match: (e) => audienceOf(e) === "family" },
  { id: "make", title: "✂️ Make something", blurb: "Masks, crowns, puppets, cards and models to cut, colour and build.", match: (e) => e.category === "crafts" || e.category === "occasions" },
  { id: "outdoors", title: "🌿 Outside", blurb: "Hunts and bingo for the backyard, the park or a walk.", match: (e) => e.category === "outdoors" },
  { id: "hands", title: "🖍️ Little hands", blurb: "Tracing, cutting, dot-to-dots, mazes and playdough mats.", match: (e) => ["pre-writing", "scissors", "fine-motor", "toddler-play"].includes(e.category) },
  { id: "think", title: "🧩 Numbers, letters & puzzles", blurb: "Counting, matching, sounds and thinking games.", match: (e) => ["maths", "thinking", "literacy", "inclusion", "oshc"].includes(e.category) },
];

export default async function PlayAtHomePage({ searchParams }: { searchParams: Promise<{ age?: string; q?: string }> }) {
  const { age, q } = await searchParams;
  const children = await getMyLinkedChildren();
  const childStages = [...new Set(children.map((c) => stageFor(c.date_of_birth)).filter((s): s is StageId => !!s))];
  const chosen: StageId[] | null =
    age === "all" ? null : STAGES.some((s) => s.id === age) ? [age as StageId] : childStages.length > 0 ? childStages : null;
  const query = (q ?? "").trim().toLowerCase().slice(0, 60);

  const offered = PRINTABLE_LIBRARY.filter((e) => e.source === "sheet" && audienceOf(e) !== "educator")
    .filter((e) => !chosen || stagesOf(e).some((s) => chosen.includes(s)))
    .filter((e) => !query || `${e.title} ${e.description} ${e.skills.join(" ")}`.toLowerCase().includes(query));

  const href = (a: string | null) => {
    const p = new URLSearchParams();
    if (a) p.set("age", a);
    if (query) p.set("q", query);
    const s = p.toString();
    return `/parent/play${s ? `?${s}` : ""}`;
  };
  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1 text-sm font-medium ${active ? "border-coral bg-coral-dark text-white" : "border-coral-light bg-white text-coral-dark hover:bg-coral-light"}`;
  const categoryEmoji = new Map(CATEGORIES.map((c) => [c.id, c.emoji]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-coral-dark">🖨️ Play at home</h1>
        <p className="mt-1 text-sm text-ink/70">
          The same printable activities your centre uses, free for your family. Print one, play together, then tap{" "}
          <strong>We tried it!</strong> on a SparkPlay at Home idea to tell the educators how it went.
        </p>
      </div>

      <form action="/parent/play" className="flex gap-2" role="search">
        {age && <input type="hidden" name="age" value={age} />}
        <label htmlFor="play-search" className="sr-only">
          Search activities
        </label>
        <input
          id="play-search"
          name="q"
          defaultValue={query}
          placeholder="Search: crown, counting, dinosaur…"
          className="min-w-0 flex-1 rounded-full border-2 border-coral/40 bg-white px-4 py-2 text-base text-ink focus:border-coral focus:outline-none"
        />
        <button type="submit" className="rounded-full bg-coral-dark px-4 py-2 text-sm font-semibold text-white hover:bg-coral">
          Search
        </button>
      </form>

      <nav aria-label="Age" className="flex flex-wrap gap-2">
        {childStages.length > 0 && (
          <Link href={href(null)} className={chip(!age)} aria-current={!age ? "page" : undefined}>
            ⭐ For {children.length === 1 ? children[0].first_name : "my children"}
          </Link>
        )}
        {STAGES.map((s) => (
          <Link key={s.id} href={href(s.id)} className={chip(age === s.id)} aria-current={age === s.id ? "page" : undefined}>
            {s.emoji} {s.ages}
          </Link>
        ))}
        <Link href={href("all")} className={chip(age === "all" || (!age && childStages.length === 0))}>
          All ages
        </Link>
      </nav>

      {offered.length === 0 && <p className="text-sm text-ink/70">Nothing matches. Try another word or age.</p>}

      {SHELVES.map((shelf, i) => {
        const items = offered.filter(shelf.match);
        if (items.length === 0) return null;
        return (
          <details key={shelf.id} open={i < 2 || !!query} className="rounded-3xl bg-white p-4 shadow-sm" data-testid={`shelf-${shelf.id}`}>
            <summary className="cursor-pointer">
              <span className="font-display text-xl font-semibold text-ink">{shelf.title}</span>{" "}
              <span className="text-sm text-ink/70">({items.length})</span>
              <p className="mt-1 text-sm text-ink/70">{shelf.blurb}</p>
            </summary>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {items.map((e) => (
                <li key={e.id}>
                  <Link
                    href={`/parent/print/${e.id}`}
                    className="flex h-full items-start gap-3 rounded-2xl border border-coral-light px-3 py-2 hover:bg-coral-light/30"
                  >
                    <span aria-hidden="true" className="text-xl">
                      {categoryEmoji.get(e.category) ?? "📄"}
                    </span>
                    <span>
                      <span className="block font-medium text-ink">{e.title}</span>
                      <span className="block text-xs text-ink/70">Age {ageLabel(e)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        );
      })}
    </div>
  );
}
