import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireStaffContext } from "@/lib/supabase/regulatory";
import { todayInCentre } from "@/lib/dates";
import { cardClass, inputClass, primaryButtonClass, successBannerClass } from "@/lib/ui";
import { capChecks, money, rateOn, UNIT_LABEL, WRP_CAPS, type FeeRate } from "@/lib/feeCaps";
import { addFeeRate, markFamiliesNotified, removeFutureFeeRate, setReceivesWrp } from "./actions";

export const metadata: Metadata = { title: "Fee schedule · DR. SparkPlay" };

const fmt = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-AU", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);

export default async function FeesPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { saved } = await searchParams;
  const ctx = await requireStaffContext();
  const { data: canView } = await ctx.supabase.rpc("can_view_fees", { _owner_user_id: ctx.ownerUserId });
  if (!canView) redirect("/dashboard");
  const today = todayInCentre();
  const { data } = await ctx.supabase.from("fee_rates").select("*").eq("owner_user_id", ctx.ownerUserId).order("fee_name").order("effective_from", { ascending: false });
  const rates = (data ?? []) as FeeRate[];
  const byFee = new Map<string, FeeRate[]>();
  for (const r of rates) byFee.set(r.fee_name, [...(byFee.get(r.fee_name) ?? []), r]);
  const wrp = !!ctx.service?.receives_wrp;
  const currentCap = WRP_CAPS.find((p) => p.from <= today && p.to >= today) ?? WRP_CAPS[WRP_CAPS.length - 1];

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="font-display text-3xl font-semibold text-coral-dark">Fee schedule</h1>
      <p className="mt-1 text-sm text-ink/70">
        Every fee keeps its full history with the date families are first charged each rate. Families must be told at least 14 days before a fee
        change (Reg 172). A rate can&apos;t be edited once saved; add a new rate with a new start date.
      </p>
      {saved && <p role="status" className={successBannerClass}>Saved.</p>}

      <div className={`mt-4 p-4 text-sm ${cardClass}`}>
        <p className="font-semibold text-ink">Worker Retention Payment fee cap</p>
        <p className="mt-1 text-ink/70">
          {wrp
            ? `This centre receives the Worker Retention Payment, so fee increases are capped: ${currentCap.cap}% between ${fmt(currentCap.from)} and ${fmt(currentCap.to)}, measured from when families are first charged.`
            : "Turn this on if the centre receives (or is applying for) the Worker Retention Payment, to check each fee against the yearly cap."}
        </p>
        {ctx.isDirector && (
          <form action={setReceivesWrp} className="mt-2">
            <input type="hidden" name="value" value={wrp ? "false" : "true"} />
            <button className="rounded-full border-2 border-sage px-3 py-1 text-xs font-semibold text-sage-dark hover:bg-sage-light">
              {wrp ? "We don't receive the Worker Retention Payment" : "We receive the Worker Retention Payment"}
            </button>
          </form>
        )}
      </div>

      <div className="mt-4 space-y-4">
        {byFee.size === 0 && <p className="text-sm text-ink/70">No fees recorded yet. Add your current fees below with the date they started.</p>}
        {[...byFee].map(([name, list]) => {
          const current = rateOn(list, today);
          const upcoming = list.filter((r) => r.effective_from > today).sort((a, b) => a.effective_from.localeCompare(b.effective_from));
          const checks = wrp ? capChecks(list).filter((c) => c.pct !== null) : [];
          return (
            <section key={name} className={cardClass}>
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-coral-light px-4 py-3">
                <h2 className="font-display font-semibold text-ink">{name}</h2>
                <span className="text-sm text-ink/80">{current ? `${money(current.amount_cents)} ${UNIT_LABEL[current.unit] ?? ""} now` : "not started yet"}</span>
              </div>
              {upcoming.map((u) => {
                const notice = u.families_notified_on ? daysBetween(u.families_notified_on, u.effective_from) : null;
                const short = notice === null ? daysBetween(today, u.effective_from) < 14 : notice < 14;
                return (
                  <p key={u.id} className={`mx-4 mt-3 rounded-xl px-3 py-2 text-sm ${short ? "bg-coral-light text-coral-dark" : "bg-amber-50 text-amber-900"}`} role="note">
                    Changes to {money(u.amount_cents)} on {fmt(u.effective_from)}.{" "}
                    {u.families_notified_on
                      ? `Families told ${fmt(u.families_notified_on)} (${notice} days' notice${short ? ", less than the 14 required" : ""}).`
                      : short
                        ? "Families haven't been recorded as told, and there are fewer than 14 days left: move the start date or tell them today (Reg 172)."
                        : `Tell families by ${fmt(new Date(Date.parse(u.effective_from + "T00:00:00Z") - 14 * 86400000).toISOString().slice(0, 10))} (14 days, Reg 172).`}
                  </p>
                );
              })}
              {checks.map((c) => (
                <p key={c.from} className={`mx-4 mt-2 text-sm ${c.over ? "font-semibold text-coral-dark" : "text-sage-dark"}`}>
                  {fmt(c.from)} – {fmt(c.to)}: {money(c.base!)} → {money(c.highest!)} = {c.pct!.toFixed(1)}% {c.over ? `· over the ${c.cap}% cap` : `· within the ${c.cap}% cap`}
                </p>
              ))}
              <table className="mt-2 w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-ink/70">
                    <th className="px-4 py-1 font-medium">From</th>
                    <th className="px-2 py-1 font-medium">Rate</th>
                    <th className="px-2 py-1 font-medium">Families told</th>
                    <th className="px-2 py-1 font-medium">Notes</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id} className="border-t border-coral-light/50 align-top">
                      <td className="px-4 py-1.5 tabular-nums">{fmt(r.effective_from)}</td>
                      <td className="px-2 py-1.5 tabular-nums">{money(r.amount_cents)} {UNIT_LABEL[r.unit] ?? ""}</td>
                      <td className="px-2 py-1.5">
                        {r.families_notified_on ? fmt(r.families_notified_on) : ctx.isManager && r.effective_from > today ? (
                          <form action={markFamiliesNotified} className="flex items-center gap-1">
                            <input type="hidden" name="id" value={r.id} />
                            <input type="date" name="on" defaultValue={today} max={today} aria-label="Families told on" className="rounded border border-coral-light px-1 text-xs" />
                            <button className="text-xs font-semibold text-sage-dark underline">Save</button>
                          </form>
                        ) : "—"}
                      </td>
                      <td className="px-2 py-1.5 text-xs text-ink/80">{r.notes ?? ""}</td>
                      <td className="px-2 py-1.5">
                        {ctx.isManager && r.effective_from > today && (
                          <form action={removeFutureFeeRate}>
                            <input type="hidden" name="id" value={r.id} />
                            <button className="text-xs text-coral-dark underline">Remove</button>
                          </form>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          );
        })}
      </div>

      {ctx.isManager && (
        <form action={addFeeRate} className={`mt-6 grid gap-3 p-4 sm:grid-cols-2 ${cardClass}`}>
          <h2 className="font-display text-lg font-semibold text-ink sm:col-span-2">Add a fee or a new rate</h2>
          <label className="text-xs text-ink/70 sm:col-span-2">
            Fee name (use the same name to add a new rate to an existing fee)
            <input name="fee_name" list="fee-names" required maxLength={120} placeholder="e.g. Long day – Nursery" className={inputClass} />
            <datalist id="fee-names">{[...byFee.keys()].map((n) => <option key={n} value={n} />)}</datalist>
          </label>
          <label className="text-xs text-ink/70">
            Amount ($)
            <input name="amount" inputMode="decimal" required placeholder="142.50" className={inputClass} />
          </label>
          <label className="text-xs text-ink/70">
            Charged per
            <select name="unit" className={inputClass}>
              {Object.entries(UNIT_LABEL).map(([v, l]) => <option key={v} value={v}>{l.replace("per ", "")}</option>)}
            </select>
          </label>
          <label className="text-xs text-ink/70">
            Families first charged from
            <input type="date" name="effective_from" required className={inputClass} />
          </label>
          <label className="text-xs text-ink/70">
            Families told on (if already)
            <input type="date" name="families_notified_on" max={today} className={inputClass} />
          </label>
          <label className="text-xs text-ink/70 sm:col-span-2">
            Notes
            <input name="notes" maxLength={500} className={inputClass} />
          </label>
          <button className={`${primaryButtonClass} sm:col-span-2`}>Save rate</button>
        </form>
      )}
      <p className="mt-4 text-xs text-ink/60">
        Fee caps from the Department of Education&apos;s Worker Retention Payment guidance (4.4% 2024–25, 4.2% 2025–26, 5.8% 8 Aug 2026 – 7 Aug 2027;
        services joining from Dec 2026 are measured from 17 Jun 2026). Check the current grant guidelines before relying on this.
      </p>
    </div>
  );
}
