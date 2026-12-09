"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * Shows `?failed=<reason>` (set by `failBack` / `ensureSaved` in
 * src/lib/actionError.ts) at the top of the page, so a save the database
 * refused is never silent. Dismissing it removes the parameter.
 */
export default function ActionFailedBanner() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const failed = params.get("failed");
  if (!failed) return null;

  function dismiss() {
    const next = new URLSearchParams(params.toString());
    next.delete("failed");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  return (
    <div
      role="alert"
      className="mb-5 flex items-start gap-3 rounded-2xl border border-coral-dark/40 bg-coral-light px-4 py-3 text-sm text-ink print:hidden"
    >
      <span aria-hidden="true" className="font-bold text-coral-deep">!</span>
      <p className="flex-1">
        <strong className="text-coral-deep">Not saved.</strong> {failed}
      </p>
      <button
        type="button"
        onClick={dismiss}
        className="rounded-lg px-2 py-0.5 text-xs font-semibold text-coral-deep underline hover:bg-white/60"
      >
        Dismiss
      </button>
    </div>
  );
}
