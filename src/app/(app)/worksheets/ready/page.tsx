import type { Metadata } from "next";
import Link from "next/link";
import { PRINTABLE_LIBRARY } from "@/lib/printables/catalogue";
import ReadyLibrary from "./ReadyLibrary";

export const metadata: Metadata = { title: "Ready-to-print Sheets · DR. SparkPlay" };

export default function ReadyPrintablesPage() {
  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-coral-dark">Ready-to-print Sheets</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink/60">
            {PRINTABLE_LIBRARY.length} ready-made activity sheets for Kindy and school readiness: pre-writing, scissor skills,
            fine motor, early maths, thinking puzzles, letters and sounds. Add children&apos;s names and pick a picture theme,
            then print. <strong>These never use AI credits.</strong>
          </p>
        </div>
        <Link href="/worksheets" className="text-sm font-medium text-coral-dark hover:underline">
          Printables from my activities →
        </Link>
      </div>
      <ReadyLibrary />
    </div>
  );
}
