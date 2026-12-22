import { createClient } from "@/lib/supabase/server";
import { teamFor, type AgendaItem, type Meeting, type MeetingAction } from "@/lib/meetings";

/** Everything one meeting page needs (row-level rules: this centre's team). */
export async function loadMeeting(id: string): Promise<{
  meeting: Meeting;
  items: AgendaItem[];
  actions: MeetingAction[];
  sourceActions: Map<string, MeetingAction>;
  team: { id: string; name: string; role: string }[];
} | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data: meeting } = await supabase.from("staff_meetings").select("*").eq("id", id).maybeSingle();
  if (!meeting) return null;
  const [{ data: items }, { data: actions }, team] = await Promise.all([
    supabase.from("meeting_agenda_items").select("*").eq("meeting_id", id).order("position").order("created_at"),
    supabase.from("meeting_actions").select("*").eq("meeting_id", id).order("created_at"),
    teamFor(meeting.owner_user_id),
  ]);
  const srcIds = (items ?? []).filter((i) => i.source_type === "action" && i.source_id).map((i) => i.source_id!) as string[];
  const { data: src } = srcIds.length ? await supabase.from("meeting_actions").select("*").in("id", srcIds) : { data: [] };
  return {
    meeting,
    items: items ?? [],
    actions: actions ?? [],
    sourceActions: new Map((src ?? []).map((a) => [a.id, a])),
    team,
  };
}
