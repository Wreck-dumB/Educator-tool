import { cardClass } from "@/lib/ui";

/** Shown instead of fee information to staff who aren't allowed to see it. */
export default function FeesPrivateNotice() {
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="font-display text-2xl font-bold text-ink">Invoices</h1>
      <div className={`mt-4 p-5 ${cardClass}`}>
        <p className="font-semibold text-ink">Family fees are private.</p>
        <p className="mt-1 text-sm text-ink/70">
          Only the Director, the 2IC and Responsible Persons can see invoices and fees. If you need to answer a
          family&apos;s question about fees, ask one of them.
        </p>
      </div>
    </div>
  );
}
