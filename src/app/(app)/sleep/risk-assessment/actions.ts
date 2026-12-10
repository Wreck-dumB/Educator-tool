"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireStaffContext } from "@/lib/supabase/regulatory";
import { ensureSaved, failBack } from "@/lib/actionError";
import { RISK_LEVELS, SLEEP_RISK_MATTERS } from "@/lib/sleepRisk";
import { todayInCentre } from "@/lib/dates";

const BACK = "/sleep/risk-assessment";

export async function saveSleepRiskAssessment(formData: FormData) {
  const ctx = await requireStaffContext();
  if (!ctx.isManager) return failBack("Only the Director or 2IC can record the sleep and rest risk assessment.", BACK);

  const assessedOn = String(formData.get("assessed_on") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(assessedOn) || assessedOn > todayInCentre()) return failBack("Choose the date the assessment was done (not in the future).", BACK);
  const reason = formData.get("reason") === "change" ? "change" : "annual";
  const changeDetails = String(formData.get("change_details") ?? "").trim().slice(0, 2000) || null;
  if (reason === "change" && !changeDetails) return failBack("Say what changed that prompted this assessment.", BACK);

  const text = (name: string, max = 2000) => String(formData.get(name) ?? "").trim().slice(0, max);
  const matters: Record<string, { notes: string; risk: string; actions: string; responsible: string; due: string | null }> = {};
  const missing: string[] = [];
  for (const m of SLEEP_RISK_MATTERS) {
    const notes = text(`${m.key}_notes`);
    const risk = text(`${m.key}_risk`, 20);
    const due = text(`${m.key}_due`, 10);
    if (m.key !== "overnight" && !notes) missing.push(m.title);
    matters[m.key] = {
      notes,
      risk: (RISK_LEVELS as readonly string[]).includes(risk) ? risk : "",
      actions: text(`${m.key}_actions`),
      responsible: text(`${m.key}_responsible`, 200),
      due: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null,
    };
  }
  if (missing.length) return failBack(`Every matter in Reg 84C needs a note. Missing: ${missing.join("; ")}.`, BACK);

  await ensureSaved(
    await ctx.supabase.from("sleep_risk_assessments").insert({
      owner_user_id: ctx.ownerUserId,
      assessed_on: assessedOn,
      reason,
      change_details: changeDetails,
      matters,
      policy_updated: formData.get("policy_updated") === "on",
      created_by_name: ctx.myName,
    }),
    { fallback: BACK },
  );
  revalidatePath("/sleep");
  revalidatePath(BACK);
  redirect(`${BACK}?saved=1`);
}
