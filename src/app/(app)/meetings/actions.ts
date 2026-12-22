"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import { ensureSaved, failBack } from "@/lib/actionError";
import { draftAgenda, lastMeetingDate } from "@/lib/meetings";

const UUID = /^[0-9a-f-]{36}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const str = (v: FormDataEntryValue | null, max: number): string | null => {
  const t = String(v ?? "").trim();
  return t ? t.slice(0, max) : null;
};

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Adds the drafted items a meeting doesn't have yet; returns how many. */
async function fillAgenda(meetingId: string, ownerUserId: string, coversFrom: string, meetingDate: string): Promise<number> {
  const supabase = await createClient();
  const { items, suggestionIds } = await draftAgenda(ownerUserId, coversFrom, meetingDate);
  const { data: existing } = await supabase.from("meeting_agenda_items").select("source_type, source_id").eq("meeting_id", meetingId);
  const have = new Set((existing ?? []).map((e) => `${e.source_type}:${e.source_id ?? ""}`));
  const fresh = items.filter((i) => !have.has(`${i.source_type}:${i.source_id ?? ""}`));
  if (fresh.length > 0) {
    await ensureSaved(await supabase.from("meeting_agenda_items").insert(fresh.map((i) => ({ ...i, meeting_id: meetingId }))));
  }
  if (suggestionIds.length > 0) {
    await ensureSaved(
      await supabase.from("meeting_suggestions").update({ status: "on_agenda", meeting_id: meetingId }).in("id", suggestionIds).eq("status", "open"),
    );
  }
  return fresh.length;
}

/** Plan a meeting: the agenda is drafted straight away. */
export async function planMeeting(formData: FormData) {
  const supabase = await createClient();
  const owner = await getMyServiceOwnerId();
  if (!owner) redirect("/dashboard");
  const date = String(formData.get("meeting_date") ?? "");
  if (!DATE.test(date)) await failBack("Choose the meeting date.", "/meetings");
  const time = String(formData.get("start_time") ?? "");
  const last = await lastMeetingDate(owner);
  const coversFrom = last && last <= date ? last : addDays(date, -30);

  const { data, error } = await supabase
    .from("staff_meetings")
    .insert({
      owner_user_id: owner,
      title: str(formData.get("title"), 150) ?? "Staff meeting",
      meeting_date: date,
      start_time: /^\d{2}:\d{2}$/.test(time) ? time : null,
      location: str(formData.get("location"), 150),
      covers_from: coversFrom,
    })
    .select("id")
    .single();
  await ensureSaved({ error, data }, { fallback: "/meetings" });
  await fillAgenda(data!.id, owner, coversFrom, date);
  revalidatePath("/meetings");
  redirect(`/meetings/${data!.id}?planned=1`);
}

/** Pull in anything new since the agenda was drafted. */
export async function refreshAgenda(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("meeting_id") ?? "");
  if (!UUID.test(id)) redirect("/meetings");
  const { data: m } = await supabase.from("staff_meetings").select("*").eq("id", id).maybeSingle();
  if (!m) redirect("/meetings");
  const added = await fillAgenda(m.id, m.owner_user_id, m.covers_from, m.meeting_date);
  revalidatePath(`/meetings/${id}`);
  redirect(`/meetings/${id}?refreshed=${added}`);
}

export async function addAgendaItem(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("meeting_id") ?? "");
  const title = str(formData.get("title"), 300);
  if (!UUID.test(id)) redirect("/meetings");
  if (!title) await failBack("Give the item a title.", `/meetings/${id}`);
  const { count } = await supabase
    .from("meeting_agenda_items")
    .select("id", { count: "exact", head: true })
    .eq("meeting_id", id)
    .eq("section", "general");
  await ensureSaved(
    await supabase.from("meeting_agenda_items").insert({
      meeting_id: id,
      section: "general",
      title: title!,
      detail: str(formData.get("detail"), 2000),
      position: 6000 + ((count ?? 0) + 1) * 10,
    }),
    { fallback: `/meetings/${id}` },
  );
  revalidatePath(`/meetings/${id}`);
  redirect(`/meetings/${id}#general`);
}

export async function removeAgendaItem(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("item_id") ?? "");
  const meetingId = String(formData.get("meeting_id") ?? "");
  const { data, error } = await supabase.from("meeting_agenda_items").delete().eq("id", id).select("source_type, source_id");
  await ensureSaved({ error, data }, { expectRows: true, fallback: `/meetings/${meetingId}` });
  // Input taken off the agenda goes back on the list for next time.
  const row = data![0];
  if (row.source_type === "suggestion" && row.source_id) {
    await supabase.from("meeting_suggestions").update({ status: "open", meeting_id: null }).eq("id", row.source_id).eq("status", "on_agenda");
  }
  revalidatePath(`/meetings/${meetingId}`);
  redirect(`/meetings/${meetingId}`);
}

/**
 * Saves everything typed during the meeting in one go: attendance, notes and
 * decisions for each item, what happened to earlier actions, new actions.
 * intent=finish also sends the minutes to the team.
 */
export async function saveMinutes(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("meeting_id") ?? "");
  if (!UUID.test(id)) redirect("/meetings");
  const back = `/meetings/${id}`;
  const finish = formData.get("intent") === "finish";

  const { data: items } = await supabase.from("meeting_agenda_items").select("id, source_type, source_id, discussion_notes, decision").eq("meeting_id", id);

  const attendees = formData.getAll("attendee").map(String).filter((x) => UUID.test(x));
  await ensureSaved(
    await supabase
      .from("staff_meetings")
      .update({
        attendee_ids: attendees,
        apologies: str(formData.get("apologies"), 1000),
        general_notes: str(formData.get("general_notes"), 5000),
      })
      .eq("id", id)
      .select("id"),
    { expectRows: true, fallback: back },
  );

  for (const it of items ?? []) {
    const notes = str(formData.get(`notes_${it.id}`), 5000);
    const decision = str(formData.get(`decision_${it.id}`), 2000);
    if (notes !== (it.discussion_notes ?? null) || decision !== (it.decision ?? null)) {
      await ensureSaved(
        await supabase.from("meeting_agenda_items").update({ discussion_notes: notes, decision }).eq("id", it.id).select("id"),
        { expectRows: true, fallback: back },
      );
    }
    // An earlier action reviewed at this meeting
    if (it.source_type === "action" && it.source_id) {
      const status = String(formData.get(`status_${it.source_id}`) ?? "open");
      if (status === "done" || status === "dropped") {
        await ensureSaved(
          await supabase.from("meeting_actions").update({ status, done_note: notes ?? decision }).eq("id", it.source_id).eq("status", "open"),
          { fallback: back },
        );
      }
    }
    // A new action agreed on this item
    const desc = str(formData.get(`act_desc_${it.id}`), 500);
    if (desc) {
      const who = String(formData.get(`act_who_${it.id}`) ?? "");
      const due = String(formData.get(`act_due_${it.id}`) ?? "");
      await ensureSaved(
        await supabase.from("meeting_actions").insert({
          meeting_id: id,
          agenda_item_id: it.id,
          description: desc,
          assigned_to: UUID.test(who) ? who : null,
          due_date: DATE.test(due) ? due : null,
        }),
        { fallback: back },
      );
    }
  }

  if (finish) {
    await ensureSaved(
      await supabase.from("staff_meetings").update({ finalised_at: new Date().toISOString() }).eq("id", id).is("finalised_at", null).select("id"),
      { fallback: back },
    );
    await supabase.from("meeting_suggestions").update({ status: "discussed" }).eq("meeting_id", id).eq("status", "on_agenda");
  }
  revalidatePath("/meetings");
  revalidatePath(back);
  redirect(`${back}?${finish ? "finished=1" : "saved=1"}`);
}

export async function deleteMeeting(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("meeting_id") ?? "");
  // Input that was on its agenda goes back on the list.
  await supabase.from("meeting_suggestions").update({ status: "open", meeting_id: null }).eq("meeting_id", id).eq("status", "on_agenda");
  await ensureSaved(await supabase.from("staff_meetings").delete().eq("id", id).select("id"), {
    expectRows: true,
    fallback: `/meetings/${id}`,
    nothingChanged: "Only a meeting that hasn't been held can be deleted.",
  });
  revalidatePath("/meetings");
  redirect("/meetings?deleted=1");
}

/** Whoever an action belongs to (or a manager) ticks it off, or reopens it. */
export async function setActionStatus(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("action_id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!UUID.test(id) || !["open", "done", "dropped"].includes(status)) redirect("/meetings");
  await ensureSaved(
    await supabase
      .from("meeting_actions")
      .update({ status: status as "open" | "done" | "dropped", done_note: str(formData.get("done_note"), 1000) })
      .eq("id", id)
      .select("id"),
    { expectRows: true, fallback: "/meetings" },
  );
  revalidatePath("/meetings");
  redirect("/meetings?action=1#my-actions");
}

/** Anyone on the team adds something for the next meeting. */
export async function addSuggestion(formData: FormData) {
  const supabase = await createClient();
  const body = str(formData.get("body"), 2000);
  const category = String(formData.get("category") ?? "idea");
  if (!body) await failBack("Write what you'd like to raise.", "/meetings");
  if (!["idea", "concern", "compliment", "question"].includes(category)) redirect("/meetings");
  await ensureSaved(
    await supabase.from("meeting_suggestions").insert({
      category: category as "idea" | "concern" | "compliment" | "question",
      body: body!,
      show_name: formData.get("anonymous") !== "on",
    }),
    { fallback: "/meetings" },
  );
  revalidatePath("/meetings");
  redirect("/meetings?suggested=1#suggest");
}

export async function removeSuggestion(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("suggestion_id") ?? "");
  await ensureSaved(await supabase.from("meeting_suggestions").delete().eq("id", id).select("id"), {
    expectRows: true,
    fallback: "/meetings",
    nothingChanged: "It's already on a meeting agenda, so it can't be removed.",
  });
  revalidatePath("/meetings");
  redirect("/meetings#suggest");
}

/** Director/2IC reply to a family (they're told), and/or close the input. */
export async function respondToSuggestion(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("suggestion_id") ?? "");
  const response = str(formData.get("response"), 1000);
  const close = formData.get("close") === "on";
  if (!UUID.test(id)) redirect("/meetings");
  await ensureSaved(
    await supabase
      .from("meeting_suggestions")
      .update({ ...(response ? { response } : {}), ...(close ? { status: "closed" as const } : {}) })
      .eq("id", id)
      .select("id"),
    { expectRows: true, fallback: "/meetings" },
  );
  revalidatePath("/meetings");
  redirect("/meetings?responded=1#input");
}
