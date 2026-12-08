"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { logout } from "@/app/auth/actions";
import { useWhiteNoise } from "@/components/providers/WhiteNoiseProvider";

type NavItem = {
  href: string;
  label: string;
  /** Manager-only tools (Director/2IC). Hidden from regular staff's menu.
   *  UX only — each page still enforces its own access check. */
  manager?: boolean;
};

type NavGroup = { label: string; items: NavItem[] };

export type NavRole = "director" | "2ic" | "staff" | null;

const MAX_FAVOURITES = 6;

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Front Desk",
    items: [
      { href: "/signin", label: "Sign In / Out" },
      { href: "/onsite", label: "On Site Board" },
      { href: "/attendance", label: "Roll Call" },
      { href: "/casual-days", label: "Casual Days" },
      { href: "/visitor-log", label: "Visitor Log" },
    ],
  },
  {
    label: "Today",
    items: [
      { href: "/dashboard", label: "Dashboard" },
      { href: "/digest", label: "Daily Digest" },
      { href: "/follow-ups", label: "Follow-ups" },
      { href: "/day-plan", label: "Day Plan" },
      { href: "/handover", label: "Shift Handover" },
    ],
  },
  {
    label: "Educator Tools",
    items: [
      { href: "/generate", label: "Generate Activity" },
      { href: "/brain-breaks", label: "Brain Breaks" },
      { href: "/activities", label: "Activities" },
      { href: "/library", label: "Community Library" },
      { href: "/observations", label: "Observations" },
      { href: "/programming", label: "Programming Workspace" },
      { href: "/programs", label: "Programs" },
      { href: "/milestones", label: "Milestones" },
      { href: "/transitions", label: "Transition Statements" },
      { href: "/materials", label: "Materials" },
      { href: "/recipes", label: "Recipes" },
      { href: "/recipes/meal-planner", label: "Meal Planner" },
      { href: "/worksheets", label: "Printable Sheets" },
      { href: "/worksheets/ready", label: "Ready-to-print Sheets" },
      { href: "/auslan", label: "Auslan Dictionary" },
      { href: "/posters", label: "Posters & Fliers" },
      { href: "/white-noise", label: "White Noise" },
    ],
  },
  {
    label: "Enrolments",
    items: [
      { href: "/children", label: "Children" },
      { href: "/rooms", label: "Rooms" },
      { href: "/occupancy", label: "Occupancy", manager: true },
      { href: "/waiting-list", label: "Waiting List", manager: true },
    ],
  },
  {
    label: "Daily Forms",
    items: [
      { href: "/incident-reports", label: "Incidents" },
      { href: "/notifications", label: "Regulator Notifications" },
      { href: "/drills", label: "Emergency Drills" },
      { href: "/transport", label: "Transport" },
      { href: "/medication-log", label: "Medication Log" },
      { href: "/safety-checks", label: "Safety Checks" },
      { href: "/complaints", label: "Complaints" },
      { href: "/permission-slips", label: "Permission Slips" },
      { href: "/excursions", label: "Excursions" },
      { href: "/health-plans", label: "Health Plans" },
      { href: "/forms", label: "Document Templates", manager: true },
      { href: "/sleep", label: "Sleep Chart" },
      { href: "/food", label: "Food Chart" },
      { href: "/nappy", label: "Nappy Chart" },
      { href: "/physical-activity", label: "Physical Activity & Nutrition" },
      { href: "/behaviour-support", label: "Behaviour Support Plans" },
    ],
  },
  {
    label: "Centre Information",
    items: [
      { href: "/noticeboard", label: "Compliance Noticeboard" },
      { href: "/policies", label: "Policies" },
      { href: "/safe-work-procedures", label: "Safe Work" },
      { href: "/qip", label: "QIP" },
      { href: "/qip/checkin", label: "QIP Check-in" },
      { href: "/nqs", label: "NQS Self-Assessment", manager: true },
      { href: "/risk-assessments", label: "Risk Assessments" },
      { href: "/import", label: "Import & Review", manager: true },
    ],
  },
  {
    label: "Family",
    items: [
      { href: "/messages", label: "Messages" },
      { href: "/wall", label: "Community Wall" },
    ],
  },
  {
    label: "Professional Development",
    items: [
      { href: "/reflections", label: "Reflections" },
      { href: "/pd-hours", label: "PD Hours" },
    ],
  },
  {
    label: "Administration",
    items: [
      { href: "/staff", label: "Staff", manager: true },
      { href: "/staff/roster", label: "Staff Roster" },
      { href: "/staff/roster/leave", label: "Leave Calendar" },
      { href: "/compliance", label: "Compliance Tracker", manager: true },
      { href: "/devices", label: "Centre Devices" },
      { href: "/record-requests", label: "Record Requests", manager: true },
      { href: "/closures", label: "Service Closures" },
      { href: "/broadcasts", label: "Broadcasts" },
      { href: "/invoices", label: "Invoices", manager: true },
      { href: "/ccs-estimator", label: "CCS Estimator", manager: true },
      { href: "/settings/sparkplay-learning", label: "SparkPlay Learning", manager: true },
      { href: "/billing", label: "Billing", manager: true },
      { href: "/settings", label: "Service Settings", manager: true },
    ],
  },
];

export default function NavBar({ email, role, hasFamilyView = false }: { email: string; role: NavRole; hasFamilyView?: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [favourites, setFavourites] = useState<string[]>([]);
  const { playing, stop } = useWhiteNoise();

  // Regular staff see a shorter menu. A null role (e.g. the service owner
  // without a membership row) keeps the full menu, matching getShiftAccess.
  const isManager = role !== "staff";

  // Favourites live in this browser only, keyed by account so two staff
  // sharing a tablet don't see each other's pins. Storage can throw
  // (private mode, blocked storage) — fall back to no favourites.
  const storageKey = `sparkplay:nav-favourites:${email}`;
  // Read on mount, not in a lazy initializer: localStorage doesn't exist
  // during SSR, so initialising from it would cause a hydration mismatch
  // (same reasoning as InstallPrompt.tsx).
  useEffect(() => {
    let stored: string[] = [];
    try {
      const raw = window.localStorage.getItem(storageKey);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        stored = parsed.filter((v): v is string => typeof v === "string").slice(0, MAX_FAVOURITES);
      }
    } catch {
      stored = [];
    }
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- see comment above */
    setFavourites(stored);
  }, [storageKey]);

  function toggleFavourite(href: string) {
    setFavourites((current) => {
      const next = current.includes(href)
        ? current.filter((h) => h !== href)
        : current.length >= MAX_FAVOURITES
          ? current
          : [...current, href];
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Not persisted; the pin still applies for this visit.
      }
      return next;
    });
  }

  const visibleGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return NAV_GROUPS.map((group) => ({
      label: group.label,
      items: group.items.filter(
        (item) =>
          (isManager || !item.manager) &&
          (q === "" || item.label.toLowerCase().includes(q) || group.label.toLowerCase().includes(q)),
      ),
    })).filter((group) => group.items.length > 0);
  }, [isManager, query]);

  const allVisibleItems = useMemo(
    () => NAV_GROUPS.flatMap((g) => g.items).filter((item) => isManager || !item.manager),
    [isManager],
  );
  const favouriteItems = favourites
    .map((href) => allVisibleItems.find((item) => item.href === href))
    .filter((item): item is NavItem => Boolean(item));

  const renderItem = (item: NavItem, keyPrefix: string) => {
    // A longer menu path wins, so /settings/sparkplay-learning doesn't also light up Service Settings.
    const active =
      pathname.startsWith(item.href) &&
      !allVisibleItems.some((other) => other.href.length > item.href.length && other.href.startsWith(item.href) && pathname.startsWith(other.href));
    const pinned = favourites.includes(item.href);
    const full = !pinned && favourites.length >= MAX_FAVOURITES;
    return (
      <div key={`${keyPrefix}${item.href}`} className="group relative flex items-center">
        <Link
          href={item.href}
          onClick={() => {
            setOpen(false);
            setQuery("");
          }}
          className={`flex flex-1 items-center border-l-2 px-4 py-2 pr-9 text-sm font-medium transition-colors ${
            active
              ? "border-coral bg-coral-light text-coral-dark"
              : "border-transparent text-ink/60 hover:bg-coral-light/50 hover:text-coral-dark"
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
          className={`absolute right-2 rounded px-1 text-sm transition-opacity disabled:cursor-not-allowed disabled:opacity-20 ${
            pinned
              ? "text-coral opacity-100"
              : "text-ink/30 opacity-100 hover:text-coral md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100"
          }`}
        >
          {pinned ? "★" : "☆"}
        </button>
      </div>
    );
  };

  const sidebar = (
    <aside className="flex h-full w-56 flex-shrink-0 flex-col border-r border-coral-light bg-white">
      {/* Logo */}
      <div className="border-b border-coral-light px-4 py-4">
        <Link
          href="/dashboard"
          onClick={() => setOpen(false)}
          className="font-display flex items-center gap-1.5 text-xl font-semibold text-coral-dark"
        >
          <span aria-hidden>✨</span> DR. SparkPlay
        </Link>
      </div>

      {/* Find a tool: typing filters the menu; Enter searches the service's records */}
      <form method="GET" action="/search" className="border-b border-coral-light px-3 py-2">
        <input
          type="search"
          name="q"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Find a tool or search…"
          aria-label="Find a tool, or press Enter to search records"
          className="w-full rounded-lg border border-coral-light bg-white/70 px-3 py-1.5 text-xs text-ink placeholder-ink/30 focus:border-coral focus:outline-none focus:ring-1 focus:ring-coral"
        />
        {query.trim() !== "" && (
          <p className="mt-1 px-1 text-[10px] text-ink/40">Press Enter to search records instead</p>
        )}
      </form>

      {/* Nav groups */}
      <nav className="flex-1 overflow-y-auto py-3" aria-label="Main menu">
        {query.trim() === "" && (
          <div className="mb-4">
            <p className="px-4 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-widest text-coral-dark/70">
              ★ Favourites
            </p>
            {favouriteItems.length > 0 ? (
              favouriteItems.map((item) => renderItem(item, "fav-"))
            ) : (
              <p className="px-4 py-1 text-xs text-ink/40">Tap ☆ next to any tool to pin it here.</p>
            )}
          </div>
        )}

        {visibleGroups.length === 0 && (
          <p className="px-4 py-2 text-xs text-ink/50">No tools match. Press Enter to search records.</p>
        )}

        {visibleGroups.map((group) => (
          <div key={group.label} className="mb-4">
            <p className="px-4 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-widest text-ink/40">
              {group.label}
            </p>

            {group.items.map((item) => renderItem(item, ""))}
          </div>
        ))}
      </nav>

      {/* White noise playing indicator */}
      {playing && (
        <div className="mx-3 mb-2 flex items-center justify-between rounded-xl bg-sage-light px-3 py-2">
          <div className="flex items-center gap-1.5">
            <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-sage" />
            <span className="text-xs font-medium text-sage-dark">White noise on</span>
          </div>
          <button
            type="button"
            onClick={stop}
            className="text-xs text-sage-dark/60 hover:text-sage-dark"
            aria-label="Stop white noise"
          >
            ■ Stop
          </button>
        </div>
      )}

      {/* Footer */}
      <div className="border-t border-coral-light px-4 py-3">
        <p className="mb-2 truncate text-xs text-ink/40">{email}</p>
        {hasFamilyView && (
          <Link
            href="/parent"
            className="mb-1 block w-full rounded-md px-3 py-1.5 text-left text-sm font-semibold text-coral-dark hover:bg-coral-light/40"
          >
            Family view →
          </Link>
        )}
        <form action={logout}>
          <button
            type="submit"
            className="w-full rounded-md px-3 py-1.5 text-left text-sm font-medium text-sage-dark hover:bg-sage-light"
          >
            Log out
          </button>
        </form>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop: static sidebar */}
      <div className="hidden md:flex md:h-screen md:flex-col print:hidden">
        {sidebar}
      </div>

      {/* Mobile: fixed top bar + slide-in drawer */}
      <div className="md:hidden print:hidden">
        <div className="fixed inset-x-0 top-0 z-40 flex h-12 items-center justify-between border-b border-coral-light bg-white px-4">
          <Link href="/generate" className="font-display flex items-center gap-1.5 text-lg font-semibold text-coral-dark">
            <span aria-hidden>✨</span> DR. SparkPlay
          </Link>
          <button
            onClick={() => setOpen(!open)}
            aria-label="Toggle menu"
            className="rounded-md p-1.5 text-coral-dark hover:bg-coral-light"
          >
            {open ? (
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>

        {/* Overlay */}
        {open && (
          <div
            className="fixed inset-0 z-30 bg-black/30"
            onClick={() => setOpen(false)}
          />
        )}

        {/* Drawer */}
        <div
          className={`fixed inset-y-0 left-0 z-40 transition-transform duration-200 ${
            open ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {sidebar}
        </div>
      </div>
    </>
  );
}
