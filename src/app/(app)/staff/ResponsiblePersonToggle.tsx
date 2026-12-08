"use client";

import { setResponsiblePerson } from "./actions";

export default function ResponsiblePersonToggle({ membershipId, value }: { membershipId: string; value: boolean }) {
  return (
    <form action={setResponsiblePerson}>
      <input type="hidden" name="id" value={membershipId} />
      <input type="hidden" name="value" value={value ? "false" : "true"} />
      <label className="flex cursor-pointer items-center gap-1.5 text-xs text-ink/70">
        <input
          type="checkbox"
          checked={value}
          onChange={(e) => e.target.form?.requestSubmit()}
          className="accent-coral"
        />
        Responsible Person
      </label>
    </form>
  );
}
