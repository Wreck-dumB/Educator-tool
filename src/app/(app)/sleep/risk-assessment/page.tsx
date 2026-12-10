import type { Metadata } from "next";
import Link from "next/link";
import { requireStaffContext } from "@/lib/supabase/regulatory";
import { getChildren } from "@/lib/supabase/children";
import { getRooms } from "@/lib/supabase/rooms";
import { cardClass, errorBannerClass, inputClass, primaryButtonClass, successBannerClass } from "@/lib/ui";
import { RISK_LEVELS, SLEEP_RISK_MATTERS, sleepRiskDue } from "@/lib/sleepRisk";
import { todayInCentre } from "@/lib/dates";
import { saveSleepRiskAssessment } from "./actions";

export const metadata: Metadata = { title: "Sleep and rest risk assessment · DR. SparkPlay" };

function ageBand(dob: string | null, today: string) {
  if (!dob) return "age unknown";
  const months = (new Date(today).getTime() - new Date(dob).getTime()) / (30.44 * 86400000);
  if (months < 12) return "under 12 months";
  if (months < 24) return "12-24 months";
  if (months < 36) return "2-3 years";
  return "3 years and over";
}

function fmt(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
}

export default async function SleepRiskAssessmentPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const { error, saved } = await searchParams;
  const ctx = await requireStaffContext();
  const today = todayInCentre();
  const [{ data: records }, children, rooms] = await Promise.all([
    ctx.supabase.from("sleep_risk_assessments").select("*").eq("owner_user_id", ctx.ownerUserId).order("assessed_on", { ascending: false }).order("created_at", { ascending: false }),
    getChildren(),
    getRooms(),
  ]);
  const latest = records?.[0] ?? null;
  const status = sleepRiskDue(latest?.assessed_on ?? null, today);

  // Pre-fill matter 1 from the live roll, so the Director starts from facts.
  const roomName = new Map(rooms.map((r) => [r.id, r.name]));
  const byRoom = new Map<string, Map<string, number>>();
  for (const c of children) {
    const room = (c.room_id && roomName.get(c.room_id)) || "No room";
    const bands = byRoom.get(room) ?? new Map<string, number>();
    const band = ageBand(c.date_of_birth, today);
    bands.set(band, (bands.get(band) ?? 0) + 1);
    byRoom.set(room, bands);
  }
  const childrenPrefill = [`${children.length} children enrolled.`, ...[...byRoom].map(([room, bands]) => `${room}: ${[...bands].map(([b, n]) => `${n} ${b}`).join(", ")}.`)].join("\n");
  const prev = latest?.matters ?? {};

  return (
    <div className="mx-auto max-w-2xl">
      <p className="text-sm"><Link href="/sleep" className="text-coral-dark underline">← Sleep Chart</Link></p>
      <h1 className="mt-1 font-display text-3xl font-semibold text-coral-dark">Sleep and rest risk assessment</h1>
      <p className="mt-1 text-sm text-ink/70">
        Required at least every 12 months, and as soon as practicable after anything changes that could affect children&apos;s safety during sleep and rest (Reg 84C).
        Then update your sleep and rest policy to match (Reg 84B). Each record is kept and can&apos;t be changed.
      </p>
      {error && <p role="alert" className={errorBannerClass}>{error}</p>}
      {saved && <p className={successBannerClass}>Risk assessment saved. Next one due in 12 months, or sooner if anything changes.</p>}

      <div className={`mt-4 p-4 text-sm ${cardClass} ${status.overdue ? "border-2 border-coral-dark" : ""}`}>
        {latest ? (
          <p>
            Last done <strong>{fmt(latest.assessed_on)}</strong> by {latest.created_by_name ?? "a manager"}.{" "}
            {status.overdue ? <strong className="text-coral-dark">Overdue: next was due {fmt(status.nextDue!)}.</strong> : <>Next due by <strong>{fmt(status.nextDue!)}</strong>.</>}
          </p>
        ) : (
          <p className="font-semibold text-coral-dark">No sleep and rest risk assessment recorded yet.</p>
        )}
      </div>

      {(records ?? []).length > 0 && (
        <section className="mt-6">
          <h2 className="font-display text-lg font-semibold text-ink">Records</h2>
          <ul className="mt-2 space-y-2">
            {records!.map((r) => (
              <li key={r.id} className={cardClass}>
                <details className="p-4">
                  <summary className="cursor-pointer text-sm font-semibold text-ink">
                    {fmt(r.assessed_on)} · {r.reason === "annual" ? "Annual review" : "After a change"} · {r.created_by_name ?? ""}
                    {!r.policy_updated && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">policy not yet updated</span>}
                  </summary>
                  {r.change_details && <p className="mt-2 text-sm"><strong>What changed:</strong> {r.change_details}</p>}
                  <dl className="mt-3 space-y-3 text-sm">
                    {SLEEP_RISK_MATTERS.map((m) => {
                      const v = r.matters?.[m.key];
                      if (!v || (!v.notes && !v.actions)) return null;
                      return (
                        <div key={m.key}>
                          <dt className="font-semibold text-ink">{m.title}{v.risk && <span className="ml-2 text-xs font-normal text-ink/70">Risk: {v.risk}</span>}</dt>
                          <dd className="whitespace-pre-line text-ink/80">{v.notes}</dd>
                          {v.actions && <dd className="mt-1 whitespace-pre-line text-ink/80"><strong>Actions:</strong> {v.actions}{v.responsible && ` (${v.responsible}${v.due ? `, by ${fmt(v.due)}` : ""})`}</dd>}
                        </div>
                      );
                    })}
                  </dl>
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}

      {ctx.isManager ? (
        <form action={saveSleepRiskAssessment} className={`mt-6 space-y-4 p-4 ${cardClass}`}>
          <h2 className="font-display text-lg font-semibold text-ink">Record a new assessment</h2>
          {latest && <p className="text-xs text-ink/70">Pre-filled from your last assessment. Walk the sleep areas, then update anything that has changed.</p>}
          <div className="flex flex-wrap gap-4">
            <label className="text-sm">
              Date done
              <input type="date" name="assessed_on" defaultValue={today} max={today} required className={`${inputClass} w-44`} />
            </label>
            <fieldset className="text-sm">
              <legend>Why now</legend>
              <label className="mr-3"><input type="radio" name="reason" value="annual" defaultChecked /> Yearly review</label>
              <label><input type="radio" name="reason" value="change" /> Something changed</label>
            </fieldset>
          </div>
          <label className="block text-sm">
            If something changed, what? <span className="text-ink/70">(e.g. new sleep room, new cots, a baby with reflux enrolled)</span>
            <textarea name="change_details" rows={2} maxLength={2000} className={inputClass} />
          </label>

          {SLEEP_RISK_MATTERS.map((m, i) => (
            <fieldset key={m.key} className="rounded-xl border border-coral-light p-3">
              <legend className="px-1 text-sm font-semibold text-ink">{i + 1}. {m.title}</legend>
              <p className="text-xs text-ink/70">{m.hint}</p>
              <textarea
                name={`${m.key}_notes`}
                aria-label={`${m.title}: what you found`}
                rows={3}
                maxLength={2000}
                required={m.key !== "overnight"}
                placeholder={m.key === "overnight" ? "Leave blank if you don't provide overnight care" : "What you found"}
                defaultValue={m.key === "children" ? childrenPrefill : prev[m.key]?.notes ?? ""}
                className={`${inputClass} mt-1`}
              />
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <label className="text-xs text-ink/70">
                  Risk level
                  <select name={`${m.key}_risk`} defaultValue={prev[m.key]?.risk ?? ""} className={`${inputClass} py-1`}>
                    <option value="">Not rated</option>
                    {RISK_LEVELS.map((r) => <option key={r}>{r}</option>)}
                  </select>
                </label>
                <label className="text-xs text-ink/70">
                  Who is responsible
                  <input name={`${m.key}_responsible`} maxLength={200} defaultValue={prev[m.key]?.responsible ?? ""} className={`${inputClass} py-1`} />
                </label>
              </div>
              <label className="mt-2 block text-xs text-ink/70">
                Actions to remove or control the risk
                <textarea name={`${m.key}_actions`} rows={2} maxLength={2000} defaultValue={prev[m.key]?.actions ?? ""} className={inputClass} />
              </label>
              <label className="mt-2 block text-xs text-ink/70">
                Action due by
                <input type="date" name={`${m.key}_due`} className={`${inputClass} w-44 py-1`} />
              </label>
            </fieldset>
          ))}

          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="policy_updated" className="mt-1 h-5 w-5" />
            <span>Our sleep and rest policy and procedures have been updated to cover the risks found (Reg 84B). <Link href="/policies" className="text-coral-dark underline">Policies</Link></span>
          </label>
          <button type="submit" className={primaryButtonClass}>Save risk assessment</button>
        </form>
      ) : (
        <p className="mt-6 text-sm text-ink/70">The Director or 2IC records this assessment. Speak to them if you notice a new sleep or rest risk.</p>
      )}
    </div>
  );
}
