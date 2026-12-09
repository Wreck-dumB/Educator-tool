"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isPlatformOwner } from "@/lib/supabase/serviceAccess";

/** Platform owner only: clear someone's two-step login after confirming it's them. */
export async function ownerResetTwoStep(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !isPlatformOwner(user.email)) redirect("/dashboard");

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email) redirect("/owner/two-step?error=" + encodeURIComponent("Enter an email address"));

  const admin = createAdminClient();
  let target: { id: string } | undefined;
  for (let page = 1; page <= 20 && !target; page++) {
    const { data } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    target = data?.users.find((u) => u.email?.toLowerCase() === email);
    if (!data || data.users.length < 1000) break;
  }
  if (!target) redirect("/owner/two-step?error=" + encodeURIComponent("No account with that email"));

  const { data } = await admin.auth.admin.mfa.listFactors({ userId: target.id });
  const factors = data?.factors ?? [];
  for (const f of factors) await admin.auth.admin.mfa.deleteFactor({ id: f.id, userId: target.id });
  redirect(`/owner/two-step?done=${factors.length}`);
}
