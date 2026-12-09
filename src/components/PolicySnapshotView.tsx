import type { PolicySnapshot } from "@/lib/types/database.types";
import PolicySteps from "@/components/PolicySteps";

/** Read-only view of an earlier version of a policy. */
export default function PolicySnapshotView({ snapshot }: { snapshot: PolicySnapshot }) {
  return (
    <div className="mt-1 text-sm">
      <p className="font-semibold text-ink">{snapshot.title}</p>
      {snapshot.purpose && <p className="mt-1 text-ink/80"><span className="font-medium">Purpose:</span> {snapshot.purpose}</p>}
      {snapshot.scope && <p className="mt-1 text-ink/80"><span className="font-medium">Scope:</span> {snapshot.scope}</p>}
      <PolicySteps steps={snapshot.procedure_steps ?? []} />
      {(snapshot.related_legislation ?? []).length > 0 && (
        <p className="mt-2 text-xs text-ink/70">Related: {snapshot.related_legislation.join("; ")}</p>
      )}
    </div>
  );
}
