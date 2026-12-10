"use client";

import { useEffect } from "react";

/**
 * On the login page nobody is logged in on this device, so the offline copy
 * of the kiosk board (children's first names) has no business staying, and
 * neither do the previous person's phone notifications.
 */
export default function ClearPageCache() {
  useEffect(() => {
    // Logged out: this browser stops getting the last person's phone
    // notifications (matters on shared devices). The server drops the
    // record the next time it tries to send.
    navigator.serviceWorker?.getRegistration().then((reg) => reg?.pushManager.getSubscription()).then((sub) => sub?.unsubscribe()).catch(() => {});
    if (typeof caches === "undefined") return;
    caches.keys().then((keys) => keys.filter((k) => k.endsWith("-pages")).forEach((k) => caches.delete(k))).catch(() => {});
  }, []);
  return null;
}
