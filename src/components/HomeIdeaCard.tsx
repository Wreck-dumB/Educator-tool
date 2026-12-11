import type { HomeLearningIdea } from "@/lib/supabase/homeLearning";
import { cardClass } from "@/lib/ui";

// How a SparkPlay at Home idea looks to a family. Used on the parent home
// screen and on the staff page for an idea that has been sent, so educators
// see exactly what the family saw. `actions` renders the family's buttons.
export default function HomeIdeaCard({
  idea,
  childName,
  open = false,
  actions,
}: {
  idea: Pick<
    HomeLearningIdea,
    | "title"
    | "why_this_idea"
    | "materials"
    | "steps"
    | "conversation_starters"
    | "make_it_easier"
    | "make_it_harder"
    | "safety_note"
  >;
  childName: string;
  open?: boolean;
  actions?: React.ReactNode;
}) {
  return (
    <article className={`p-4 ${cardClass}`}>
      <details open={open} className="group">
        <summary className="cursor-pointer list-none">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-semibold text-ink">🎈 {idea.title}</h3>
              {idea.why_this_idea && (
                <p className="mt-1 text-sm text-ink/70">{idea.why_this_idea.replace(/\byour child\b/gi, childName)}</p>
              )}
            </div>
            <span className="shrink-0 text-xs font-medium text-coral-dark group-open:hidden">Show me →</span>
          </div>
        </summary>

        <div className="mt-4 space-y-4 text-sm text-ink/80">
          {idea.materials.length > 0 && (
            <section>
              <h4 className="font-semibold text-ink">What you need</h4>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {idea.materials.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <h4 className="font-semibold text-ink">How to play</h4>
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              {idea.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </section>

          {idea.conversation_starters.length > 0 && (
            <section>
              <h4 className="font-semibold text-ink">Things to say and ask</h4>
              <ul className="mt-1 space-y-0.5">
                {idea.conversation_starters.map((c, i) => (
                  <li key={i}>💬 {c}</li>
                ))}
              </ul>
            </section>
          )}

          {(idea.make_it_easier || idea.make_it_harder) && (
            <section className="grid gap-3 sm:grid-cols-2">
              {idea.make_it_easier && (
                <p>
                  <span className="font-semibold text-ink">Make it easier: </span>
                  {idea.make_it_easier}
                </p>
              )}
              {idea.make_it_harder && (
                <p>
                  <span className="font-semibold text-ink">Make it harder: </span>
                  {idea.make_it_harder}
                </p>
              )}
            </section>
          )}

          {idea.safety_note && (
            <p className="rounded-xl bg-coral-light/40 px-3 py-2 text-coral-dark">
              <span className="font-semibold">Safety: </span>
              {idea.safety_note}
            </p>
          )}
        </div>
      </details>

      {actions && <div className="mt-4 flex flex-wrap gap-2 border-t border-coral-light/60 pt-3">{actions}</div>}
    </article>
  );
}
