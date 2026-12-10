"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaffContext } from "@/lib/supabase/regulatory";
import { ensureSaved, failBack } from "@/lib/actionError";
import { todayInCentre } from "@/lib/dates";

export async function saveChildPhotoConsent(formData: FormData) {
  const childId = String(formData.get("child_id") ?? "");
  const back = `/children/${encodeURIComponent(childId)}`;
  const ctx = await requireStaffContext();
  if (!ctx.isManager) return failBack("Only the Director or 2IC can record photo consent.", back);
  const on = String(formData.get("media_consent_on") ?? "");
  if (on && (!/^\d{4}-\d{2}-\d{2}$/.test(on) || on > todayInCentre())) return failBack("The consent date can't be in the future.", back);
  const refused = formData.get("media_consent_refused") === "on";
  const note = String(formData.get("media_consent_note") ?? "").trim().slice(0, 500) || null;
  await ensureSaved(
    await ctx.supabase
      .from("children")
      .update({
        media_consent_on: on || null,
        media_consent_refused: refused,
        media_consent_note: note,
        media_consent_group: formData.get("media_consent_group") === "on",
        media_consent_display: formData.get("media_consent_display") === "on",
        media_consent_public: formData.get("media_consent_public") === "on",
      })
      .eq("id", childId)
      .eq("owner_user_id", ctx.ownerUserId)
      .select("id"),
    { expectRows: true, fallback: back },
  );
  revalidatePath(back);
  redirect(`${back}#photo-consent`);
}
