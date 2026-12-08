"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// Asks the app to draft a SparkPlay Learning idea for a child, then opens the
// draft so the educator can check and send it. Nothing reaches the family
// until they press Send on that page.
export default function SuggestForHomeButton({
  childId,
  childName,
  observationId,
  showSupportNeedsOption = false,
  className,
}: {
  childId: string;
  childName: string;
  observationId?: string;
  showSupportNeedsOption?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [includeSupportNeeds, setIncludeSupportNeeds] = useState(false);

  async function suggest() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/home-learning/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ childId, observationId, includeSupportNeeds }),
      });
      const data = (await res.json().catch(() => ({}))) as { ideaId?: string; error?: string };
      if (!res.ok || !data.ideaId) {
        setError(data.error ?? "Couldn't write an idea just now. Please try again.");
        setBusy(false);
        return;
      }
      router.push(`/home-learning/${data.ideaId}`);
    } catch {
      setError("Couldn't reach the server. Check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <div className={className}>
      <button
        type="button"
        onClick={suggest}
        disabled={busy}
        className="rounded-full bg-coral-dark px-4 py-2 text-sm font-semibold text-white hover:bg-coral-deep disabled:opacity-60"
      >
        {busy ? "Writing an idea…" : `✨ Suggest a play idea for ${childName}'s family`}
      </button>
      {showSupportNeedsOption && (
        <label className="mt-2 flex items-center gap-2 text-xs text-ink/70">
          <input
            type="checkbox"
            checked={includeSupportNeeds}
            onChange={(e) => setIncludeSupportNeeds(e.target.checked)}
          />
          Take {childName}&apos;s additional needs into account (they won&apos;t be mentioned to the family)
        </label>
      )}
      {error && <p className="mt-2 text-xs text-coral-dark">{error}</p>}
      <p className="mt-1 text-[11px] text-ink/70">You&apos;ll check and edit it before anything is sent. Uses 1 credit.</p>
    </div>
  );
}
