"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Shows `?failed=<reason>` (set by `failBack` / `ensureSaved` in
 * src/lib/actionError.ts) at the top of the page, so a save the database
 * refused is never silent. Dismissing it hides it at once and removes the
 * parameter from the address.
 *
 * Dismiss used `router.replace`, which after a server-action redirect
 * sometimes did nothing, leaving the banner stuck (found by the pre-deploy
 * suite, 2026-12-09). `history.replaceState` needs no server round trip and
 * still updates useSearchParams (Next.js "Native History API").
 */
export default function ActionFailedBanner() {
  const params = useSearchParams();
  const pathname = usePathname();
  const failed = params.get("failed");
  // The message that was dismissed. Cleared once the parameter has gone, so
  // the same failure happening again shows again.
  const [dismissedFor, setDismissedFor] = useState<string | null>(null);
  if (!failed && dismissedFor !== null) setDismissedFor(null);

  function dismiss() {
    setDismissedFor(failed);
    const next = new URLSearchParams(params.toString());
    next.delete("failed");
    const qs = next.toString();
    window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
  }

  // Submitting any form is a new attempt: clear the old failure first.
  // Otherwise a save that succeeds without redirecting left "Not saved." on
  // screen (found 2026-12-10). If the new attempt fails, failBack adds a
  // fresh ?failed= and the banner comes back.
  useEffect(() => {
    if (!failed) return;
    const onSubmit = () => dismiss();
    document.addEventListener("submit", onSubmit, true);
    return () => document.removeEventListener("submit", onSubmit, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [failed]);

  if (!failed || dismissedFor === failed) return null;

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
