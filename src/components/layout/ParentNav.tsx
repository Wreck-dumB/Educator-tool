"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// The parent app's five sections. Each existing parent page belongs to one,
// so the right tab stays highlighted on the page a family lands on from a
// notification link, not just on the section's own hub page.
const SECTIONS = [
  { href: "/parent", label: "Home", icon: "🏠", matches: ["/parent/play", "/parent/ideas"] },
  {
    href: "/parent/our-day",
    label: "Our day",
    icon: "🌈",
    matches: ["/parent/diary", "/parent/observations", "/parent/wall"],
  },
  { href: "/parent/messages", label: "Messages", icon: "💬", matches: [] as string[] },
  {
    href: "/parent/requests",
    label: "Forms",
    icon: "✍️",
    matches: ["/parent/feedback", "/parent/permission-slips", "/parent/absences", "/parent/casual-days", "/parent/enrolment", "/parent/records"],
  },
  {
    href: "/parent/my-child",
    label: "My child",
    icon: "🧒",
    matches: ["/parent/file", "/parent/behaviour-support"],
  },
];

function isActive(pathname: string, section: (typeof SECTIONS)[number]) {
  if (section.href === "/parent") {
    return pathname === "/parent" || section.matches.some((m) => pathname === m || pathname.startsWith(`${m}/`));
  }
  if (pathname === section.href || pathname.startsWith(`${section.href}/`)) return true;
  return section.matches.some((m) => pathname === m || pathname.startsWith(`${m}/`));
}

export function ParentTopNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Parent menu" className="hidden items-center gap-1 md:flex">
      {SECTIONS.map((s) => {
        const active = isActive(pathname, s);
        return (
          <Link
            key={s.href}
            href={s.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-full px-3 py-1 text-sm font-medium transition-colors ${
              active ? "bg-coral-light text-coral-dark" : "text-ink/70 hover:bg-coral-light hover:text-coral-dark"
            }`}
          >
            {s.label === "Forms" ? "Forms & requests" : s.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function ParentBottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Parent menu"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-coral-light bg-white pb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
    >
      <ul className="mx-auto flex max-w-3xl justify-around">
        {SECTIONS.map((s) => {
          const active = isActive(pathname, s);
          return (
            <li key={s.href} className="flex-1">
              <Link
                href={s.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
                  active ? "text-coral-dark" : "text-ink/70"
                }`}
              >
                <span aria-hidden className="text-lg leading-none">
                  {s.icon}
                </span>
                {s.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
