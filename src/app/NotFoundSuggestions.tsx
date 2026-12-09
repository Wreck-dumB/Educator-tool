"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { matchNavItems } from "@/components/layout/navConfig";

const noSubscribe = () => () => {};

/**
 * Guesses where someone meant to go from the words in the address.
 *
 * Reads the address in the browser only: on the server a not-found page
 * doesn't get the real path, so rendering suggestions there made the server
 * and browser disagree (React hydration error #418, found by the suite).
 */
export default function NotFoundSuggestions() {
  const pathname = useSyncExternalStore(noSubscribe, () => window.location.pathname, () => "");
  if (!pathname) return null;
  if (pathname.startsWith("/parent")) return null;
  const words = pathname.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
  const seen = new Set<string>();
  const hits = words
    .flatMap((w) => matchNavItems(w, "staff"))
    .filter((i) => (seen.has(i.href) ? false : (seen.add(i.href), true)))
    .slice(0, 4);
  if (hits.length === 0) return null;
  return (
    <div className="mt-6">
      <p className="text-sm text-ink/70">Were you looking for:</p>
      <ul className="mt-2 flex flex-wrap justify-center gap-2">
        {hits.map((i) => (
          <li key={i.href}>
            <Link href={i.href} className="rounded-full border border-coral-light bg-white px-3 py-1.5 text-sm text-coral-dark hover:bg-coral-light">
              {i.group.icon} {i.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
