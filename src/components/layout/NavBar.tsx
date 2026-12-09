"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { logout } from "@/app/auth/actions";
import { useWhiteNoise } from "@/components/providers/WhiteNoiseProvider";
import CommandPalette from "./CommandPalette";
import {
  NAV_GROUPS,
  ALL_NAV_ITEMS,
  RECENT_KEY,
  canSeeNavItem,
  findNavItem,
  matchNavItems,
  type NavItem,
  type NavRole,
} from "./navConfig";

export type { NavRole };

const MAX_FAVOURITES = 6;
const MAX_RECENT = 6;
const DEFAULT_OPEN = ["today", "front-desk"];

export default function NavBar({
  email,
  role,
  hasFamilyView = false,
  isResponsiblePerson = false,
}: {
  email: string;
  role: NavRole;
  hasFamilyView?: boolean;
  isResponsiblePerson?: boolean;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [favourites, setFavourites] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<string[]>(DEFAULT_OPEN);
  const navRef = useRef<HTMLElement>(null);
  const { playing, stop } = useWhiteNoise();

  // Favourites, open groups and recent pages live in this browser only, keyed
  // by account so two staff sharing a tablet don't see each other's. Storage
  // can throw (private mode, blocked storage): fall back to defaults.
  const favKey = `sparkplay:nav-favourites:${email}`;
  const groupsKey = `sparkplay:nav-groups:${email}`;
  // Read on mount, not in a lazy initializer: localStorage doesn't exist
  // during SSR, so initialising from it would cause a hydration mismatch.
  useEffect(() => {
    const read = (key: string): string[] | null => {
      try {
        const raw = window.localStorage.getItem(key);
        const parsed: unknown = raw ? JSON.parse(raw) : null;
        return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : null;
      } catch {
        return null;
      }
    };
    /* eslint-disable react-hooks/set-state-in-effect -- see comment above */
    setFavourites((read(favKey) ?? []).slice(0, MAX_FAVOURITES));
    setExpanded(read(groupsKey) ?? DEFAULT_OPEN);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [favKey, groupsKey]);

  const save = useCallback((key: string, value: string[]) => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Not persisted; still applies for this visit.
    }
  }, []);

  // Remember recently opened tools for the Ctrl+K palette, and close the
  // mobile drawer whenever the page changes.
  const current = findNavItem(pathname);
  useEffect(() => {
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- route change closes the drawer */
    setOpen(false);
    if (!current) return;
    try {
      const key = RECENT_KEY(email);
      const raw = window.localStorage.getItem(key);
      const list: unknown = raw ? JSON.parse(raw) : [];
      const prev = Array.isArray(list) ? list.filter((v): v is string => typeof v === "string") : [];
      save(key, [current.href, ...prev.filter((h) => h !== current.href)].slice(0, MAX_RECENT));
    } catch {
      // ignore
    }
  }, [pathname, current, email, save]);

  // Bring the current page's menu entry into view (the menu is long).
  useEffect(() => {
    const el = navRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
    el?.scrollIntoView({ block: "nearest" });
  }, [pathname]);

  // Mobile drawer: Escape closes it, and the page behind doesn't scroll.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  function toggleFavourite(href: string) {
    setFavourites((cur) => {
      const next = cur.includes(href)
        ? cur.filter((h) => h !== href)
        : cur.length >= MAX_FAVOURITES
          ? cur
          : [...cur, href];
      save(favKey, next);
      return next;
    });
  }

  function toggleGroup(id: string) {
    setExpanded((cur) => {
      const next = cur.includes(id) ? cur.filter((g) => g !== id) : [...cur, id];
      save(groupsKey, next);
      return next;
    });
  }

  const searching = query.trim() !== "";
  const visibleGroups = useMemo(() => {
    const matches = searching ? new Set(matchNavItems(query, role, isResponsiblePerson).map((i) => i.href)) : null;
    return NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => canSeeNavItem(item, role, isResponsiblePerson) && (!matches || matches.has(item.href))),
    })).filter((group) => group.items.length > 0);
  }, [role, isResponsiblePerson, query, searching]);

  const visibleItems = useMemo(() => ALL_NAV_ITEMS.filter((i) => canSeeNavItem(i, role, isResponsiblePerson)), [role, isResponsiblePerson]);
  const favouriteItems = favourites
    .map((href) => visibleItems.find((item) => item.href === href))
    .filter((item): item is (typeof ALL_NAV_ITEMS)[number] => Boolean(item));

  const renderItem = (item: NavItem, keyPrefix: string) => {
    const active = current?.href === item.href;
    const pinned = favourites.includes(item.href);
    const full = !pinned && favourites.length >= MAX_FAVOURITES;
    return (
      <div key={`${keyPrefix}${item.href}`} className="group relative flex items-center">
        <Link
          href={item.href}
          aria-current={active && keyPrefix === "" ? "page" : undefined}
          onClick={() => {
            setOpen(false);
            setQuery("");
          }}
          className={`flex flex-1 items-center border-l-2 px-4 py-2.5 pr-11 text-sm pointer-fine:py-2 font-medium transition-colors ${
            active
              ? "border-coral bg-coral-light text-coral-dark"
              : "border-transparent text-ink/70 hover:bg-coral-light/50 hover:text-coral-dark"
          }`}
        >
          {item.label}
        </Link>
        <button
          type="button"
          onClick={() => toggleFavourite(item.href)}
          disabled={full}
          aria-pressed={pinned}
          aria-label={pinned ? `Remove ${item.label} from favourites` : `Add ${item.label} to favourites`}
          title={full ? `You can pin up to ${MAX_FAVOURITES} favourites` : pinned ? "Unpin" : "Pin to favourites"}
          className={`absolute right-1 flex h-9 w-9 items-center justify-center rounded-lg text-base transition-opacity disabled:cursor-not-allowed disabled:opacity-20 ${
            pinned
              ? "text-coral opacity-100"
              : "text-ink/70 opacity-100 hover:text-coral pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus:opacity-100"
          }`}
        >
          {pinned ? "★" : "☆"}
        </button>
      </div>
    );
  };

  const sidebar = (
    <aside className="flex h-full w-64 flex-shrink-0 flex-col border-r border-coral-light bg-white md:w-56">
      {/* Logo (desktop only; mobile has the top bar) */}
      <div className="hidden border-b border-coral-light px-4 py-4 md:block">
        <Link href="/dashboard" className="font-display flex items-center gap-1.5 text-xl font-semibold text-coral-dark">
          <span aria-hidden>✨</span> DR. SparkPlay
        </Link>
      </div>

      {/* Find a tool: typing filters the menu; Enter searches the service's records */}
      <form method="GET" action="/search" className="border-b border-coral-light px-3 py-2">
        <div className="relative">
          <input
            type="search"
            name="q"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a tool or search…"
            aria-label="Find a tool, or press Enter to search records"
            className="w-full rounded-lg border border-coral-light bg-white/70 px-3 py-1.5 pr-12 text-xs text-ink placeholder-ink/30 focus:border-coral focus:outline-none focus:ring-1 focus:ring-coral"
          />
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            title="Jump to any tool (Ctrl+K)"
            className="absolute right-1.5 top-1/2 hidden -translate-y-1/2 rounded border border-ink/15 px-1 text-[10px] text-ink/70 hover:text-coral-dark md:pointer-fine:block"
          >
            Ctrl K
          </button>
        </div>
        {searching && <p className="mt-1 px-1 text-[10px] text-ink/70">Press Enter to search records instead</p>}
      </form>

      {/* Nav groups */}
      <nav ref={navRef} className="flex-1 overflow-y-auto py-2" aria-label="Main menu">
        {!searching && (
          <div className="mb-2">
            <p className="px-4 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-widest text-coral-dark">★ Favourites</p>
            {favouriteItems.length > 0 ? (
              favouriteItems.map((item) => renderItem(item, "fav-"))
            ) : (
              <p className="px-4 py-1 text-xs text-ink/70">Tap ☆ next to any tool to pin it here.</p>
            )}
          </div>
        )}

        {visibleGroups.length === 0 && (
          <p className="px-4 py-2 text-xs text-ink/70">No tools match. Press Enter to search records.</p>
        )}

        {visibleGroups.map((group) => {
          // Searching shows every match; otherwise the group holding the
          // current page is always open so you can see where you are.
          const isOpen = searching || expanded.includes(group.id) || current?.group.id === group.id;
          const panelId = `nav-group-${group.id}`;
          return (
            <div key={group.id} className="mb-1">
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                aria-expanded={isOpen}
                aria-controls={panelId}
                disabled={searching}
                className="flex w-full items-center justify-between px-4 pb-1 pt-2 text-left text-[10px] font-semibold uppercase tracking-widest text-ink/70 hover:text-coral-dark disabled:cursor-default"
              >
                <span className="flex items-center gap-1.5">
                  <span aria-hidden className="text-xs not-italic tracking-normal">{group.icon}</span>
                  {group.label}
                </span>
                <span aria-hidden className={`text-ink/70 transition-transform ${isOpen ? "rotate-90" : ""}`}>›</span>
              </button>
              {isOpen && <div id={panelId}>{group.items.map((item) => renderItem(item, ""))}</div>}
            </div>
          );
        })}
      </nav>

      {/* White noise playing indicator */}
      {playing && (
        <div className="mx-3 mb-2 flex items-center justify-between rounded-xl bg-sage-light px-3 py-2">
          <div className="flex items-center gap-1.5">
            <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-sage" />
            <span className="text-xs font-medium text-sage-dark">White noise on</span>
          </div>
          <button type="button" onClick={stop} className="text-xs text-sage-dark/60 hover:text-sage-dark" aria-label="Stop white noise">
            ■ Stop
          </button>
        </div>
      )}

      {/* Footer */}
      <div className="border-t border-coral-light px-4 py-3">
        <p className="mb-2 truncate text-xs text-ink/70">{email}</p>
        {hasFamilyView && (
          <Link href="/parent" className="mb-1 block w-full rounded-md px-3 py-1.5 text-left text-sm font-semibold text-coral-dark hover:bg-coral-light/40">
            Family view →
          </Link>
        )}
        <Link href="/security" className="mb-1 block w-full rounded-md px-3 py-1.5 text-left text-sm font-medium text-ink/70 hover:bg-coral-light/40">
          🔐 Two-step login
        </Link>
        <form action={logout}>
          <button type="submit" className="w-full rounded-md px-3 py-1.5 text-left text-sm font-medium text-sage-dark hover:bg-sage-light">
            Log out
          </button>
        </form>
      </div>
    </aside>
  );

  // The four things staff reach for most on a phone, plus the full menu.
  const quick = [
    { href: "/dashboard", label: "Home", icon: "🏠" },
    { href: "/signin", label: "Sign in", icon: "🚪" },
    { href: "/attendance", label: "Roll call", icon: "✅" },
    { href: "/observations", label: "Observe", icon: "📸" },
  ];

  return (
    <>
      <CommandPalette email={email} role={role} isResponsiblePerson={isResponsiblePerson} open={paletteOpen} onOpenChange={setPaletteOpen} />

      {/* Desktop: static sidebar */}
      <div className="hidden md:sticky md:top-0 md:flex md:h-screen md:flex-col print:hidden">{sidebar}</div>

      {/* Mobile: fixed top bar + slide-in drawer + bottom quick bar */}
      <div className="md:hidden print:hidden">
        <div className="fixed inset-x-0 top-0 z-50 flex h-12 items-center justify-between border-b border-coral-light bg-white px-4">
          <Link href="/dashboard" className="font-display flex items-center gap-1.5 text-lg font-semibold text-coral-dark">
            <span aria-hidden>✨</span> DR. SparkPlay
          </Link>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Find a tool"
              className="rounded-md p-2.5 text-coral-dark hover:bg-coral-light"
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z" />
              </svg>
            </button>
            <button
              onClick={() => setOpen(!open)}
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              className="rounded-md p-2.5 text-coral-dark hover:bg-coral-light"
            >
              {open ? (
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {open && <div className="fixed inset-x-0 bottom-14 top-12 z-30 bg-black/30" onClick={() => setOpen(false)} aria-hidden />}

        <div
          className={`fixed left-0 top-12 z-40 transition-transform duration-200 ${open ? "translate-x-0" : "-translate-x-full"}`}
          style={{ bottom: "calc(3.5rem + env(safe-area-inset-bottom))" }}
          aria-hidden={!open}
          inert={!open}
        >
          {sidebar}
        </div>

        <nav
          aria-label="Quick menu"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-coral-light bg-white pb-[env(safe-area-inset-bottom)]"
        >
          <ul className="flex h-14 items-stretch justify-around">
            {quick.map((q) => {
              const active = current?.href === q.href;
              return (
                <li key={q.href} className="flex-1">
                  <Link
                    href={q.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${active ? "text-coral-dark" : "text-ink/70"}`}
                  >
                    <span aria-hidden className="text-lg leading-none">{q.icon}</span>
                    {q.label}
                  </Link>
                </li>
              );
            })}
            <li className="flex-1">
              <button
                type="button"
                onClick={() => setOpen(!open)}
                className={`flex h-full w-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${open ? "text-coral-dark" : "text-ink/70"}`}
              >
                <span aria-hidden className="text-lg leading-none">☰</span>
                Menu
              </button>
            </li>
          </ul>
        </nav>
      </div>
    </>
  );
}
