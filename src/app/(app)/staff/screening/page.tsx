import type { Metadata } from "next";
import Link from "next/link";
import { getServiceStaff, requireStaffContext } from "@/lib/supabase/regulatory";
import { cardClass, errorBannerClass, inputClass, primaryButtonClass, successBannerClass } from "@/lib/ui";
import { todayInCentre } from "@/lib/dates";
import { INDUCTION_ITEMS, REFEREE_TOPICS, SCREENING_CHECKS, screeningProgress, type Referee, type ScreeningCheck } from "@/lib/staffScreening";
import { addReferee, saveScreeningChecklist } from "./actions";

export const metadata: Metadata = { title: "Recruitment and induction · DR. SparkPlay" };

type Row = { staff_user_id: string; checks: Record<string, ScreeningCheck>; referees: Referee[]; induction: Record<string, ScreeningCheck>; updated_at: string };

function fmt(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
}

function Pill({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ok ? "bg-sage-light text-sage-dark" : "bg-amber-100 text-amber-900"}`}>{children}</span>;
}

export default async function StaffScreeningPage({ searchParams }: { searchParams: Promise<{ user?: string; failed?: string; error?: string; saved?: string }> }) {
  const { user: selected, failed, error, saved } = await searchParams;
  const ctx = await requireStaffContext();
  const today = todayInCentre();
  const staff = ctx.isManager ? await getServiceStaff(ctx.serviceId) : [];
  const { data: rowsRaw } = await ctx.supabase.from("staff_screening").select("staff_user_id, checks, referees, induction, updated_at").eq("owner_user_id", ctx.ownerUserId);
  const rows = new Map(((rowsRaw ?? []) as unknown as Row[]).map((r) => [r.staff_user_id, r]));

  // Staff (not managers) only see their own record, read-only.
  if (!ctx.isManager) {
    const mine = rows.get(ctx.user.id);
    const p = screeningProgress(mine);
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="font-display text-3xl font-semibold text-coral-dark">My induction</h1>
        <p className="mt-1 text-sm text-ink/70">What the Director or 2IC has recorded about your induction. Ask them if something hasn&apos;t been covered yet.</p>
        <ul className={`mt-4 divide-y divide-coral-light ${cardClass}`}>
          {INDUCTION_ITEMS.map((i) => (
            <li key={i.key} className="flex items-start justify-between gap-3 px-4 py-2 text-sm">
              <span>{i.title}</span>
              {mine?.induction?.[i.key] ? <Pill ok>{fmt(mine.induction[i.key].done_on)}</Pill> : <Pill ok={false}>Not yet</Pill>}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-ink/70">{p.allInduction} of {p.inductionTotal} covered.</p>
      </div>
    );
  }

  const person = selected ? staff.find((s) => s.user_id === selected) : null;
  const row = person ? rows.get(person.user_id) : undefined;

  return (
    <div className="mx-auto max-w-2xl">
      <p className="text-sm"><Link href="/staff" className="text-coral-dark underline">← Staff</Link></p>
      <h1 className="mt-1 font-display text-3xl font-semibold text-coral-dark">Recruitment and induction</h1>
      <p className="mt-1 text-sm text-ink/70">
        Child-safe screening and induction for each person, following ACECQA&apos;s Model Code for Recruitment and the QLD regulator&apos;s guidance.
        WWCC verification, first aid and child safety training are on <Link href="/compliance" className="underline">Compliance</Link>.
      </p>
      {error && <p role="alert" className={errorBannerClass}>{error}</p>}
      {saved && !failed && <p role="status" className={successBannerClass}>Saved.</p>}

      {!person && (
        <ul className={`mt-4 divide-y divide-coral-light ${cardClass}`}>
          {staff.length === 0 && <li className="px-4 py-3 text-sm text-ink/70">No active staff.</li>}
          {staff.map((s) => {
            const p = screeningProgress(rows.get(s.user_id));
            return (
              <li key={s.user_id}>
                <Link href={`/staff/screening?user=${s.user_id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-coral-light/30">
                  <span className="font-medium text-ink">{s.name} <span className="text-xs font-normal text-ink/70">{s.role === "2ic" ? "2IC" : s.role}</span></span>
                  <span className="flex flex-wrap gap-1">
                    <Pill ok={p.checks === p.checksTotal}>Checks {p.checks}/{p.checksTotal}</Pill>
                    <Pill ok={p.refs >= 2 && p.recentSupervisor}>Referees {p.refs}/2</Pill>
                    <Pill ok={p.allInduction === p.inductionTotal}>Induction {p.allInduction}/{p.inductionTotal}</Pill>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {person && (() => {
        const p = screeningProgress(row);
        const checkField = (prefix: string, key: string, title: string, hint: string | null, val?: ScreeningCheck) => (
          <li key={key} className="px-4 py-3 text-sm">
            <p className="font-medium text-ink">{title}</p>
            {hint && <p className="text-xs text-ink/70">{hint}</p>}
            <div className="mt-1 flex flex-wrap items-end gap-2">
              <label className="text-xs text-ink/70">
                Done on
                <input type="date" name={`${prefix}_${key}`} defaultValue={val?.done_on ?? ""} max={today} className={`${inputClass} w-40 py-1`} />
              </label>
              <label className="min-w-40 flex-1 text-xs text-ink/70">
                Note
                <input name={`${prefix}_${key}_note`} defaultValue={val?.note ?? ""} maxLength={500} className={`${inputClass} py-1`} />
              </label>
            </div>
            {val && <p className="mt-0.5 text-xs text-ink/70">Recorded by {val.by}</p>}
          </li>
        );
        return (
          <>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-semibold text-ink">{person.name}</h2>
              <Link href="/staff/screening" className="text-sm text-coral-dark underline">All staff</Link>
            </div>
            <p data-testid="screening-status" className={`mt-2 rounded-xl px-3 py-2 text-sm ${p.complete ? "bg-sage-light text-sage-dark" : p.readyForChildren ? "bg-sky-50 text-sky-900" : "bg-amber-50 text-amber-900"}`}>
              {p.complete
                ? "Screening and induction complete."
                : p.readyForChildren
                  ? "Screened and inducted enough to work with children. Finish the rest of induction during probation."
                  : `Not yet ready to work with children on their own: ${[
                      p.checks < p.checksTotal - 1 ? `${p.checksTotal - p.checks} screening check(s) open` : null,
                      p.refs < 2 ? `${2 - p.refs} more referee check(s)` : null,
                      p.beforeDone < p.beforeTotal ? `${p.beforeTotal - p.beforeDone} induction item(s) to cover before working with children` : null,
                    ].filter(Boolean).join("; ")}.`}
            </p>

            <form action={saveScreeningChecklist} className="mt-4 space-y-4">
              <input type="hidden" name="staff_user_id" value={person.user_id} />
              <section className={cardClass}>
                <h3 className="border-b border-coral-light px-4 py-3 font-display text-sm font-semibold text-ink">Screening checks</h3>
                <ul className="divide-y divide-coral-light/60">
                  {SCREENING_CHECKS.map((c) => checkField("check", c.key, c.title, c.hint, row?.checks?.[c.key]))}
                </ul>
              </section>
              <section className={cardClass}>
                <h3 className="border-b border-coral-light px-4 py-3 font-display text-sm font-semibold text-ink">Induction</h3>
                <ul className="divide-y divide-coral-light/60">
                  {INDUCTION_ITEMS.map((i) => checkField("ind", i.key, i.title, i.before ? "Before working with children" : "During probation", row?.induction?.[i.key]))}
                </ul>
              </section>
              <button className={primaryButtonClass}>Save checks and induction</button>
            </form>

            <section className={`mt-6 ${cardClass}`}>
              <h3 className="border-b border-coral-light px-4 py-3 font-display text-sm font-semibold text-ink">
                Referee checks <span className="font-normal text-ink/70">(at least 2, one the most recent supervisor; speak to them, don&apos;t rely on a letter)</span>
              </h3>
              <ul className="divide-y divide-coral-light/60">
                {(row?.referees ?? []).length === 0 && <li className="px-4 py-3 text-sm text-ink/70">None recorded yet.</li>}
                {(row?.referees ?? []).map((r, i) => (
                  <li key={i} className="px-4 py-3 text-sm">
                    <p className="font-medium text-ink">
                      {r.name} · {r.relationship}
                      {r.recent_supervisor && <span className="ml-2"><Pill ok>most recent supervisor</Pill></span>}
                    </p>
                    <p className="text-xs text-ink/70">
                      {r.method === "verbal" ? "Spoke to them" : "Written reference"} on {fmt(r.contacted_on)} · recorded by {r.by}
                    </p>
                    <p className="text-xs text-ink/70">Covered: {r.topics.length ? REFEREE_TOPICS.filter((t) => r.topics.includes(t.key)).map((t) => t.label).join("; ") : "nothing ticked"}</p>
                    {r.concerns && <p className="mt-1 text-xs font-semibold text-coral-dark">Concerns: {r.concerns}</p>}
                  </li>
                ))}
              </ul>
              <details className="border-t border-coral-light">
                <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-ink">+ Record a referee check</summary>
                <form action={addReferee} className="grid gap-3 px-4 pb-4 sm:grid-cols-2">
                  <input type="hidden" name="staff_user_id" value={person.user_id} />
                  <label className="text-xs text-ink/70">Referee name<input name="name" required maxLength={120} className={inputClass} /></label>
                  <label className="text-xs text-ink/70">How they know the applicant<input name="relationship" required maxLength={200} placeholder="e.g. Room leader at previous centre" className={inputClass} /></label>
                  <label className="text-xs text-ink/70">Date contacted<input type="date" name="contacted_on" required max={today} defaultValue={today} className={inputClass} /></label>
                  <fieldset className="text-xs text-ink/70">
                    <legend>How</legend>
                    <label className="mr-3"><input type="radio" name="method" value="verbal" defaultChecked /> Spoke to them</label>
                    <label><input type="radio" name="method" value="written" /> Written only</label>
                  </fieldset>
                  <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="recent_supervisor" className="h-5 w-5" /> This is their most recent supervisor</label>
                  <fieldset className="text-sm sm:col-span-2">
                    <legend className="text-xs text-ink/70">They confirmed</legend>
                    {REFEREE_TOPICS.map((t) => (
                      <label key={t.key} className="mr-4 inline-flex items-center gap-2"><input type="checkbox" name={`topic_${t.key}`} className="h-5 w-5" /> {t.label}</label>
                    ))}
                  </fieldset>
                  <label className="text-xs text-ink/70 sm:col-span-2">Any concerns raised<textarea name="concerns" rows={2} maxLength={1000} className={inputClass} /></label>
                  <button className={`${primaryButtonClass} sm:col-span-2`}>Save referee check</button>
                </form>
              </details>
            </section>
          </>
        );
      })()}
    </div>
  );
}
