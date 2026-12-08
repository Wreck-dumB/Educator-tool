"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { findNavItem } from "./navConfig";

/**
 * A small "where am I" trail above every staff page: the menu group, then the
 * tool. On a page deeper than the tool's own page (a child's file, one
 * incident) the tool name links back to its list.
 */
export default function PageTrail() {
  const pathname = usePathname();
  const item = findNavItem(pathname);
  if (!item || pathname === "/dashboard") return null;
  const deeper = pathname !== item.href;
  return (
    <nav aria-label="Breadcrumb" className="mb-3 text-xs text-ink/45 print:hidden">
      <ol className="flex flex-wrap items-center gap-1">
        <li>
          <span aria-hidden>{item.group.icon}</span> {item.group.label}
        </li>
        <li aria-hidden>›</li>
        <li>
          {deeper ? (
            <Link href={item.href} className="font-medium text-coral-dark hover:underline">
              {item.label}
            </Link>
          ) : (
            <span aria-current="page" className="font-medium text-ink/60">{item.label}</span>
          )}
        </li>
        {deeper && (
          <>
            <li aria-hidden>›</li>
            <li className="text-ink/45">Details</li>
          </>
        )}
      </ol>
    </nav>
  );
}
