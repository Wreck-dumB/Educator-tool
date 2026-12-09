import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { safePath } from "@/lib/safePath";

/**
 * Server actions used to `await supabase...insert(...)` and move on, so when
 * the database refused a write (permission, the off-shift lock, a record the
 * law says must be kept) the button looked like it worked and nothing saved.
 *
 * `ensureSaved(result)` stops that: on an error, or when an update/delete
 * changed no rows, it sends the person back to the page they were on with
 * `?failed=<plain-English reason>`, which `ActionFailedBanner` shows at the
 * top of every staff and family page.
 *
 * For update/delete, add `.select("id")` to the query so a row-level-security
 * refusal (which Postgres reports as "0 rows", not as an error) is caught too.
 */

type DbError = { message?: string; code?: string; details?: string | null } | null | undefined;

export function friendlyDbError(err: DbError): string {
  if (!err) return "That didn't save. Please try again.";
  const msg = err.message ?? "";
  // Our own triggers (record retention, staff sign-in rules) already speak plainly.
  if (err.code === "P0001" && msg) return msg;
  if (err.code === "42501" || /row-level security/i.test(msg)) {
    return "That didn't save: your account isn't allowed to do this right now. If you're working today, make sure you're signed in for your shift. Otherwise ask the Director or 2IC.";
  }
  if (err.code === "23505") return "That's already been recorded.";
  if (err.code === "23503") return "That didn't save: something it links to no longer exists. Refresh the page and try again.";
  if (err.code === "23502" || err.code === "23514" || err.code === "22P02" || err.code === "22007" || err.code === "22008") {
    return "That didn't save: a field is missing or not in the right format. Check the form and try again.";
  }
  return "That didn't save. Please try again, and tell the Director if it keeps happening.";
}

async function backTo(fallback: string): Promise<string> {
  const h = await headers();
  const ref = h.get("referer");
  let path = fallback;
  if (ref) {
    try {
      const u = new URL(ref);
      path = u.pathname + u.search;
    } catch {
      /* keep fallback */
    }
  }
  path = safePath(path, fallback);
  const u = new URL(path, "http://x");
  u.searchParams.delete("failed");
  return u.pathname + u.search;
}

/** Send the person back to the page they came from with a failure message. */
export async function failBack(message: string, fallback = "/dashboard"): Promise<never> {
  const path = await backTo(fallback);
  const sep = path.includes("?") ? "&" : "?";
  redirect(`${path}${sep}failed=${encodeURIComponent(message.slice(0, 300))}`);
}

/**
 * Check a Supabase write. `expectRows`: pass true for update/delete queries
 * that end in `.select("id")`, so "no rows changed" counts as a failure.
 */
export async function ensureSaved(
  result: { error: DbError; data?: unknown },
  opts: { expectRows?: boolean; fallback?: string; nothingChanged?: string } = {},
): Promise<void> {
  if (result.error) {
    console.error("[ensureSaved]", result.error.code, result.error.message);
    await failBack(friendlyDbError(result.error), opts.fallback);
  }
  if (opts.expectRows && Array.isArray(result.data) && result.data.length === 0) {
    await failBack(
      opts.nothingChanged ??
        "Nothing was changed. It may already have been removed, or your account isn't allowed to change it. Refresh the page to check.",
      opts.fallback,
    );
  }
}
