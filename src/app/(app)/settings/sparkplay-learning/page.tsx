import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getMyStaffRole } from "@/lib/supabase/staff";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import { getLearningSettings, getRoomBudgets } from "@/lib/supabase/homeLearning";
import { cardClass, errorBannerClass, inputClass, primaryButtonClass, successBannerClass } from "@/lib/ui";
import { saveLearningSettings } from "@/app/(app)/home-learning/actions";

export const metadata: Metadata = { title: "SparkPlay Learning settings · DR. SparkPlay" };

export default async function SparkPlayLearningSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const { saved, error } = await searchParams;
  const role = await getMyStaffRole();
  if (role !== "director" && role !== "2ic") redirect("/dashboard");
  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) redirect("/dashboard");

  const settings = await getLearningSettings(ownerUserId);
  const budgets = await getRoomBudgets(ownerUserId, settings.credits_per_child_per_month);
  const totalLimit = budgets.reduce((sum, b) => sum + b.limit, 0);
  const totalUsed = budgets.reduce((sum, b) => sum + b.used, 0);

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-display text-3xl font-semibold text-coral-dark">✨ SparkPlay Learning</h1>
      <p className="mt-1 text-sm text-ink/70">
        Play ideas educators send home, which families see as <strong>SparkPlay at Home</strong>. Set how it works for
        your service and how many credits each room can use.
      </p>

      {saved && <p className={successBannerClass}>Settings saved.</p>}
      {error && <p className={errorBannerClass}>{error}</p>}

      <form action={saveLearningSettings} className={`mt-6 space-y-5 p-5 ${cardClass}`}>
        <fieldset className="space-y-3">
          <legend className="font-display text-lg font-semibold text-ink">How it works</legend>
          <label className="flex items-start gap-2 text-sm text-ink">
            <input type="checkbox" name="enabled" defaultChecked={settings.enabled} className="mt-1" />
            <span>
              <strong>Turn on SparkPlay Learning</strong>
              <span className="block text-xs text-ink/70">Educators can suggest play ideas and send them to families.</span>
            </span>
          </label>
          <label className="flex items-start gap-2 text-sm text-ink">
            <input
              type="checkbox"
              name="family_requests_enabled"
              defaultChecked={settings.family_requests_enabled}
              className="mt-1"
            />
            <span>
              <strong>Families can ask for their own ideas</strong>
              <span className="block text-xs text-ink/70">Coming in the next update. Free to the service.</span>
            </span>
          </label>
          <label className="block text-sm font-medium text-ink">
            Ideas a family can ask for, per child, each week
            <input
              type="number"
              name="family_weekly_limit"
              min={0}
              max={20}
              defaultValue={settings.family_weekly_limit}
              className={`${inputClass} max-w-[8rem]`}
            />
          </label>
          <label className="flex items-start gap-2 text-sm text-ink">
            <input type="checkbox" name="photos_allowed" defaultChecked={settings.photos_allowed} className="mt-1" />
            <span>
              <strong>Families can send photos back</strong>
              <span className="block text-xs text-ink/70">With Used by the &quot;We tried it&quot; button in a later update.quot;We tried it!Used by the &quot;We tried it&quot; button in a later update.quot;, families can add one photo to their note. Only your educators see it, on registered centre devices. Replies show under From Home.</span>
            </span>
          </label>
        </fieldset>

        <fieldset className="space-y-3 border-t border-coral-light pt-5">
          <legend className="font-display text-lg font-semibold text-ink">Credits</legend>
          <p className="text-xs text-ink/70">
            Each idea an educator asks for uses 1 credit from the child&apos;s room budget. A room&apos;s monthly budget is
            the credits per child times the children enrolled in it. The office reserve is never used by SparkPlay
            Learning, so admin tools like policies and the QIP always have credits left.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium text-ink">
              Credits per child, per month
              <input
                type="number"
                name="credits_per_child_per_month"
                min={0}
                max={50}
                defaultValue={settings.credits_per_child_per_month}
                className={inputClass}
              />
            </label>
            <label className="block text-sm font-medium text-ink">
              Office reserve (credits)
              <input
                type="number"
                name="office_reserve_credits"
                min={0}
                defaultValue={settings.office_reserve_credits}
                className={inputClass}
              />
            </label>
          </div>
        </fieldset>

        <button type="submit" className={primaryButtonClass}>
          Save settings
        </button>
      </form>

      <div className={`mt-6 p-5 ${cardClass}`}>
        <h2 className="font-display text-lg font-semibold text-ink">Room budgets this month</h2>
        <p className="text-xs text-ink/70">
          {totalUsed} of {totalLimit} credits used across the service. Budgets reset on the 1st of each month.
        </p>
        {budgets.length === 0 ? (
          <p className="mt-3 text-sm text-ink/70">Add rooms and enrol children to see room budgets.</p>
        ) : (
          <table className="mt-3 w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-ink/70">
                <th className="py-1 font-medium">Room</th>
                <th className="py-1 font-medium">Children</th>
                <th className="py-1 font-medium">Budget</th>
                <th className="py-1 font-medium">Used</th>
              </tr>
            </thead>
            <tbody>
              {budgets.map((b) => (
                <tr key={b.roomId ?? "none"} className="border-t border-coral-light/60">
                  <td className="py-1.5 text-ink">{b.roomName}</td>
                  <td className="py-1.5 text-ink/70">{b.enrolledChildren}</td>
                  <td className="py-1.5 text-ink/70">{b.limit}</td>
                  <td className={`py-1.5 ${b.used >= b.limit ? "font-semibold text-coral-dark" : "text-ink/70"}`}>
                    {b.used}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
