import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { directorMustUseMfa, verifiedFactors } from "@/lib/mfa";
import { logout } from "@/app/auth/actions";
import { cardClass, errorBannerClass, successBannerClass } from "@/lib/ui";
import ConfirmDeleteButton from "@/components/ConfirmDeleteButton";
import SetupFlow from "./SetupFlow";
import PhoneNotifications from "@/components/PhoneNotifications";
import { turnOff } from "./actions";

export const metadata: Metadata = { title: "Two-step login · DR. SparkPlay" };

export default async function SecurityPage({
  searchParams,
}: {
  searchParams: Promise<{ required?: string; error?: string; off?: string; next?: string }>;
}) {
  const { required, error, off } = await searchParams;
  const supabase = await createClient();
  const [factors, mustUse, { data: ownerId }] = await Promise.all([
    verifiedFactors(supabase),
    directorMustUseMfa(supabase),
    supabase.rpc("my_service_owner_id"),
  ]);
  const home = ownerId ? "/dashboard" : "/parent";
  const on = factors.length > 0;

  return (
    <>
      <div className="mb-6 text-center">
        <span className="font-display text-2xl font-semibold text-coral-dark">DR. SparkPlay</span>
        <h1 className="mt-2 text-xl font-semibold text-ink">Two-step login</h1>
        <p className="mt-1 text-sm text-ink/70">
          After your password, you also type a 6-digit code from an app on your phone. Someone who learns your password still can&apos;t get in.
        </p>
      </div>

      {required && !on && (
        <p role="alert" className="mb-4 rounded-xl bg-amber-light px-4 py-3 text-sm text-ink">
          <strong>Directors need two-step login.</strong> Your account can see every child&apos;s and family&apos;s records, so it needs extra protection. It takes about a minute.
        </p>
      )}
      {error && <p role="alert" className={errorBannerClass}>{error}</p>}
      {off && <p className={successBannerClass}>Two-step login is off.</p>}

      <div className={`p-5 ${cardClass}`}>
        <p className="text-sm font-semibold text-ink">
          Status:{" "}
          {on ? <span className="text-sage-deep">On ✓</span> : <span className="text-coral-dark">Off</span>}
        </p>
        {on ? (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-ink/80">You&apos;ll be asked for a code each time you log in on a new device or after logging out.</p>
            <div>
              <p className="text-sm font-medium text-ink">New phone?</p>
              <p className="mb-2 text-sm text-ink/70">Set it up on the new phone; the old one stops working.</p>
              <SetupFlow label="Move to a new phone" doneHref="/security" />
            </div>
            {mustUse ? (
              <p className="text-sm text-ink/70">Your centre requires two-step login for Directors, so it can&apos;t be turned off.</p>
            ) : (
              <form action={turnOff}>
                <input type="hidden" name="factor_id" value={factors[0].id} />
                <ConfirmDeleteButton message="Turn off two-step login? Your password alone will be enough to log in." className="text-sm font-medium text-coral-dark hover:underline">
                  Turn off two-step login
                </ConfirmDeleteButton>
              </form>
            )}
          </div>
        ) : (
          <div className="mt-4">
            <SetupFlow label="Set up two-step login" doneHref={required ? home : "/security"} />
          </div>
        )}
      </div>

      {!(required && !on) && (
        <div className={`mt-6 p-5 ${cardClass}`} id="notifications">
          <PhoneNotifications />
        </div>
      )}

      <div className="mt-6 flex items-center justify-between text-sm">
        {required && !on ? (
          <form action={logout}>
            <button type="submit" className="text-ink/70 underline hover:text-coral-dark">Log out</button>
          </form>
        ) : (
          <Link href={home} className="inline-block py-2 text-ink/70 underline hover:text-coral-dark">← Back</Link>
        )}
      </div>
    </>
  );
}
