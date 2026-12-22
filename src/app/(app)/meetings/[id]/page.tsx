import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getMyStaffRole } from "@/lib/supabase/staff";
import { loadMeeting } from "@/lib/meetingData";
import { SECTIONS, fmtDate } from "@/lib/meetings";
import { cardClass, inputClass, primaryButtonClass, secondaryButtonClass, successBannerClass } from "@/lib/ui";
import { addAgendaItem, deleteMeeting, refreshAgenda, removeAgendaItem, saveMinutes } from "../actions";
import MinutesView from "./MinutesView";

export const metadata: Metadata = { title: "Staff meeting · DR. SparkPlay" };

export default async function MeetingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ planned?: string; refreshed?: string; saved?: string; finished?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const data = await loadMeeting(id);
  if (!data) notFound();
  const { meeting, items, actions, sourceActions, team } = data;
  const role = await getMyStaffRole();
  const manager = role === "director" || role === "2ic";
  const held = meeting.status === "held";
  const teamNames = new Map(team.map((t) => [t.id, t.name]));

  const header = (
    <div>
      <Link href="/meetings" className="text-sm font-medium text-coral-dark hover:underline">
        ← Staff meetings
      </Link>
      <h1 className="mt-2 font-display text-3xl font-semibold text-coral-dark">
        {meeting.title}: {held ? "minutes" : "agenda"}
      </h1>
      <p className="mt-1 text-sm text-ink/70">
        {fmtDate(meeting.meeting_date, true)}
        {meeting.start_time ? ` · ${meeting.start_time.slice(0, 5)}` : ""}
        {meeting.location ? ` · ${meeting.location}` : ""} · covers {fmtDate(meeting.covers_from)} onwards
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href={`/meetings/${meeting.id}/print`} className={secondaryButtonClass} target="_blank">
          🖨 Print {held ? "minutes" : "agenda"}
        </Link>
      </div>
      {sp.planned && (
        <p className={successBannerClass}>
          Agenda drafted with {items.length} {items.length === 1 ? "item" : "items"}. Add anything else under General
          business, or remove what you don&apos;t need.
        </p>
      )}
      {sp.refreshed !== undefined && (
        <p className={successBannerClass}>
          {sp.refreshed === "0" ? "Nothing new since the agenda was drafted." : `${sp.refreshed} new ${sp.refreshed === "1" ? "item" : "items"} added.`}
        </p>
      )}
      {sp.saved && <p className={successBannerClass}>Minutes saved.</p>}
      {sp.finished && <p className={successBannerClass}>Minutes finished and sent to the team. Actions have gone to the people doing them.</p>}
    </div>
  );

  if (!manager) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        {header}
        {items.length === 0 ? (
          <p className="text-sm text-ink/70">The agenda is empty.</p>
        ) : (
          <MinutesView meeting={meeting} items={items} actions={actions} sourceActions={sourceActions} team={teamNames} />
        )}
        <p className="text-sm text-ink/70">
          Something to add? <Link href="/meetings#suggest" className="font-medium text-coral-dark hover:underline">Add it to the next meeting</Link>.
        </p>
      </div>
    );
  }

  const memberOptions = team.map((t) => (
    <option key={t.id} value={t.id}>
      {t.name}
    </option>
  ));

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {header}

      {!held && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <form action={refreshAgenda}>
            <input type="hidden" name="meeting_id" value={meeting.id} />
            <button type="submit" className={secondaryButtonClass}>
              ↻ Refresh agenda
            </button>
          </form>
          <span className="text-ink/70">Adds anything new (save your notes first).</span>
        </div>
      )}

      <form action={saveMinutes} className="space-y-6" data-testid="minutes-form">
        <input type="hidden" name="meeting_id" value={meeting.id} />

        <section className={`p-4 ${cardClass}`}>
          <h2 className="font-display text-lg font-semibold text-ink">Who&apos;s here</h2>
          <div className="mt-2 grid gap-1 sm:grid-cols-2">
            {team.map((t) => (
              <label key={t.id} className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" name="attendee" value={t.id} defaultChecked={meeting.attendee_ids.includes(t.id)} className="h-4 w-4" />
                {t.name}
              </label>
            ))}
          </div>
          <label className="mt-3 block text-sm font-medium text-ink">
            Apologies
            <input name="apologies" defaultValue={meeting.apologies ?? ""} maxLength={1000} className={inputClass} />
          </label>
        </section>

        {SECTIONS.filter((sec) => sec.id === "general" || items.some((i) => i.section === sec.id)).map((sec, si) => {
          const its = items.filter((i) => i.section === sec.id);
          return (
            <section key={sec.id} id={sec.id}>
              <h2 className="font-display text-xl font-semibold text-coral-dark">
                {si + 1}. {sec.title}
              </h2>
              <p className="text-sm text-ink/70">{sec.blurb}</p>
              <ol className="mt-3 space-y-3">
                {its.map((it, ii) => {
                  const src = it.source_type === "action" && it.source_id ? sourceActions.get(it.source_id) : undefined;
                  const agreed = actions.filter((a) => a.agenda_item_id === it.id);
                  return (
                    <li key={it.id} className={`p-4 ${cardClass}`} data-testid="agenda-item">
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-medium text-ink">
                          {si + 1}.{ii + 1} {it.title}
                        </p>
                        <button
                          type="submit"
                          formAction={removeAgendaItem}
                          name="item_id"
                          value={it.id}
                          formNoValidate
                          className="shrink-0 text-xs font-medium text-ink/70 hover:text-coral-dark hover:underline"
                          aria-label={`Remove item ${si + 1}.${ii + 1} from the agenda`}
                        >
                          Remove
                        </button>
                      </div>
                      {it.detail && <p className="mt-0.5 whitespace-pre-line text-sm text-ink/70">{it.detail}</p>}
                      {it.link && (
                        <Link href={it.link} className="mt-1 inline-block text-xs font-medium text-coral-dark hover:underline">
                          Open →
                        </Link>
                      )}

                      {src && (
                        <fieldset className="mt-3 flex flex-wrap gap-4 text-sm text-ink">
                          <legend className="sr-only">What happened to this action</legend>
                          {src.status === "open" ? (
                            (["open", "done", "dropped"] as const).map((st) => (
                              <label key={st} className="flex items-center gap-1.5">
                                <input type="radio" name={`status_${src.id}`} value={st} defaultChecked={st === "open"} />
                                {st === "open" ? "Keep going" : st === "done" ? "Done" : "Drop it"}
                              </label>
                            ))
                          ) : (
                            <span className="font-semibold text-sage-dark">✓ {src.status === "done" ? "Done" : "Dropped"}</span>
                          )}
                        </fieldset>
                      )}

                      <label className="mt-3 block text-sm font-medium text-ink">
                        Discussed
                        <textarea name={`notes_${it.id}`} defaultValue={it.discussion_notes ?? ""} rows={2} maxLength={5000} className={inputClass} />
                      </label>
                      <label className="mt-2 block text-sm font-medium text-ink">
                        Decided
                        <input name={`decision_${it.id}`} defaultValue={it.decision ?? ""} maxLength={2000} className={inputClass} />
                      </label>

                      {agreed.length > 0 && (
                        <ul className="mt-2 space-y-1 text-sm text-ink">
                          {agreed.map((a) => (
                            <li key={a.id}>
                              ➜ {a.description} ({a.assigned_to ? teamNames.get(a.assigned_to) ?? "Team member" : "Not assigned"}
                              {a.due_date ? `, by ${fmtDate(a.due_date)}` : ""})
                            </li>
                          ))}
                        </ul>
                      )}
                      <details className="mt-2">
                        <summary className="cursor-pointer text-sm font-semibold text-coral-dark">+ Add an action</summary>
                        <div className="mt-2 grid gap-2 sm:grid-cols-4">
                          <label className="block text-sm font-medium text-ink sm:col-span-2">
                            What needs doing
                            <input name={`act_desc_${it.id}`} maxLength={500} className={inputClass} />
                          </label>
                          <label className="block text-sm font-medium text-ink">
                            Who
                            <select name={`act_who_${it.id}`} className={inputClass} defaultValue="">
                              <option value="">Not assigned</option>
                              {memberOptions}
                            </select>
                          </label>
                          <label className="block text-sm font-medium text-ink">
                            By
                            <input name={`act_due_${it.id}`} type="date" className={inputClass} />
                          </label>
                        </div>
                      </details>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}

        <section className={`p-4 ${cardClass}`}>
          <label className="block text-sm font-medium text-ink">
            Other notes
            <textarea name="general_notes" defaultValue={meeting.general_notes ?? ""} rows={3} maxLength={5000} className={inputClass} />
          </label>
        </section>

        <div className="sticky bottom-20 z-10 flex flex-wrap gap-3 rounded-2xl border border-coral-light bg-white/95 p-3 shadow-sm md:bottom-4">
          <button type="submit" name="intent" value="save" className={secondaryButtonClass}>
            Save minutes
          </button>
          {!held && (
            <button type="submit" name="intent" value="finish" className={primaryButtonClass}>
              Finish &amp; send minutes
            </button>
          )}
          {held && <span className="self-center text-sm text-sage-dark">✓ Minutes sent {meeting.finalised_at ? fmtDate(meeting.finalised_at) : ""}</span>}
        </div>
      </form>

      <form action={addAgendaItem} className={`space-y-2 p-4 ${cardClass}`}>
        <input type="hidden" name="meeting_id" value={meeting.id} />
        <h2 className="font-display text-lg font-semibold text-ink">Add an item to General business</h2>
        <label className="block text-sm font-medium text-ink">
          Item
          <input name="title" required maxLength={300} className={inputClass} />
        </label>
        <label className="block text-sm font-medium text-ink">
          Details <span className="font-normal text-ink/70">(optional)</span>
          <textarea name="detail" rows={2} maxLength={2000} className={inputClass} />
        </label>
        <button type="submit" className={secondaryButtonClass}>
          Add item
        </button>
      </form>

      {!held && (
        <form action={deleteMeeting}>
          <input type="hidden" name="meeting_id" value={meeting.id} />
          <button type="submit" className="text-sm font-medium text-ink/70 hover:text-coral-dark hover:underline">
            Delete this meeting
          </button>
        </form>
      )}
    </div>
  );
}
