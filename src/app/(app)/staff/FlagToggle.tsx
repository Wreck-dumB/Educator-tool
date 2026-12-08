"use client";

export default function FlagToggle({
  id,
  value,
  label,
  action,
}: {
  id: string;
  value: boolean;
  label: string;
  action: (formData: FormData) => Promise<void>;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="value" value={value ? "false" : "true"} />
      <label className="flex cursor-pointer items-center gap-1.5 text-xs text-ink/70">
        <input type="checkbox" checked={value} onChange={(e) => e.target.form?.requestSubmit()} className="accent-coral" />
        {label}
      </label>
    </form>
  );
}
