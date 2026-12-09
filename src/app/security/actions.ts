"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { cleanCode, directorMustUseMfa, friendlyMfaError } from "@/lib/mfa";

export type SetupStart = { factorId?: string; qr?: string; secret?: string; error?: string };

/** Step 1: create a new authenticator factor and hand back its QR code. */
export async function startSetup(): Promise<SetupStart> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in again." };

  // Clear out half-finished attempts so they don't pile up.
  const { data: list } = await supabase.auth.mfa.listFactors();
  for (const f of list?.all ?? []) {
    if (f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    issuer: "DR. SparkPlay",
    friendlyName: `Authenticator app ${new Date().toISOString().slice(0, 16)}`,
  });
  if (error || !data) return { error: friendlyMfaError(error?.message) };
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

/** Step 2: prove the app is set up by entering a code from it. */
export async function confirmSetup(factorId: string, rawCode: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const code = cleanCode(rawCode);
  if (!code) return { error: "Enter the 6-digit code from your authenticator app." };
  if (typeof factorId !== "string" || !/^[0-9a-f-]{36}$/i.test(factorId)) return { error: "Please start again." };
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) return { error: friendlyMfaError(error.message) };
  // Moving to a new phone: the old phone's factor stops working.
  const { data: list } = await supabase.auth.mfa.listFactors();
  for (const f of list?.all ?? []) {
    if (f.id !== factorId) await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  revalidatePath("/security");
  return {};
}

/** Turn two-step login off (not allowed for Directors whose centre requires it). */
export async function turnOff(formData: FormData) {
  const supabase = await createClient();
  const factorId = String(formData.get("factor_id") ?? "");
  if (await directorMustUseMfa(supabase)) {
    redirect("/security?error=" + encodeURIComponent("Your centre requires two-step login for Directors, so it can't be turned off. You can set up a new phone instead."));
  }
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) redirect("/security?error=" + encodeURIComponent(friendlyMfaError(error.message)));
  // Drop back to a normal session now the second step is gone.
  await supabase.auth.refreshSession();
  revalidatePath("/security");
  redirect("/security?off=1");
}
