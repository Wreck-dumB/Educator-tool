"use client";

import { useEffect } from "react";

/** On a "saved" page: drop the local drafts of forms that were just submitted (see ObservationForm). */
export default function ClearSubmittedDrafts() {
  useEffect(() => {
    try {
      for (let i = sessionStorage.length - 1; i >= 0; i--) {
        const k = sessionStorage.key(i);
        if (k && k.endsWith(":submitted")) {
          localStorage.removeItem(k.slice(0, -":submitted".length));
          sessionStorage.removeItem(k);
        }
      }
    } catch {
      /* storage blocked: nothing to clear */
    }
  }, []);
  return null;
}
