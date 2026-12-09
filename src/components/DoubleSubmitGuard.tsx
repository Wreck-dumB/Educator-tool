"use client";

import { useEffect } from "react";

/**
 * Stops a double tap on "Save" from recording everything twice.
 *
 * Break-it test 2026-12-09: double-clicking Add on sleep, food, nappy and
 * shift handover sent two requests and saved two rows each (duplicate sleep
 * checks, duplicate meals). Most forms are plain server-action forms, so this
 * one listener (mounted once in the root layout) covers them all: a second
 * submit of the SAME form within 2.5 seconds is dropped before React sees
 * it, and the button shows as busy meanwhile. Different forms (e.g. "Sign in"
 * on each child) are unaffected.
 *
 * Opt out with `data-allow-resubmit` on a form that legitimately submits
 * repeatedly (none need it today).
 *
 * Also: no connection, no send. Flaky-network test 2026-12-10: tapping Save
 * with the Wi-Fi down crashed the page ("This page hit a problem") and lost
 * what was typed. Now the submit is stopped, the form stays as it was, and a
 * message says to try again once the connection is back.
 */
const WINDOW_MS = 2500;
const OFFLINE_NOTICE_ID = "sparkplay-offline-notice";

function showOfflineNotice() {
  document.getElementById(OFFLINE_NOTICE_ID)?.remove();
  const el = document.createElement("div");
  el.id = OFFLINE_NOTICE_ID;
  el.setAttribute("role", "alert");
  el.className =
    "fixed inset-x-3 top-3 z-[100] mx-auto max-w-md rounded-2xl border border-coral bg-white px-4 py-3 text-sm text-ink shadow-lg";
  const title = document.createElement("p");
  title.className = "font-semibold text-coral-dark";
  title.textContent = "No internet connection: this wasn't sent.";
  const body = document.createElement("p");
  body.className = "mt-0.5 text-ink/80";
  body.textContent = "What you typed is still here. Tap save again once the connection is back.";
  el.append(title, body);
  document.body.appendChild(el);
  const remove = () => el.remove();
  window.addEventListener("online", remove, { once: true });
  window.setTimeout(remove, 8000);
}

export default function DoubleSubmitGuard() {
  useEffect(() => {
    const lastSubmit = new WeakMap<HTMLFormElement, number>();

    function onSubmit(e: Event) {
      const form = e.target;
      if (!(form instanceof HTMLFormElement)) return;
      if (form.hasAttribute("data-allow-resubmit")) return;
      if ((form.getAttribute("method") || "").toLowerCase() === "get") return;

      if (!navigator.onLine) {
        e.preventDefault();
        e.stopImmediatePropagation();
        showOfflineNotice();
        return;
      }

      const now = Date.now();
      const last = lastSubmit.get(form);
      if (last && now - last < WINDOW_MS) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      lastSubmit.set(form, now);

      const submitter = (e as SubmitEvent).submitter as HTMLButtonElement | HTMLInputElement | null;
      if (submitter) {
        submitter.setAttribute("aria-busy", "true");
        submitter.classList.add("opacity-60", "pointer-events-none");
        window.setTimeout(() => {
          submitter.removeAttribute("aria-busy");
          submitter.classList.remove("opacity-60", "pointer-events-none");
        }, WINDOW_MS);
      }
    }

    // Capture phase on window runs before React's own listener on the root.
    window.addEventListener("submit", onSubmit, true);
    return () => window.removeEventListener("submit", onSubmit, true);
  }, []);

  return null;
}
