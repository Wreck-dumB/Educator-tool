import webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Phone notifications (web push). The text on a phone's lock screen can be
 * seen by anyone nearby, so it never contains a child's name or the
 * notification's own wording: just what kind of thing happened. Tapping it
 * opens the app (after sign-in), where the details are.
 */
const PARENT_TEXT: Record<string, string> = {
  observation_shared: "A new learning story has been shared with you.",
  new_message: "You have a new message from the centre.",
  permission_slip: "A permission slip needs your answer.",
  wall_post_approved: "Your post is now on the wall.",
  absence_acknowledged: "The centre has seen your absence notice.",
  broadcast_message: "New message from the centre.",
  incident_update: "The centre has an incident update for you.",
  daily_summary: "Today's summary is ready.",
  enrolment_update_reviewed: "Your enrolment update has been reviewed.",
  home_learning_idea: "A new play idea to try at home.",
  home_learning_reply: "Your child's educator replied to your post.",
  feedback_reply: "The centre replied to your feedback.",
};
const STAFF_TEXT: Record<string, string> = {
  material_order_alert: "Some materials need ordering.",
  birthday_reminder: "A birthday is coming up.",
  immunisation_overdue: "An immunisation record is overdue.",
  broadcast_message: "New message from the centre.",
  discussion_raised: "A new team discussion needs your input.",
  discussion_decided: "A team discussion has been decided.",
  home_learning_tried: "A family tried a play idea at home.",
  meeting_action: "You have a new staff meeting action.",
  meeting_minutes: "Staff meeting minutes are ready.",
  family_feedback: "A family sent feedback to the centre.",
};

export function pushText(table: "parent_notifications" | "staff_notifications", type: string): string {
  return (table === "parent_notifications" ? PARENT_TEXT : STAFF_TEXT)[type] ?? "You have a new notification.";
}

/** Only same-site paths open from a notification (no outside links). */
export function safeHref(href: string | null | undefined, table: string): string {
  if (href && href.startsWith("/") && !href.startsWith("//")) return href;
  return table === "parent_notifications" ? "/parent" : "/dashboard";
}

let configured = false;
function configure(): boolean {
  if (configured) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(process.env.NEXT_PUBLIC_SITE_URL || "https://sparkplay-lyart.vercel.app", pub, priv);
  configured = true;
  return true;
}

export interface PushMessage { title: string; body: string; url: string; tag?: string }

/** Send to every device a person has switched on. Returns how many got it. */
export async function sendPushToUser(userId: string, msg: PushMessage): Promise<number> {
  return (await sendPushDetailed(userId, msg)).sent;
}

/** As sendPushToUser, plus the push services' refusal codes (for the dispatch log). */
export async function sendPushDetailed(userId: string, msg: PushMessage): Promise<{ sent: number; failed: string[] }> {
  const failed: string[] = [];
  if (!configure()) return { sent: 0, failed: ["not-configured"] };
  const admin = createAdminClient();
  const { data: subs } = await admin.from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", userId);
  let sent = 0;
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(msg),
        { TTL: 60 * 60 * 24, urgency: "normal" },
      );
      sent++;
      await admin.from("push_subscriptions").update({ last_sent_at: new Date().toISOString() }).eq("id", s.id);
    } catch (err) {
      const e = err as { statusCode?: number; body?: string };
      const code = e.statusCode;
      failed.push(`${code ?? "error"} ${new URL(s.endpoint).host} ${String(e.body ?? "").slice(0, 120)}`);
      // Gone or invalid: the browser unsubscribed or the app was removed.
      if (code === 404 || code === 410 || code === 403) await admin.from("push_subscriptions").delete().eq("id", s.id);
      else console.error("push send failed", code);
    }
  }
  return { sent, failed };
}
