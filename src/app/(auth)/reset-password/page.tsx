import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { setNewPassword } from "@/app/auth/actions";

const inputClass =
  "mt-1 block w-full rounded-xl border border-coral-light bg-white px-3 py-2.5 shadow-sm focus:border-coral focus:outline-none focus:ring-1 focus:ring-coral";

export const metadata = { title: "Set a new password · DR. SparkPlay" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?error=${encodeURIComponent("That reset link has expired. Ask for a new one.")}`);

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-4">
      <div className="w-full max-w-sm space-y-6 rounded-2xl border border-coral-light bg-white p-8 shadow-sm">
        <div className="text-center">
          <h1 className="font-display text-2xl font-semibold text-coral-dark">Set a new password</h1>
          <p className="mt-1 text-sm text-ink/70">For {user.email}</p>
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-coral-light px-3 py-2 text-sm text-coral-dark">{error}</p>
        )}

        <form action={setNewPassword} className="space-y-4">
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-ink/80">
              New password (at least 8 characters)
            </label>
            <input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" className={inputClass} />
          </div>
          <div>
            <label htmlFor="confirm" className="block text-sm font-medium text-ink/80">
              Type it again
            </label>
            <input id="confirm" name="confirm" type="password" required minLength={8} autoComplete="new-password" className={inputClass} />
          </div>
          <button
            type="submit"
            className="w-full rounded-full bg-coral-dark px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-coral-deep"
          >
            Save new password
          </button>
        </form>
      </div>
    </div>
  );
}
