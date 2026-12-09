import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { logout } from "@/app/auth/actions";
import { safePath } from "@/lib/safePath";
import CodeForm from "./CodeForm";

export const metadata: Metadata = { title: "Enter your code · DR. SparkPlay" };

export default async function MfaPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next: rawNext } = await searchParams;
  const next = safePath(rawNext, "/dashboard");
  const supabase = await createClient();
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  // Nothing to do: no second step set up, or already done this session.
  if (!aal || aal.nextLevel !== "aal2" || aal.currentLevel === "aal2") redirect(next);

  return (
    <>
      <div className="mb-6 text-center">
        <span className="font-display text-2xl font-semibold text-coral-dark">DR. SparkPlay</span>
        <h1 className="mt-2 text-xl font-semibold text-ink">Enter your code</h1>
        <p className="mt-1 text-sm text-ink/70">Open your authenticator app and type the 6-digit code for DR. SparkPlay.</p>
      </div>
      <div className="rounded-2xl border border-coral-light bg-white p-5 shadow-sm">
        <CodeForm next={next} />
      </div>
      <details className="mt-5 text-sm text-ink/70">
        <summary className="cursor-pointer font-medium text-ink">Lost your phone?</summary>
        <p className="mt-2">
          Staff: ask your Director or 2IC to reset two-step login for you on the Staff page.
          Directors: contact DR. SparkPlay support and we will check it&apos;s really you before resetting it.
        </p>
      </details>
      <form action={logout} className="mt-4 text-center">
        <button type="submit" className="text-sm text-ink/70 underline hover:text-coral-dark">Log out</button>
      </form>
    </>
  );
}
