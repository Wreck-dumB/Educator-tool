"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ALL_NAV_ITEMS, matchNavItems, RECENT_KEY, type NavRole } from "./navConfig";

/**
 * Jump to any tool from anywhere: Ctrl+K (⌘K on a Mac), or "/" when not typing
 * in a field. Arrow keys move, Enter opens. The last row searches the service's
 * records instead. With nothing typed it lists recently opened tools.
 */
export default function CommandPalette({
  email,
  role,
  isResponsiblePerson = false,
  open,
  onOpenChange,
}: {
  email: string;
  role: NavRole;
  isResponsiblePerson?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const typing = !!target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
      if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === "/" && !typing && !open) {
        e.preventDefault();
        onOpenChange(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (!open) return;
    try {
      const raw = window.localStorage.getItem(RECENT_KEY(email));
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      /* eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage only exists in the browser */
      setRecent(Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : []);
    } catch {
      setRecent([]);
    }
    setQuery("");
    setIndex(0);
    const t = window.setTimeout(() => inputRef.current?.focus(), 10);
    return () => window.clearTimeout(t);
  }, [open, email]);

  const results = useMemo(() => {
    if (query.trim()) return matchNavItems(query, role, isResponsiblePerson).slice(0, 12);
    const visible = matchNavItems("", role, isResponsiblePerson);
    const recents = recent
      .map((href) => visible.find((i) => i.href === href))
      .filter((i): i is (typeof ALL_NAV_ITEMS)[number] => Boolean(i));
    return recents.length ? recents : visible.slice(0, 8);
  }, [query, role, isResponsiblePerson, recent]);

  const rows = query.trim() ? results.length + 1 : results.length;

  function go(i: number) {
    onOpenChange(false);
    if (i < results.length) router.push(results[i].href);
    else router.push(`/search?q=${encodeURIComponent(query.trim())}`);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIndex((i) => (i + 1) % Math.max(rows, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIndex((i) => (i - 1 + rows) % Math.max(rows, 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (rows > 0) go(Math.min(index, rows - 1));
    } else if (e.key === "Escape") {
      onOpenChange(false);
    }
  }

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-row="${index}"]`)?.scrollIntoView({ block: "nearest" });
  }, [index]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center bg-ink/30 px-4 pt-[12vh] print:hidden"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onOpenChange(false);
      }}
    >
      <div role="dialog" aria-modal="true" aria-label="Go to a tool" className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
          }}
          onKeyDown={onKeyDown}
          placeholder="Where to? Try “incident”, “WWCC”, “fire drill”…"
          aria-label="Search tools"
          aria-controls="command-results"
          aria-activedescendant={rows ? `cmd-row-${Math.min(index, rows - 1)}` : undefined}
          className="w-full border-b border-coral-light px-4 py-3 text-base text-ink placeholder-ink/30 focus:outline-none"
        />
        {!query.trim() && (
          <p className="px-4 pt-2 text-[10px] font-semibold uppercase tracking-widest text-ink/70">
            {recent.length ? "Recently opened" : "Suggestions"}
          </p>
        )}
        <ul id="command-results" ref={listRef} role="listbox" className="max-h-80 overflow-y-auto py-1">
          {results.map((item, i) => (
            <li
              key={item.href}
              id={`cmd-row-${i}`}
              data-row={i}
              role="option"
              aria-selected={i === index}
              onMouseEnter={() => setIndex(i)}
              onClick={() => go(i)}
              className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-2 text-sm ${
                i === index ? "bg-coral-light text-coral-dark" : "text-ink/80"
              }`}
            >
              <span className="flex items-center gap-2">
                <span aria-hidden>{item.group.icon}</span>
                <span className="font-medium">{item.label}</span>
              </span>
              <span className="text-xs text-ink/70">{item.group.label}</span>
            </li>
          ))}
          {query.trim() && (
            <li
              id={`cmd-row-${results.length}`}
              data-row={results.length}
              role="option"
              aria-selected={index === results.length}
              onMouseEnter={() => setIndex(results.length)}
              onClick={() => go(results.length)}
              className={`cursor-pointer px-4 py-2 text-sm ${index === results.length ? "bg-coral-light text-coral-dark" : "text-ink/70"}`}
            >
              🔎 Search records for “{query.trim()}”
            </li>
          )}
        </ul>
        <p className="border-t border-coral-light px-4 py-2 text-[11px] text-ink/70">
          ↑↓ to move · Enter to open · Esc to close
        </p>
      </div>
    </div>
  );
}
