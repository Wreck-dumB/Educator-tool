import Link from "next/link";
import { SECTIONS, fmtDate, type AgendaItem, type Meeting, type MeetingAction } from "@/lib/meetings";

// The agenda / minutes as everyone reads them (and as they print).
export default function MinutesView({
  meeting,
  items,
  actions,
  sourceActions,
  team,
  print = false,
}: {
  meeting: Meeting;
  items: AgendaItem[];
  actions: MeetingAction[];
  sourceActions: Map<string, MeetingAction>;
  team: Map<string, string>;
  print?: boolean;
}) {
  const held = meeting.status === "held";
  const present = meeting.attendee_ids.map((id) => team.get(id) ?? "Team member");
  const who = (id: string | null) => (id ? team.get(id) ?? "Team member" : "Not assigned");

  return (
    <div className="space-y-6 text-ink" data-testid="minutes-view">
      {held && (
        <div className="text-sm">
          <p>
            <strong>Present:</strong> {present.length ? present.join(", ") : "Not recorded"}
          </p>
          {meeting.apologies && (
            <p>
              <strong>Apologies:</strong> {meeting.apologies}
            </p>
          )}
        </div>
      )}

      {SECTIONS.filter((sec) => items.some((i) => i.section === sec.id)).map((sec, si) => {
        const its = items.filter((i) => i.section === sec.id);
        return (
          <section key={sec.id} className="break-inside-avoid-page">
            <h2 className="font-display text-xl font-semibold text-coral-dark">
              {si + 1}. {sec.title}
            </h2>
            <ol className="mt-2 space-y-3">
              {its.map((it, ii) => {
                const src = it.source_type === "action" && it.source_id ? sourceActions.get(it.source_id) : undefined;
                const agreed = actions.filter((a) => a.agenda_item_id === it.id);
                return (
                  <li key={it.id} className="rounded-xl border border-ink/10 bg-white p-3 print:border-ink/30">
                    <p className="font-medium">
                      {si + 1}.{ii + 1} {it.title}
                      {src && src.status !== "open" && (
                        <span className="ml-2 rounded-full bg-sage-light px-2 py-0.5 text-xs font-semibold text-sage-dark">
                          {src.status === "done" ? "Done" : "Dropped"}
                        </span>
                      )}
                    </p>
                    {it.detail && <p className="mt-0.5 whitespace-pre-line text-sm text-ink/70">{it.detail}</p>}
                    {!print && it.link && (
                      <Link href={it.link} className="mt-1 inline-block text-xs font-medium text-coral-dark hover:underline">
                        Open →
                      </Link>
                    )}
                    {it.discussion_notes && (
                      <p className="mt-2 whitespace-pre-line text-sm">
                        <strong>Discussed:</strong> {it.discussion_notes}
                      </p>
                    )}
                    {it.decision && (
                      <p className="mt-1 whitespace-pre-line text-sm">
                        <strong>Decided:</strong> {it.decision}
                      </p>
                    )}
                    {agreed.length > 0 && (
                      <ul className="mt-2 space-y-1 text-sm">
                        {agreed.map((a) => (
                          <li key={a.id}>
                            ➜ <strong>Action:</strong> {a.description} ({who(a.assigned_to)}
                            {a.due_date ? `, by ${fmtDate(a.due_date)}` : ""}){a.status !== "open" ? ` ✓ ${a.status}` : ""}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}

      {meeting.general_notes && (
        <section>
          <h2 className="font-display text-xl font-semibold text-coral-dark">Other notes</h2>
          <p className="mt-1 whitespace-pre-line text-sm">{meeting.general_notes}</p>
        </section>
      )}

      {held && actions.length > 0 && (
        <section className="break-inside-avoid-page">
          <h2 className="font-display text-xl font-semibold text-coral-dark">Action list</h2>
          <table className="mt-2 w-full text-left text-sm">
            <thead>
              <tr className="border-b border-ink/20">
                <th className="py-1 pr-2">Action</th>
                <th className="py-1 pr-2">Who</th>
                <th className="py-1">By</th>
              </tr>
            </thead>
            <tbody>
              {actions.map((a) => (
                <tr key={a.id} className="border-b border-ink/10 align-top">
                  <td className="py-1 pr-2">{a.description}</td>
                  <td className="py-1 pr-2">{who(a.assigned_to)}</td>
                  <td className="py-1">{a.due_date ? fmtDate(a.due_date) : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
