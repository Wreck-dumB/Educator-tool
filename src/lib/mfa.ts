import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Six digits, spaces/dashes ignored. Null if it isn't a plausible code. */
export function cleanCode(raw: unknown): string | null {
  const code = String(raw ?? "").replace(/[\s-]/g, "");
  return /^\d{6}$/.test(code) ? code : null;
}

/** The person's working (verified) authenticator-app factors. */
export async function verifiedFactors(supabase: Supabase) {
  const { data } = await supabase.auth.mfa.listFactors();
  return (data?.totp ?? []).filter((f) => f.status === "verified");
}

/**
 * Is this person a Director of a centre that requires two-step login?
 * (Demo centres never do.) Directors in that position can't turn it off.
 */
export async function directorMustUseMfa(supabase: Supabase): Promise<boolean> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  const { data } = await supabase
    .from("staff_memberships")
    .select("role, services!inner(require_director_mfa, is_demo)")
    .eq("user_id", user.id)
    .eq("status", "active")
    .eq("role", "director");
  return (data ?? []).some((m) => {
    const s = m.services as unknown as { require_director_mfa: boolean; is_demo: boolean };
    return s.require_director_mfa && !s.is_demo;
  });
}

/** Turn Supabase's MFA error text into something a person can act on. */
export function friendlyMfaError(message: string | undefined): string {
  const m = (message ?? "").toLowerCase();
  if (m.includes("invalid") || m.includes("expired") || m.includes("code")) return "That code didn't work. Check the time on your phone is right and try the newest code.";
  if (m.includes("rate") || m.includes("too many")) return "Too many tries. Wait a minute and try again.";
  return "Something went wrong. Please try again.";
}
