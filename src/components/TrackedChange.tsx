import { wordDiff } from "@/lib/wordDiff";

/**
 * Shows one line's change like tracked changes in Word: removed words struck
 * through in red, added words underlined in green, everything else as-is.
 * Colours are backed by strike/underline so the meaning doesn't rely on colour.
 */
export default function TrackedChange({ before, after }: { before: string; after: string }) {
  if (!before && after) {
    return (
      <p className="text-sm">
        <span className="mr-1 text-xs font-semibold text-sage-dark">New:</span>
        <ins className="bg-sage-light text-ink underline decoration-sage-dark decoration-2">{after}</ins>
      </p>
    );
  }
  if (before && !after) {
    return (
      <p className="text-sm">
        <span className="mr-1 text-xs font-semibold text-coral-dark">Removed:</span>
        <del className="bg-coral-light/60 text-ink/70 line-through decoration-coral-dark">{before}</del>
      </p>
    );
  }
  return (
    <p className="text-sm leading-relaxed">
      {wordDiff(before, after).map((part, i) =>
        part.kind === "same" ? (
          <span key={i}>{part.text}</span>
        ) : part.kind === "removed" ? (
          <del key={i} className="bg-coral-light/60 text-ink/70 line-through decoration-coral-dark" aria-label={`removed: ${part.text}`}>
            {part.text}
          </del>
        ) : (
          <ins key={i} className="bg-sage-light text-ink underline decoration-sage-dark decoration-2" aria-label={`added: ${part.text}`}>
            {part.text}
          </ins>
        ),
      )}
    </p>
  );
}
