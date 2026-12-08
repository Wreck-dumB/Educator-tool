"use client";

import { useRouter } from "next/navigation";

export default function DateNavInput({ date, path, max, className, extraParams }: { date: string; path: string; max?: string; className?: string; extraParams?: string }) {
  const router = useRouter();
  return (
    <input
      aria-label="Choose date"
      type="date"
      defaultValue={date}
      max={max}
      onChange={(e) => {
        // Client navigation keeps the menu and scroll position instead of reloading the whole app.
        if (e.target.value) router.push(`${path}?date=${e.target.value}${extraParams ? `&${extraParams}` : ""}`);
      }}
      className={className ?? "rounded-xl border border-coral-light px-3 py-1.5 text-sm text-ink focus:border-coral focus:outline-none"}
    />
  );
}
