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
 */
const WINDOW_MS = 2500;

export default function DoubleSubmitGuard() {
  useEffect(() => {
    const lastSubmit = new WeakMap<HTMLFormElement, number>();

    function onSubmit(e: Event) {
      const form = e.target;
      if (!(form instanceof HTMLFormElement)) return;
      if (form.hasAttribute("data-allow-resubmit")) return;
      if ((form.getAttribute("method") || "").toLowerCase() === "get") return;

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
