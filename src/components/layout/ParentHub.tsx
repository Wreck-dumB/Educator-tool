import Link from "next/link";
import { cardClass } from "@/lib/ui";

export type ParentHubLink = {
  href: string;
  label: string;
  description: string;
  icon: string;
};

// A section landing page in the parent app: a short heading and one large,
// tappable card per page in that section.
export default function ParentHub({
  title,
  intro,
  links,
}: {
  title: string;
  intro: string;
  links: ParentHubLink[];
}) {
  return (
    <div>
      <h1 className="font-display text-3xl font-semibold text-coral-dark">{title}</h1>
      <p className="mt-1 text-sm text-ink/60">{intro}</p>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className={`flex h-full items-start gap-3 p-4 transition-colors hover:border-coral ${cardClass}`}
            >
              <span aria-hidden className="text-2xl leading-none">
                {l.icon}
              </span>
              <span>
                <span className="block font-display text-lg font-semibold text-ink">{l.label}</span>
                <span className="mt-0.5 block text-sm text-ink/60">{l.description}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
