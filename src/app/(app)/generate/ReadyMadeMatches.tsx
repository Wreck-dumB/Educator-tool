"use client";

import { useDeferredValue } from "react";
import Link from "next/link";
import { ageLabel, findPrintables, printableUrl } from "@/lib/printables/catalogue";
import { themeFromText } from "@/lib/printables/themes";

// Shows free ready-made sheets that fit what the educator has typed, so they
// can print one straight away instead of spending a credit generating a new one.
export default function ReadyMadeMatches({ text }: { text: string }) {
  const deferred = useDeferredValue(text);
  const matches = deferred.trim().length >= 4 ? findPrintables(deferred, 4) : [];
  const theme = themeFromText(deferred);
  if (matches.length === 0) return null;
  return (
    <div className="mt-3 rounded-2xl border border-sage-light bg-sage-light/20 px-4 py-3">
      <p className="text-sm font-semibold text-sage-dark">
        Free ready-made sheets that might fit — no credits used
      </p>
      <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
        {matches.map((e) => (
          <li key={e.id}>
            <a href={printableUrl(e, { theme })} target="_blank" rel="noopener" className="text-sm text-sage-dark underline-offset-2 hover:underline">
              🖨 {e.title} <span className="text-xs text-ink/70">(age {ageLabel(e)})</span>
            </a>
          </li>
        ))}
      </ul>
      <Link href="/worksheets/ready" className="mt-2 inline-block text-xs font-medium text-sage-dark hover:underline">
        Browse all ready-to-print sheets →
      </Link>
    </div>
  );
}
