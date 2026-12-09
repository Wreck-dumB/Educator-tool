"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safePath } from "@/lib/safePath";
import { ensureSaved } from "@/lib/actionError";

export async function login(formData: FormData) {
  const supabase = await createClient();

  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  const next = safePath(formData.get("next"), "/dashboard");

  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    redirect(`/login?error=${encodeURIComponent(error.message)}&next=${encodeURIComponent(next)}`);
  }

  // Two-step login set up: ask for the code before anything else.
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2") {
    redirect(`/mfa?next=${encodeURIComponent(next)}`);
  }

  // Families go straight to their home (the proxy would send them there
  // anyway, but a redirect from a form keeps the old address in the bar).
  if (next === "/dashboard") {
    const [{ data: ownerId }, { data: hasKids }] = await Promise.all([
      supabase.rpc("my_service_owner_id"),
      supabase.rpc("i_have_linked_children"),
    ]);
    if (!ownerId && hasKids) redirect("/parent");
  }

  redirect(next);
}

export async function signup(formData: FormData) {
  const supabase = await createClient();

  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  const next = safePath(formData.get("next"), "/onboarding");
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${siteUrl}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });

  if (error) {
    redirect(`/signup?error=${encodeURIComponent(error.message)}&next=${encodeURIComponent(next)}`);
  }

  if (data.user) {
    await ensureSaved(await supabase.from("profiles").insert({
      id: data.user.id,
      role: "educator",
      display_name: email.split("@")[0],
    }));
  }

  redirect(
    `/signup?message=${encodeURIComponent("Check your email to confirm your account, then log in.")}&next=${encodeURIComponent(next)}`,
  );
}

/**
 * "Forgot password": email a reset link. Always says the same thing, so the
 * form can't be used to find out who has an account.
 */
export async function requestPasswordReset(formData: FormData) {
  const supabase = await createClient();
  const email = String(formData.get("email") ?? "").trim();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  if (email) {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${siteUrl}/auth/callback?next=${encodeURIComponent("/reset-password")}`,
    });
    if (error) console.error("Password reset email failed:", error.message);
  }
  redirect(
    `/forgot-password?sent=1`,
  );
}

/** Set a new password. Only works with the session the reset link created. */
export async function setNewPassword(formData: FormData) {
  const supabase = await createClient();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8) redirect(`/reset-password?error=${encodeURIComponent("Use at least 8 characters.")}`);
  if (password !== confirm) redirect(`/reset-password?error=${encodeURIComponent("The two passwords don't match.")}`);

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?error=${encodeURIComponent("That reset link has expired. Ask for a new one.")}`);

  const { error } = await supabase.auth.updateUser({ password });
  if (error) redirect(`/reset-password?error=${encodeURIComponent(error.message)}`);

  const { data: hasKids } = await supabase.rpc("i_have_linked_children");
  const { data: ownerId } = await supabase.rpc("my_service_owner_id");
  redirect(!ownerId && hasKids ? "/parent" : "/dashboard");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
