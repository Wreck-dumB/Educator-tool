"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { cleanCode, friendlyMfaError, verifiedFactors } from "@/lib/mfa";
import { safePath } from "@/lib/safePath";

/** Second step of sign-in: check the 6-digit code from the authenticator app. */
export async function verifyLoginCode(_prev: { error?: string } | undefined, formData: FormData): Promise<{ error?: string }> {
  const supabase = await createClient();
  const next = safePath(formData.get("next"), "/dashboard");
  const code = cleanCode(formData.get("code"));
  if (!code) return { error: "Enter the 6-digit code from your authenticator app." };

  const [factor] = await verifiedFactors(supabase);
  if (!factor) redirect(next);

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (error) return { error: friendlyMfaError(error.message) };
  redirect(next);
}
