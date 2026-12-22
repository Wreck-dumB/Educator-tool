import Link from "next/link";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import { getMyStaffRole } from "@/lib/supabase/staff";
import { namesFor } from "@/lib/supabase/discussions";
import { CATEGORY_LABEL, fmtDate, lastMeetingDate } from "@/lib/meetings";
import { todayInCentre } from "@/lib/dates";
import { cardClass, inputClass, primaryButtonClass, secondaryButtonClass, successBannerClass } from "@/lib/ui";
import { addSuggestion, planMeeting, removeSuggestion, respondToSuggestion, setActionStatus } from "./actions";

export const metadata: Metadata = { title: "Staff meetings · DR. SparkPlay" };

function nextWeek(): string {
  const d = new Date(`${todayInCentre()}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 7);
  return d.toISOString().slice(0, 10);
}

const STATUS_LABEL = { open: "Waiting", on_agenda: "On the next agenda", discussed: "Discussed", closed: "Closed" } as const;

export default async function MeetingsPage({
  searchParams,
}: {
  searchParams: Promise<{ suggested?: string; responded?: string; action?: string; deleted?: string }>;
}) {
  const sp = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const owner = await getMyServiceOwnerId();
  const role = await getMyStaffRole();
  const manager = role === "director" || role === "2ic";
  const me = user?.id ?? "";

  const [{ data: meetings }, { data: myActions }, { data: allOpen }, { data: mine }, { data: input }, last] = await Promise.all([
    supabase.from("staff_meetings").select("id, title, meeting_date, start_time, status, finalised_at").eq("owner_user_id", owner ?? "").order("meeting_date", { ascending: false }).limit(40),
    supabase.from("meeting_actions").select("*").eq("owner_user_id", owner ?? "").eq("assigned_to", me).eq("status", "open").order("due_date", { ascending: true, nullsFirst: false }),
    manager
      ? supabase.from("meeting_actions").select("*").eq("owner_user_id", owner ?? "").eq("status", "open").order("due_date", { ascending: true, nullsFirst: false }).limit(60)
      : Promise.resolve({ data: [] as never[] }),
    supabase.from("meeting_suggestions").select("*").eq("author_user_id", me).eq("author_kind", "staff").order("created_at", { ascending: false }).limit(10),
    // Waiting input, plus family feedback that has been discussed but not yet answered.
    manager
      ? supabase
          .from("meeting_suggestions")
          .select("*")
          .eq("owner_user_id", owner ?? "")
          .or("status.in.(open,on_agenda),and(author_kind.eq.family,status.eq.discussed,response.is.null)")
          .order("created_at", { ascending: false })
          .limit(60)
      : Promise.resolve({ data: [] as never[] }),
    owner ? lastMeetingDate(owner) : Promise.resolve(null),
  ]);

  const names = await namesFor([
    ...(allOpen ?? []).map((a) => a.assigned_to),
    ...(input ?? []).filter((s) => s.author_kind === "staff" && s.show_name).map((s) => s.author_user_id),
  ]);
  const childIds = [...new Set((input ?? []).map((s) => s.child_id).filter((x): x is string => !!x))];
  const { data: kids } = childIds.length ? await supabase.from("children").select("id, first_name").in("id", childIds) : { data: [] };
  const kidName = new Map((kids ?? []).map((k) => [k.id, k.first_name]));

  const today = todayInCentre();
  const upcoming = (meetings ?? []).filter((m) => m.status === "planned").reverse();
  const held = (meetings ?? []).filter((m) => m.status === "held");
  const othersOpen = (allOpen ?? []).filter((a) => a.assigned_to !== me);

  const actionRow = (a: NonNullable<typeof myActions>[number], showWho: boolean) => (
    <li key={a.id} className={`flex flex-wrap items-start justify-between gap-3 p-3 ${cardClass}`} data-testid="meeting-action">
      <div>
        <p className="text-sm font-medium text-ink">{a.description}</p>
        <p className="text-xs text-ink/70">
          {showWho && `${a.assigned_to ? names.get(a.assigned_to) ?? "Team member" : "Not assigned"} · `}
          {a.due_date ? (
            <span className={a.due_date < today ? "font-semibold text-coral-dark" : ""}>
              Due {fmtDate(a.due_date, true)}
              {a.due_date < today ? " (overdue)" : ""}
            </span>
          ) : (
            "No due date"
          )}
        </p>
      </div>
      <form action={setActionStatus}>
        <input type="hidden" name="action_id" value={a.id} />
        <input type="hidden" name="status" value="done" />
        <button type="submit" className={secondaryButtonClass}>
          ✓ Done
        </button>
      </form>
    </li>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="font-display text-3xl font-semibold text-coral-dark">🗒️ Staff meetings</h1>
        <p className="mt-1 text-sm text-ink/70">
          Plan a meeting and the agenda writes itself from what&apos;s already in the app: actions still open, your QIP
          goals, incidents and drills, family feedback, team input, and checks coming due. Type the minutes straight into
          the agenda; actions carry forward until they&apos;re done.
        </p>
        {sp.suggested && <p className={successBannerClass}>Added. It will be on the next meeting&apos;s agenda.</p>}
        {sp.responded && <p className={successBannerClass}>Saved.</p>}
        {sp.action && <p className={successBannerClass}>Action updated.</p>}
        {sp.deleted && <p className={successBannerClass}>Meeting deleted.</p>}
      </div>

      {/* Meetings */}
      <section>
        <h2 className="font-display text-xl font-semibold text-ink">Meetings</h2>
        {manager && (
          <form action={planMeeting} className={`mt-3 grid gap-3 p-4 sm:grid-cols-4 sm:items-end ${cardClass}`} data-testid="plan-meeting">
            <label className="block text-sm font-medium text-ink sm:col-span-2">
              Title
              <input name="title" defaultValue="Staff meeting" maxLength={150} className={inputClass} />
            </label>
            <label className="block text-sm font-medium text-ink">
              Date
              <input name="meeting_date" type="date" required defaultValue={nextWeek()} className={inputClass} />
            </label>
            <label className="block text-sm font-medium text-ink">
              Time
              <input name="start_time" type="time" defaultValue="18:30" className={inputClass} />
            </label>
            <p className="text-xs text-ink/70 sm:col-span-3">
              The agenda covers everything since {last ? `the last meeting (${fmtDate(last)})` : "the last 30 days"}. You
              can refresh it right up to the meeting.
            </p>
            <button type="submit" className={primaryButtonClass}>
              Plan &amp; draft agenda
            </button>
          </form>
        )}

        {upcoming.length === 0 && held.length === 0 ? (
          <p className="mt-3 text-sm text-ink/70">
            No meetings yet.{manager ? "" : " The Director or 2IC plans them; you can still add things for the next one below."}
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {[...upcoming, ...held.slice(0, 12)].map((m) => (
              <li key={m.id}>
                <Link href={`/meetings/${m.id}`} className={`flex items-center justify-between gap-3 p-3 hover:border-coral ${cardClass}`}>
                  <span>
                    <span className="block font-medium text-ink">{m.title}</span>
                    <span className="text-xs text-ink/70">
                      {fmtDate(m.meeting_date, true)}
                      {m.start_time ? ` · ${m.start_time.slice(0, 5)}` : ""}
                    </span>
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${m.status === "held" ? "bg-sage-light text-sage-dark" : "bg-coral-light text-coral-dark"}`}
                  >
                    {m.status === "held" ? "Minutes" : "Agenda"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Actions */}
      <section id="my-actions">
        <h2 className="font-display text-xl font-semibold text-ink">Your actions</h2>
        {(myActions ?? []).length === 0 ? (
          <p className="mt-2 text-sm text-ink/70">Nothing for you right now.</p>
        ) : (
          <ul className="mt-3 space-y-2">{(myActions ?? []).map((a) => actionRow(a, false))}</ul>
        )}
        {manager && othersOpen.length > 0 && (
          <>
            <h3 className="mt-5 font-display text-lg font-semibold text-ink">Everyone&apos;s open actions</h3>
            <ul className="mt-2 space-y-2">{othersOpen.map((a) => actionRow(a, true))}</ul>
          </>
        )}
      </section>

      {/* Add input */}
      <section id="suggest">
        <h2 className="font-display text-xl font-semibold text-ink">Add to the next meeting</h2>
        <p className="mt-1 text-sm text-ink/70">
          An idea, a question, a concern or a shout-out for a colleague. It goes straight onto the next agenda.
        </p>
        <form action={addSuggestion} className={`mt-3 space-y-3 p-4 ${cardClass}`}>
          <div className="flex flex-wrap gap-3">
            {(["idea", "question", "concern", "compliment"] as const).map((c, i) => (
              <label key={c} className="flex items-center gap-1.5 text-sm text-ink">
                <input type="radio" name="category" value={c} defaultChecked={i === 0} />
                {CATEGORY_LABEL[c]}
              </label>
            ))}
          </div>
          <label className="block text-sm font-medium text-ink">
            What would you like to raise?
            <textarea name="body" rows={3} maxLength={2000} required className={inputClass} />
          </label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" name="anonymous" className="h-4 w-4" />
            Don&apos;t show my name on the agenda
          </label>
          <button type="submit" className={primaryButtonClass}>
            Add to next meeting
          </button>
        </form>
        {(mine ?? []).length > 0 && (
          <ul className="mt-3 space-y-2">
            {(mine ?? []).map((s) => (
              <li key={s.id} className={`flex items-start justify-between gap-3 p-3 text-sm ${cardClass}`}>
                <span>
                  <span className="font-medium text-ink">{CATEGORY_LABEL[s.category]}:</span> {s.body}
                  <span className="block text-xs text-ink/70">{STATUS_LABEL[s.status]}</span>
                </span>
                {s.status === "open" && (
                  <form action={removeSuggestion}>
                    <input type="hidden" name="suggestion_id" value={s.id} />
                    <button type="submit" className="text-xs font-medium text-ink/70 hover:text-coral-dark hover:underline">
                      Remove
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Input waiting (managers) */}
      {manager && (
        <section id="input">
          <h2 className="font-display text-xl font-semibold text-ink">Input from the team and families</h2>
          <p className="mt-1 text-sm text-ink/70">
            Everything here goes onto the next agenda automatically. Family feedback stays here until you reply (they&apos;re
            told in the app) or mark it dealt with.
          </p>
          {(input ?? []).length === 0 ? (
            <p className="mt-2 text-sm text-ink/70">Nothing waiting.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {(input ?? []).map((s) => (
                <li key={s.id} className={`p-4 ${cardClass}`} data-testid="meeting-input">
                  <p className="text-xs font-semibold uppercase tracking-wide text-sage-dark">
                    {CATEGORY_LABEL[s.category]} ·{" "}
                    {s.author_kind === "family"
                      ? `Family${s.child_id && kidName.get(s.child_id) ? ` of ${kidName.get(s.child_id)}` : ""}`
                      : s.show_name
                        ? names.get(s.author_user_id) ?? "Team member"
                        : "Team member (name hidden)"}{" "}
                    · {fmtDate(s.created_at)} · {STATUS_LABEL[s.status]}
                    {s.author_kind === "family" && s.status === "discussed" && !s.response ? " · waiting for your reply" : ""}
                  </p>
                  <p className="mt-1 whitespace-pre-line text-sm text-ink">{s.body}</p>
                  {s.response && (
                    <p className="mt-2 rounded-xl bg-sage-light/60 px-3 py-2 text-sm text-sage-dark">
                      <strong>Your reply:</strong> {s.response}
                    </p>
                  )}
                  <form action={respondToSuggestion} className="mt-3 space-y-2">
                    <input type="hidden" name="suggestion_id" value={s.id} />
                    {s.author_kind === "family" && !s.response && (
                      <label className="block text-sm font-medium text-ink">
                        Reply to the family
                        <textarea name="response" rows={2} maxLength={1000} className={inputClass} />
                      </label>
                    )}
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="flex items-center gap-2 text-sm text-ink">
                        <input type="checkbox" name="close" className="h-4 w-4" />
                        Dealt with: take it off the list
                      </label>
                      <button type="submit" className={secondaryButtonClass}>
                        Save
                      </button>
                    </div>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
