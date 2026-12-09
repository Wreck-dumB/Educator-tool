import Link from "next/link";
import { requestPasswordReset } from "@/app/auth/actions";

const inputClass =
  "mt-1 block w-full rounded-xl border border-coral-light bg-white px-3 py-2.5 shadow-sm focus:border-coral focus:outline-none focus:ring-1 focus:ring-coral";

export const metadata = { title: "Forgot password · DR. SparkPlay" };

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string }>;
}) {
  const { sent } = await searchParams;

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-4">
      <div className="w-full max-w-sm space-y-6 rounded-2xl border border-coral-light bg-white p-8 shadow-sm">
        <div className="text-center">
          <h1 className="font-display text-2xl font-semibold text-coral-dark">Forgot your password?</h1>
          <p className="mt-1 text-sm text-ink/70">We&apos;ll email you a link to set a new one.</p>
        </div>

        {sent ? (
          <p role="status" className="rounded-xl bg-sage-light px-3 py-2 text-sm text-sage-dark">
            If that email has an account, a reset link is on its way. Check your inbox (and junk folder).
            The link works once and expires after an hour.
          </p>
        ) : (
          <form action={requestPasswordReset} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-ink/80">
                Email
              </label>
              <input id="email" name="email" type="email" required autoComplete="email" className={inputClass} />
            </div>
            <button
              type="submit"
              className="w-full rounded-full bg-coral-dark px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-coral-deep"
            >
              Send reset link
            </button>
          </form>
        )}

        <p className="text-center text-sm text-ink/70">
          Still stuck? Ask your centre&apos;s Director, they can help.{" "}
          <Link href="/login" className="font-medium text-coral-dark hover:underline">
            Back to log in
          </Link>
        </p>
      </div>
    </div>
  );
}
