"use client";

import { useEffect, useState } from "react";
import { removePushSubscription, savePushSubscription, sendTestPush } from "@/lib/pushActions";

type State = "checking" | "unsupported" | "ios-install" | "denied" | "off" | "on";

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function deviceLabel(): string {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iPad";
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? "Android phone" : "Android tablet";
  if (/Windows/.test(ua)) return "Windows computer";
  if (/Macintosh/.test(ua)) return "Mac";
  return "This device";
}

/**
 * Phone notifications on/off for this device. Compact form for the parent
 * home page (only shows while off), full card for the Security page.
 */
export default function PhoneNotifications({ compact = false }: { compact?: boolean }) {
  const [state, setState] = useState<State>("checking");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

  useEffect(() => {
    (async () => {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
      const installed = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window) || !publicKey) {
        // iPhones only allow notifications once the app is on the home screen.
        setState(ios && !installed ? "ios-install" : "unsupported");
        return;
      }
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, [publicKey]);

  async function turnOn() {
    setBusy(true); setNote(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") { setState(permission === "denied" ? "denied" : "off"); return; }
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
      const res = await savePushSubscription(sub.toJSON(), deviceLabel());
      if (res.error) { await sub.unsubscribe().catch(() => {}); setNote({ ok: false, text: res.error }); setState("off"); return; }
      setState("on");
      setNote({ ok: true, text: "Notifications are on for this device." });
    } catch {
      setNote({ ok: false, text: "This browser didn't allow notifications. Please try again." });
    } finally { setBusy(false); }
  }

  async function turnOff() {
    setBusy(true); setNote(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) { await removePushSubscription(sub.endpoint); await sub.unsubscribe(); }
      setState("off");
      setNote({ ok: true, text: "Notifications are off for this device." });
    } finally { setBusy(false); }
  }

  async function test() {
    setBusy(true); setNote(null);
    const res = await sendTestPush();
    setNote(res.error ? { ok: false, text: res.error } : { ok: true, text: "Sent. It should appear in a few seconds." });
    setBusy(false);
  }

  // Compact: hide once on, but keep the confirmation visible right after.
  if (compact && !note && (state === "checking" || state === "on" || state === "unsupported" || state === "denied")) return null;

  const button = "rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-60";
  return (
    <div className={compact ? "rounded-2xl border border-coral-light bg-white p-4" : ""} data-testid="phone-notifications">
      <h2 className={compact ? "font-semibold text-ink" : "text-lg font-semibold text-ink"}>🔔 Phone notifications</h2>
      {state === "checking" && <p className="mt-1 text-sm text-ink/70">Checking this device…</p>}
      {state === "unsupported" && <p className="mt-1 text-sm text-ink/70">This browser can&apos;t show notifications. Try Chrome, Edge, Firefox or Safari.</p>}
      {state === "ios-install" && (
        <p className="mt-1 text-sm text-ink/70">
          On iPhone and iPad, add the app to your Home Screen first: tap Share, then &quot;Add to Home Screen&quot;. Open it from there and turn notifications on.
        </p>
      )}
      {state === "denied" && (
        <p className="mt-1 text-sm text-ink/70">Notifications are blocked for this site. Allow them in your browser&apos;s site settings, then come back here.</p>
      )}
      {(state === "off" || state === "on") && (
        <>
          <p className="mt-1 text-sm text-ink/70">
            {state === "on"
              ? "This device gets a notification when there's something new for you. They never show children's names: open the app for details."
              : "Get a notification on this device for new messages, learning stories, permission slips and incident updates. No children's names are shown on the lock screen."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {state === "off" ? (
              <button type="button" onClick={turnOn} disabled={busy} className={`${button} bg-coral-dark text-white`}>{busy ? "Turning on…" : "Turn on notifications"}</button>
            ) : (
              <>
                <button type="button" onClick={test} disabled={busy} className={`${button} bg-coral-dark text-white`}>Send a test</button>
                <button type="button" onClick={turnOff} disabled={busy} className={`${button} border border-coral-light text-ink`}>Turn off on this device</button>
              </>
            )}
          </div>
        </>
      )}
      {note && <p role="status" className={`mt-2 text-sm font-semibold ${note.ok ? "text-sage-deep" : "text-coral-dark"}`}>{note.text}</p>}
    </div>
  );
}
