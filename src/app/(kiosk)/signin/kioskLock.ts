"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import { KIOSK_COOKIE } from "@/lib/kiosk";

const YEAR = 60 * 60 * 24 * 365;

/** Lock this device to the sign-in board. Staff only. */
export async function lockKiosk(): Promise<void> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!(await getMyServiceOwnerId())) redirect("/signin");
  (await cookies()).set(KIOSK_COOKIE, "1", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: YEAR,
  });
  redirect("/signin");
}

/** Unlock with the password of the account logged in on this device. */
export async function unlockKiosk(_prev: { error?: string } | undefined, formData: FormData): Promise<{ error?: string }> {
  const password = String(formData.get("password") ?? "");
  if (!password) return { error: "Type the password for this account." };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) redirect("/login");

  // Check the password without touching this device's session.
  const check = createPlainClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await check.auth.signInWithPassword({ email: user.email, password });
  if (error || data.user?.id !== user.id) {
    // Slow down guessing at the door.
    await new Promise((r) => setTimeout(r, 1500));
    return { error: "That password isn't right." };
  }
  // "local": end only this check's own session. The default ("global")
  // would log this account out everywhere, the kiosk included.
  await check.auth.signOut({ scope: "local" }).catch(() => {});

  (await cookies()).delete(KIOSK_COOKIE);
  redirect("/dashboard");
}
