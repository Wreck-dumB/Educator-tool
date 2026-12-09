import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/types/database.types";
import { getMyServiceOwnerId } from "@/lib/supabase/services";

type ConversationRow = Database["public"]["Tables"]["conversations"]["Row"];
type MessageRow = Database["public"]["Tables"]["messages"]["Row"];

export interface ConversationWithChild extends ConversationRow {
  child_first_name: string;
  unread_count: number;
}

export interface MessageWithSender extends MessageRow {
  /** Sent by my side (for staff: anyone on the team). */
  is_mine: boolean;
  /** Sent by me personally. */
  sent_by_me: boolean;
}

/**
 * `side` keeps a staff member who is also a parent from seeing their own
 * family conversations in the staff inbox, and vice versa.
 */
export async function getMyConversations(side: "staff" | "family"): Promise<ConversationWithChild[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  // Supabase doesn't support complex aggregates via the PostgREST client for
  // unread counts, so fetch conversations and messages separately.
  // Staff side: every family conversation of the centre (stored against the
  // Director's id), except the staff member's own family thread.
  let query = supabase.from("conversations").select("*");
  if (side === "family") {
    query = query.eq("parent_user_id", user.id);
  } else {
    const ownerId = await getMyServiceOwnerId();
    if (!ownerId) return [];
    query = query.eq("educator_user_id", ownerId).neq("parent_user_id", user.id);
  }
  const { data: convs } = await query.order("created_at", { ascending: false }) as { data: ConversationRow[] | null };

  if (!convs || convs.length === 0) return [];

  const childIds = [...new Set(convs.map((c) => c.child_id))];
  const { data: children } = await supabase.from("children").select("id, first_name").in("id", childIds);
  const childNameById = new Map((children ?? []).map((c) => [c.id, c.first_name]));

  // Unread = messages from the other side (family: from the centre; staff:
  // from the parent) that nobody has read yet.
  const convIds = convs.map((c) => c.id);
  const parentByConv = new Map(convs.map((c) => [c.id, c.parent_user_id]));
  const { data: unreadRows } = await supabase
    .from("messages")
    .select("conversation_id, sender_user_id")
    .in("conversation_id", convIds)
    .is("read_at", null) as { data: { conversation_id: string; sender_user_id: string }[] | null };

  const unreadByConv = new Map<string, number>();
  for (const row of unreadRows ?? []) {
    const fromParent = row.sender_user_id === parentByConv.get(row.conversation_id);
    if (side === "family" ? fromParent : !fromParent) continue;
    unreadByConv.set(row.conversation_id, (unreadByConv.get(row.conversation_id) ?? 0) + 1);
  }

  return convs.map((c) => ({
    ...c,
    child_first_name: childNameById.get(c.child_id) ?? "Unknown",
    unread_count: unreadByConv.get(c.id) ?? 0,
  }));
}

export async function getConversationById(
  id: string,
  side: "staff" | "family",
): Promise<{ conversation: ConversationWithChild; messages: MessageWithSender[] } | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: conv } = await supabase
    .from("conversations")
    .select("*")
    .eq("id", id)
    .single() as { data: ConversationRow | null };

  if (!conv) return null;
  if (side === "family") {
    if (conv.parent_user_id !== user.id) return null;
  } else {
    if (conv.parent_user_id === user.id) return null;
    if (conv.educator_user_id !== (await getMyServiceOwnerId())) return null;
  }
  // "Mine" = sent by my side of the conversation (any team member counts as
  // the centre).
  const fromMySide = (m: MessageRow) =>
    side === "family" ? m.sender_user_id === conv.parent_user_id : m.sender_user_id !== conv.parent_user_id;

  const { data: child } = await supabase.from("children").select("first_name").eq("id", conv.child_id).single();
  const { data: msgs } = await supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", id)
    .order("created_at", { ascending: true }) as { data: MessageRow[] | null };

  // Mark unread messages from the other party as read
  const unreadIds = (msgs ?? [])
    .filter((m) => !fromMySide(m) && !m.read_at)
    .map((m) => m.id);

  if (unreadIds.length > 0) {
    await supabase
      .from("messages")
      .update({ read_at: new Date().toISOString() })
      .in("id", unreadIds);
  }

  return {
    conversation: {
      ...conv,
      child_first_name: child?.first_name ?? "Unknown",
      unread_count: 0,
    },
    messages: (msgs ?? []).map((m) => ({ ...m, is_mine: fromMySide(m), sent_by_me: m.sender_user_id === user.id })),
  };
}
