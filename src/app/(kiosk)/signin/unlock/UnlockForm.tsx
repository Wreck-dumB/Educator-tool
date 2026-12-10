"use client";

import { useActionState } from "react";
import Link from "next/link";
import { unlockKiosk } from "../kioskLock";

export default function UnlockForm() {
  const [state, action, pending] = useActionState(unlockKiosk, undefined);
  return (
    <form action={action} className="mx-auto mt-10 max-w-sm rounded-3xl bg-white p-6 shadow-sm">
      <h1 className="font-display text-xl font-semibold text-ink">Unlock this screen</h1>
      <p className="mt-2 text-sm text-ink/70">
        Staff only. Type the password of the staff account logged in on this screen to leave the sign-in board.
      </p>
      <label htmlFor="kiosk-password" className="mt-4 block text-sm font-medium text-ink">Password</label>
      <input
        id="kiosk-password"
        name="password"
        type="password"
        autoComplete="off"
        required
        className="mt-1 w-full rounded-xl border border-coral-light px-3 py-2 text-base"
      />
      {state?.error && <p role="alert" className="mt-2 text-sm font-semibold text-coral-dark">{state.error}</p>}
      <div className="mt-4 flex items-center justify-between">
        <Link href="/signin" className="min-h-7 px-2 py-1 text-sm text-ink/70">Back to sign-in</Link>
        <button type="submit" disabled={pending} className="rounded-full bg-coral-dark px-5 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {pending ? "Checking…" : "Unlock"}
        </button>
      </div>
    </form>
  );
}
