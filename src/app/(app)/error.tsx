"use client";

import { useEffect } from "react";
import Link from "next/link";
import * as Sentry from "@sentry/nextjs";
import { isConnectionError } from "@/lib/networkError";

/**
 * A page inside the staff app failed. Keeping this inside the app layout means
 * the menu stays on screen, so nobody is stranded on a blank error page.
 */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const offline = isConnectionError(error);
  useEffect(() => {
    // A dropped connection isn't a bug; don't fill the error log with them.
    if (!offline) Sentry.captureException(error);
  }, [error, offline]);

  if (offline) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <div className="mb-4 text-5xl">📶</div>
        <h1 className="font-display text-2xl font-semibold text-coral-dark">The connection dropped</h1>
        <p className="mt-2 text-sm text-ink/70">
          The last thing you saved may not have gone through. Once you&apos;re back online, tap Try again and check
          it&apos;s there before entering it again.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <button
            onClick={reset}
            className="rounded-full bg-coral-dark px-5 py-2.5 text-sm font-semibold text-white hover:bg-coral-deep"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <div className="mb-4 text-5xl">⚠️</div>
      <h1 className="font-display text-2xl font-semibold text-coral-dark">This page hit a problem</h1>
      <p className="mt-2 text-sm text-ink/70">
        Nothing you saved before this was lost. Try again, or pick another tool from the menu.
      </p>
      {error.digest && <p className="mt-2 text-xs text-ink/70">Reference: {error.digest}</p>}
      <div className="mt-6 flex justify-center gap-3">
        <button
          onClick={reset}
          className="rounded-full border border-coral px-5 py-2 text-sm font-semibold text-coral-dark hover:bg-coral-light"
        >
          Try again
        </button>
        <Link href="/dashboard" className="rounded-full bg-coral-dark px-5 py-2 text-sm font-semibold text-white hover:bg-coral-deep">
          Dashboard
        </Link>
      </div>
    </div>
  );
}
