"use server";

import { createClient } from "@/lib/supabase/server";
import { sendPushToUser } from "@/lib/push";
import { isRateLimited } from "@/lib/rateLimit";

interface SubscriptionJson { endpoint?: string; keys?: { p256dh?: string; auth?: string } }

/** Save this device so it gets phone notifications. */
export async function savePushSubscription(sub: SubscriptionJson, deviceLabel: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in again." };
  const endpoint = sub?.endpoint ?? "", p256dh = sub?.keys?.p256dh ?? "", auth = sub?.keys?.auth ?? "";
  if (!endpoint.startsWith("https://") || !p256dh || !auth) return { error: "This browser didn't give a usable notification address." };
  // Same device re-subscribing (or a different login on a shared device):
  // the newest login owns it. Our own old row is removed first; another
  // person's row for this endpoint can't be seen, so the unique endpoint
  // stops a duplicate and we ask them to switch it off there first.
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  const { error } = await supabase.from("push_subscriptions").insert({
    endpoint, p256dh, auth, device_label: deviceLabel.slice(0, 120) || null,
  });
  if (error) {
    if (error.code === "23505") return { error: "This device already gets notifications for another account. Turn them off there first." };
    return { error: "Couldn't switch notifications on. Please try again." };
  }
  return {};
}

export async function removePushSubscription(endpoint: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  return error ? { error: "Couldn't switch notifications off. Please try again." } : {};
}

/** A test notification to the person's own devices. */
export async function sendTestPush(): Promise<{ error?: string; sent?: number }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in again." };
  if (await isRateLimited(`push-test:${user.id}`, 10, 60 * 60 * 1000)) return { error: "That's enough tests for now. Try again in an hour." };
  const sent = await sendPushToUser(user.id, { title: "DR. SparkPlay", body: "Notifications are working on this device.", url: "/security", tag: "test" });
  return sent ? { sent } : { error: "No device got it. Try switching notifications off and on again." };
}
