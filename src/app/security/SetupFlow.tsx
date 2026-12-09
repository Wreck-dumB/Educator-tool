"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { confirmSetup, startSetup, type SetupStart } from "./actions";
import { errorBannerClass, primaryButtonClass, secondaryButtonClass } from "@/lib/ui";

export default function SetupFlow({ label, doneHref }: { label: string; doneHref: string }) {
  const router = useRouter();
  const [setup, setSetup] = useState<SetupStart | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  if (!setup?.factorId) {
    return (
      <div>
        <button
          type="button"
          disabled={pending}
          className={primaryButtonClass}
          onClick={() =>
            start(async () => {
              setError("");
              const r = await startSetup();
              if (r.error) setError(r.error);
              else setSetup(r);
            })
          }
        >
          {pending ? "Starting…" : label}
        </button>
        {(error || setup?.error) && <p role="alert" className={errorBannerClass}>{error || setup?.error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ol className="list-decimal space-y-2 pl-5 text-sm text-ink/80">
        <li>Install an authenticator app on your phone if you don&apos;t have one (Google Authenticator, Microsoft Authenticator, 1Password or similar).</li>
        <li>In the app, add an account and scan this code.</li>
      </ol>
      {/* eslint-disable-next-line @next/next/no-img-element -- QR code is an inline SVG data URL */}
      <img src={setup.qr} alt="QR code to add DR. SparkPlay to your authenticator app" width={200} height={200} className="mx-auto rounded-xl border border-coral-light bg-white p-2" />
      <details className="text-sm text-ink/70">
        <summary className="cursor-pointer">Can&apos;t scan? Type this key instead</summary>
        <code className="mt-2 block break-all rounded-lg bg-cream px-3 py-2 font-mono text-ink">{setup.secret}</code>
      </details>
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            setError("");
            const r = await confirmSetup(setup.factorId!, code);
            if (r.error) setError(r.error);
            else router.push(doneHref);
          });
        }}
      >
        <label htmlFor="setup-code" className="block text-sm font-medium text-ink">3. Type the 6-digit code the app shows</label>
        <input
          id="setup-code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={9}
          required
          className="w-full rounded-xl border border-coral-light px-4 py-3 text-center font-mono text-2xl tracking-[0.4em] text-ink focus:border-coral focus:outline-none"
        />
        {error && <p role="alert" className={errorBannerClass}>{error}</p>}
        <div className="flex gap-2">
          <button type="submit" disabled={pending} className={primaryButtonClass}>{pending ? "Checking…" : "Turn on"}</button>
          <button type="button" className={secondaryButtonClass} onClick={() => { setSetup(null); setCode(""); setError(""); }}>Cancel</button>
        </div>
      </form>
    </div>
  );
}
