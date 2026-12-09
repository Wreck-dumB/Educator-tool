import type { Metadata } from "next";
import { cardClass, errorBannerClass, inputClass, primaryButtonClass, successBannerClass } from "@/lib/ui";
import ConfirmDeleteButton from "@/components/ConfirmDeleteButton";
import { ownerResetTwoStep } from "./actions";

export const metadata: Metadata = { title: "Reset two-step login · DR. SparkPlay" };

export default async function OwnerTwoStepPage({ searchParams }: { searchParams: Promise<{ error?: string; done?: string }> }) {
  const { error, done } = await searchParams;
  return (
    <div className="max-w-lg">
      <h1 className="font-display text-2xl font-semibold text-coral-dark">Reset two-step login</h1>
      <p className="mt-1 text-sm text-ink/70">
        For a Director (or anyone) who has lost their phone. Check it&apos;s really them first, for example by calling the
        centre&apos;s phone number on file, never a number given in the request. They log in with their password afterwards and
        set it up again.
      </p>
      {error && <p className={errorBannerClass}>{error}</p>}
      {done !== undefined && <p className={successBannerClass}>Done: removed {done} authenticator{done === "1" ? "" : "s"}.</p>}
      <form action={ownerResetTwoStep} className={`mt-4 space-y-3 p-5 ${cardClass}`}>
        <label htmlFor="reset-email" className="block text-sm font-medium text-ink">Account email</label>
        <input id="reset-email" name="email" type="email" required className={inputClass} />
        <ConfirmDeleteButton message="Remove two-step login from this account?" className={primaryButtonClass}>
          Reset two-step login
        </ConfirmDeleteButton>
      </form>
    </div>
  );
}
