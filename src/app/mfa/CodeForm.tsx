"use client";

import { useActionState } from "react";
import { verifyLoginCode } from "./actions";
import { errorBannerClass, primaryButtonClass } from "@/lib/ui";

export default function CodeForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(verifyLoginCode, undefined);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="next" value={next} />
      <label htmlFor="mfa-code" className="block text-sm font-medium text-ink">6-digit code</label>
      <input
        id="mfa-code"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 \-]*"
        maxLength={9}
        required
        autoFocus
        className="w-full rounded-xl border border-coral-light px-4 py-3 text-center font-mono text-2xl tracking-[0.4em] text-ink focus:border-coral focus:outline-none"
      />
      {state?.error && <p role="alert" className={errorBannerClass}>{state.error}</p>}
      <button type="submit" disabled={pending} className={`w-full ${primaryButtonClass}`}>
        {pending ? "Checking…" : "Continue"}
      </button>
    </form>
  );
}
