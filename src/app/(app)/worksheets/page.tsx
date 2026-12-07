import { getActivities } from "@/lib/supabase/activities";
import WorksheetGenerator from "./WorksheetGenerator";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Printable Sheets · DR. SparkPlay" };

export default async function WorksheetsPage() {
  const all = await getActivities();
  const activities = all.filter((a) => !a.is_archived);

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-3xl font-semibold text-coral-dark">Printable Sheets</h1>
      <p className="mt-1 text-sm text-ink/60">
        Choose an activity to generate the right printable — activity worksheets, drawing frames,
        writing lines, name-tracing sheets, or educator instruction cards. The template type is
        auto-detected from the activity; change it if needed.
      </p>
      <Link
        href="/worksheets/ready"
        className="mt-4 flex items-center justify-between gap-3 rounded-2xl border-2 border-sage-light bg-sage-light/30 px-5 py-3 text-sm text-sage-dark hover:border-sage"
      >
        <span>
          <strong>Need a sheet fast?</strong> Browse hundreds of ready-to-print Kindy sheets — tracing, scissors,
          maths, puzzles, sounds. No AI credits used.
        </span>
        <span className="shrink-0 font-semibold">Open library →</span>
      </Link>
      <WorksheetGenerator activities={activities} />
    </div>
  );
}
