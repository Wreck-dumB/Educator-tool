import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getOrCreateQip, getQipItems, getNqsStandards } from "@/lib/supabase/qip";
import { getMyStaffRole } from "@/lib/supabase/staff";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import { cardClass } from "@/lib/ui";
import PrintButton from "@/components/PrintButton";
import QipGeneratorForm from "./QipGeneratorForm";
import StatusSelect from "./StatusSelect";
import { deleteQipItem, updateQipContextNotes, updateQipItemText } from "./actions";
import { raiseQipDiscussion } from "../discussions/actions";
import { getOpenDiscussionCount } from "@/lib/supabase/discussions";
import { inputClass } from "@/lib/ui";
import type { QipItem } from "@/lib/types/domain";
import { todayInCentre } from "@/lib/dates";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "QIP · DR. SparkPlay" };

const QUALITY_AREA_TITLES: Record<number, string> = {
  1: "Educational program and practice",
  2: "Children's health and safety",
  3: "Physical environment",
  4: "Staffing arrangements",
  5: "Relationships with children",
  6: "Collaborative partnerships with families and communities",
  7: "Governance and leadership",
};

const STATUS_LABELS: Record<string, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  achieved: "Achieved",
};

export default async function QipPage() {
  const [qip, myRole, ownerUserId] = await Promise.all([
    getOrCreateQip(),
    getMyStaffRole(),
    getMyServiceOwnerId(),
  ]);
  if (!qip) return null;
  const canManage = myRole === "director" || myRole === "2ic";
  const isDirector = myRole === "director";

  const today = todayInCentre();
  const supabase = await createClient();

  const [items, standards, { data: todayCheckin }, { data: recentCheckins }, openDiscussions] = await Promise.all([
    getQipItems(qip.id),
    getNqsStandards(),
    supabase
      .from("qip_daily_checkins")
      .select("checkin_date, flagged_areas, responses")
      .eq("owner_user_id", ownerUserId ?? "")
      .eq("checkin_date", today)
      .maybeSingle(),
    supabase
      .from("qip_daily_checkins")
      .select("checkin_date, flagged_areas")
      .eq("owner_user_id", ownerUserId ?? "")
      .order("checkin_date", { ascending: false })
      .limit(7),
    getOpenDiscussionCount({ qip: true }),
  ]);
  const standardTitleByCode = new Map(standards.map((s) => [s.code, s.standard_title]));

  const itemsByArea = items.reduce<Record<number, QipItem[]>>((acc, item) => {
    (acc[item.quality_area_number] ??= []).push(item);
    return acc;
  }, {});

  return (
    <div className="mx-auto max-w-3xl print:max-w-none">
      <div className="flex items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="font-display text-3xl font-semibold text-coral-dark">Quality Improvement Plan</h1>
          <p className="mt-1 text-sm text-ink/70">
            Generate strength and improvement entries against the National Quality Standard&apos;s 7
            quality areas, then track progress over time. This is a working draft for your service to
            review and own — not a finished, certified self-assessment.
          </p>
        </div>
        <PrintButton />
      </div>

      {/* Daily check-in strip */}
      <div className="mt-5 print:hidden">
        {todayCheckin ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sage-light bg-sage-light/40 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-sage-dark">✓</span>
              <span className="text-sm font-medium text-sage-dark">
                Today&apos;s QIP check-in complete
              </span>
              {(todayCheckin.flagged_areas as number[]).length > 0 && (
                <span className="rounded-full bg-coral-light px-2 py-0.5 text-xs font-semibold text-coral-dark">
                  ⚑ QA{(todayCheckin.flagged_areas as number[]).join(", ")} flagged
                </span>
              )}
            </div>
            <Link
              href={`/qip/checkin?date=${today}`}
              className="text-xs font-semibold text-sage-dark hover:underline"
            >
              View / edit →
            </Link>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-amber-800">Today&apos;s QIP check-in not done yet</p>
              <p className="text-xs text-amber-700">
                NSW regulations require QIP evidence producible within 24&nbsp;hours — takes under 2&nbsp;minutes.
              </p>
            </div>
            <Link
              href="/qip/checkin"
              className="shrink-0 rounded-full bg-amber-700 px-4 py-2 text-xs font-bold text-white hover:bg-amber-800"
            >
              Start check-in →
            </Link>
          </div>
        )}

        {/* Last 7 days mini strip */}
        {recentCheckins && recentCheckins.length > 0 && (
          <div className="mt-2 flex items-center gap-1.5 px-1">
            <span className="text-[10px] text-ink/70">Last 7 days:</span>
            {recentCheckins.map((r) => {
              const flagged = r.flagged_areas as number[];
              return (
                <Link
                  key={r.checkin_date}
                  href={`/qip/checkin?date=${r.checkin_date}`}
                  title={new Date(r.checkin_date + "T12:00:00").toLocaleDateString("en-AU", { day: "numeric", month: "short" }) + (flagged.length > 0 ? ` — QA${flagged.join(",")} flagged` : " — all good")}
                  className={`h-3 w-3 rounded-full transition-transform hover:scale-125 ${flagged.length > 0 ? "bg-coral" : "bg-sage"}`}
                />
              );
            })}
            <Link href="/qip/checkin" className="ml-1 text-[10px] text-coral-dark hover:underline">
              Full history →
            </Link>
          </div>
        )}
      </div>

      {/* Team discussion before decisions */}
      <div className={`mt-6 p-4 print:hidden ${cardClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-ink">
            Team discussion{" "}
            <span className="font-normal text-ink/70">
              · {openDiscussions} QIP point{openDiscussions === 1 ? "" : "s"} open
            </span>
          </p>
          <Link href="/discussions" className="text-xs font-semibold text-coral-dark hover:underline">Open For discussion →</Link>
        </div>
        <details className="mt-2">
          <summary className="cursor-pointer text-sm font-medium text-coral-dark">+ Raise something for the team to discuss</summary>
          <form action={raiseQipDiscussion} className="mt-2 space-y-2">
            <input type="hidden" name="kind" value="qip_general" />
            <label className="block text-xs text-ink/70">
              Quality Area
              <select name="quality_area_number" className={inputClass} defaultValue="">
                <option value="">Not specific</option>
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <option key={n} value={n}>QA{n} {QUALITY_AREA_TITLES[n]}</option>
                ))}
              </select>
            </label>
            <label className="block text-xs text-ink/70">
              What should change, or what needs deciding?
              <input name="title" required maxLength={300} className={inputClass} placeholder="e.g. Move nappy checks to every 2 hours" />
            </label>
            <label className="block text-xs text-ink/70">
              Details (optional)
              <textarea name="details" rows={2} maxLength={5000} className={inputClass} />
            </label>
            <button className="rounded-full bg-coral-dark px-4 py-1.5 text-xs font-semibold text-white">Raise for discussion</button>
            <p className="text-xs text-ink/70">The team can comment; the Director or 2IC makes the final decision and can add it to this plan.</p>
          </form>
        </details>
      </div>

      {canManage && (
        <div className={`mt-6 p-4 print:hidden ${cardClass}`}>
          <form action={updateQipContextNotes}>
            <input type="hidden" name="qip_id" value={qip.id} />
            <label htmlFor="context_notes" className="block text-sm font-medium text-ink/70">
              About our service (shown at the top of the printed plan)
            </label>
            <textarea
              id="context_notes"
              name="context_notes"
              rows={2}
              defaultValue={qip.context_notes ?? ""}
              placeholder="e.g. service type, age groups, approval number, philosophy summary"
              className="mt-1 block w-full rounded-xl border border-coral-light bg-white px-3 py-2 text-sm shadow-sm focus:border-coral focus:outline-none focus:ring-1 focus:ring-coral"
            />
            <button type="submit" className="mt-2 text-xs font-medium text-coral-dark hover:underline">
              Save
            </button>
          </form>
        </div>
      )}

      {qip.context_notes && <p className="mt-4 hidden text-sm text-ink/70 print:block">{qip.context_notes}</p>}

      {canManage && (
        <div className="mt-6 print:hidden">
          <QipGeneratorForm qipId={qip.id} />
        </div>
      )}

      <div className="mt-6 space-y-5">
        {([1, 2, 3, 4, 5, 6, 7] as const).map((qa) => {
          const areaItems = itemsByArea[qa] ?? [];
          return (
            <div key={qa} className={`p-4 print:border print:border-black print:bg-white ${cardClass}`}>
              <h2 className="font-display text-lg font-semibold text-ink print:text-black">
                Quality Area {qa} — {QUALITY_AREA_TITLES[qa]}
              </h2>

              {areaItems.length === 0 ? (
                <p className="mt-2 text-sm text-ink/70 print:hidden">No items yet for this quality area.</p>
              ) : (
                <ul className="mt-3 divide-y divide-coral-light">
                  {areaItems.map((item) => (
                    <li key={item.id} className="py-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-medium uppercase tracking-wide text-ink/70 print:text-black">
                            {item.item_type === "strength" ? "Strength" : "Improvement"}
                            {item.standard_code && ` · ${item.standard_code} ${standardTitleByCode.get(item.standard_code) ?? ""}`}
                            {item.priority && ` · ${item.priority} priority`}
                          </p>
                          <p className="mt-0.5 text-sm text-ink/80 print:text-black">{item.description}</p>
                          {item.item_type === "improvement" && (
                            <div className="mt-1 space-y-0.5 text-xs text-ink/70 print:text-black">
                              {item.success_measure && <p>How we&apos;ll know: {item.success_measure}</p>}
                              {item.timeframe && <p>Timeframe: {item.timeframe}</p>}
                              {item.steps.length > 0 && (
                                <ul className="list-disc pl-4">
                                  {item.steps.map((s, i) => (
                                    <li key={i}>{s}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1 print:hidden">
                          {item.item_type === "improvement" ? (
                            canManage ? (
                              <StatusSelect itemId={item.id} status={item.status} />
                            ) : (
                              <span className="rounded-full bg-coral-light px-2 py-0.5 text-xs font-medium text-coral-dark">
                                {STATUS_LABELS[item.status]}
                              </span>
                            )
                          ) : (
                            <span className="rounded-full bg-sage-light px-2 py-0.5 text-xs font-medium text-sage-dark">
                              Strength
                            </span>
                          )}
                          {canManage && (
                            <details className="text-right">
                              <summary className="cursor-pointer text-xs text-coral-dark hover:underline">Edit</summary>
                              <form action={updateQipItemText} className="mt-1 w-72 space-y-1 text-left">
                                <input type="hidden" name="item_id" value={item.id} />
                                <label className="block text-xs text-ink/70">
                                  Description
                                  <textarea name="description" required rows={3} maxLength={2000} defaultValue={item.description} className={inputClass} />
                                </label>
                                {item.item_type === "improvement" && (
                                  <>
                                    <label className="block text-xs text-ink/70">
                                      Priority
                                      <select name="priority" defaultValue={item.priority ?? ""} className={inputClass}>
                                        <option value="">Not set</option>
                                        <option value="low">Low</option>
                                        <option value="medium">Medium</option>
                                        <option value="high">High</option>
                                      </select>
                                    </label>
                                    <label className="block text-xs text-ink/70">
                                      How we&apos;ll know
                                      <input name="success_measure" maxLength={1000} defaultValue={item.success_measure ?? ""} className={inputClass} />
                                    </label>
                                    <label className="block text-xs text-ink/70">
                                      Timeframe
                                      <input name="timeframe" maxLength={200} defaultValue={item.timeframe ?? ""} className={inputClass} />
                                    </label>
                                    <label className="block text-xs text-ink/70">
                                      Steps (one per line)
                                      <textarea name="steps" rows={3} defaultValue={item.steps.join("\n")} className={inputClass} />
                                    </label>
                                  </>
                                )}
                                <button className="rounded-full bg-coral-dark px-3 py-1 text-xs font-semibold text-white">Save</button>
                              </form>
                            </details>
                          )}
                          <details className="text-right">
                            <summary className="cursor-pointer text-xs text-coral-dark hover:underline">Suggest a change</summary>
                            <form action={raiseQipDiscussion} className="mt-1 w-64 space-y-1 text-left">
                              <input type="hidden" name="kind" value="qip_item" />
                              <input type="hidden" name="qip_item_id" value={item.id} />
                              <input type="hidden" name="quality_area_number" value={item.quality_area_number} />
                              <label className="block text-xs text-ink/70">
                                What should change?
                                <input name="title" required maxLength={300} className={inputClass} />
                              </label>
                              <label className="block text-xs text-ink/70">
                                Why (optional)
                                <textarea name="details" rows={2} maxLength={5000} className={inputClass} />
                              </label>
                              {item.item_type === "improvement" && (
                                <label className="block text-xs text-ink/70">
                                  Suggested status (optional)
                                  <select name="proposed_status" defaultValue="" className={inputClass}>
                                    <option value="">No change</option>
                                    <option value="not_started">Not started</option>
                                    <option value="in_progress">In progress</option>
                                    <option value="achieved">Achieved</option>
                                  </select>
                                </label>
                              )}
                              <button className="rounded-full bg-coral-dark px-3 py-1 text-xs font-semibold text-white">Send to the team</button>
                            </form>
                          </details>
                          {isDirector && (
                            <form action={deleteQipItem}>
                              <input type="hidden" name="item_id" value={item.id} />
                              <button type="submit" className="text-xs text-coral-dark hover:underline">
                                Remove
                              </button>
                            </form>
                          )}
                        </div>
                        <p className="hidden shrink-0 text-xs font-medium print:block print:text-black">
                          {item.item_type === "improvement" ? STATUS_LABELS[item.status] : ""}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
