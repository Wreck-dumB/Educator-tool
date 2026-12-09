"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import type { QipItemSuggestion } from "@/lib/types/domain";
import { redirect } from "next/navigation";
import type { QipItemStatus, QipCheckinResponse } from "@/lib/types/database.types";
import { todayInCentre } from "@/lib/dates";
import { ensureSaved, friendlyDbError } from "@/lib/actionError";

export async function saveQipItems(
  qipId: string,
  items: QipItemSuggestion[],
): Promise<{ error: string } | { ok: true }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) return { error: "No active service membership" };

  const { error } = await supabase.from("qip_items").insert(
    items.map((item) => ({
      qip_id: qipId,
      owner_user_id: ownerUserId,
      quality_area_number: item.qualityAreaNumber,
      standard_code: item.standardCode,
      item_type: item.itemType,
      description: item.description,
      priority: item.priority,
      success_measure: item.successMeasure,
      steps: item.steps,
      timeframe: item.timeframe,
    })),
  );

  if (error) return { error: friendlyDbError(error) };

  revalidatePath("/qip");
  return { ok: true };
}

export async function updateQipItemStatus(formData: FormData) {
  const supabase = await createClient();
  const itemId = formData.get("item_id") as string;
  const status = formData.get("status") as QipItemStatus;

  await ensureSaved(await supabase.from("qip_items").update({ status, updated_at: new Date().toISOString() }).eq("id", itemId).select("id"), { expectRows: true });

  revalidatePath("/qip");
}

export async function deleteQipItem(formData: FormData) {
  const supabase = await createClient();
  const itemId = formData.get("item_id") as string;

  await ensureSaved(await supabase.from("qip_items").delete().eq("id", itemId).select("id"), { expectRows: true });

  revalidatePath("/qip");
}

export async function saveQipCheckin(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) redirect("/qip/checkin");

  const checkinDate = (formData.get("checkin_date") as string) || todayInCentre();
  const overallNotes = (formData.get("overall_notes") as string)?.trim() || null;

  const QA_QUESTIONS: Record<number, string> = {
    1: "Were observations and documentation recorded to reflect each child's learning and development today?",
    2: "Were all health and safety requirements met — supervision, hygiene, and incident response?",
    3: "Was the physical environment set up safely, inclusively, and with appropriate learning opportunities?",
    4: "Were staff-to-child ratios maintained and were all planned learning activities supported?",
    5: "Did educators foster warm, respectful, and responsive relationships with every child today?",
    6: "Were families greeted, informed, and any messages or concerns acted on today?",
    7: "Were all records, policies, and regulatory compliance requirements met today?",
  };

  const responses: QipCheckinResponse[] = [];
  const flaggedAreas: number[] = [];

  for (let qa = 1; qa <= 7; qa++) {
    const answer = formData.get(`qa_${qa}_answer`) as "yes" | "mostly" | "no" | null;
    if (!answer) continue;
    const notes = (formData.get(`qa_${qa}_notes`) as string)?.trim() ?? "";
    responses.push({ qa, question: QA_QUESTIONS[qa], answer, notes });
    if (answer === "no") flaggedAreas.push(qa);
  }

  await ensureSaved(await supabase.from("qip_daily_checkins").upsert(
    {
      owner_user_id: ownerUserId,
      checkin_date: checkinDate,
      responses,
      overall_notes: overallNotes,
      submitted_by: user.id,
      flagged_areas: flaggedAreas,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "owner_user_id,checkin_date" },
  ));

  // Points ticked "raise for team discussion" go to /discussions, where the
  // team comments and the Director/2IC makes the final decision.
  const ANSWER_LABEL = { yes: "Yes", mostly: "Mostly", no: "Needs attention" } as const;
  const AREA = ["", "Educational program and practice", "Children's health and safety", "Physical environment", "Staffing arrangements", "Relationships with children", "Collaborative partnerships with families", "Governance and leadership"];
  const toDiscuss = [1, 2, 3, 4, 5, 6, 7].filter((qa) => formData.get(`qa_${qa}_discuss`) === "on");
  if (toDiscuss.length > 0) {
    const byQa = new Map(responses.map((r) => [r.qa, r]));
    const raisedRes = await supabase.from("change_proposals").insert(
      toDiscuss.map((qa) => {
        const r = byQa.get(qa);
        return {
          owner_user_id: ownerUserId,
          kind: "qip_checkin" as const,
          quality_area_number: qa,
          checkin_date: checkinDate,
          title: `QA${qa} ${AREA[qa]}${r ? `: ${ANSWER_LABEL[r.answer]}` : ""}`.slice(0, 300),
          details: (r?.notes || overallNotes || QA_QUESTIONS[qa]).slice(0, 5000),
        };
      }),
    ).select("id");
    await ensureSaved(raisedRes);
    const raised = raisedRes.data;
    const { notifyTeamOfProposal } = await import("@/lib/supabase/staffNotifications");
    for (const row of raised ?? []) await notifyTeamOfProposal(row.id);
    revalidatePath("/discussions");
  }

  revalidatePath("/qip");
  revalidatePath("/qip/checkin");
  revalidatePath("/dashboard");
  const flagParam = flaggedAreas.length > 0 ? `&flagged=${flaggedAreas.join(",")}` : "";
  const discussParam = toDiscuss.length > 0 ? `&discussed=${toDiscuss.length}` : "";
  redirect(`/qip/checkin?date=${checkinDate}&saved=1${flagParam}${discussParam}`);
}

export async function updateQipContextNotes(formData: FormData) {
  const supabase = await createClient();
  const qipId = formData.get("qip_id") as string;
  const contextNotes = (formData.get("context_notes") as string)?.trim() || null;

  await ensureSaved(await supabase
    .from("quality_improvement_plans")
    .update({ context_notes: contextNotes, updated_at: new Date().toISOString() })
    .eq("id", qipId).select("id"), { expectRows: true });

  revalidatePath("/qip");
}

/** Director/2IC: change a QIP item's wording (RLS also limits updates to 2IC+). */
export async function updateQipItemText(formData: FormData) {
  const supabase = await createClient();
  const itemId = formData.get("item_id") as string;
  const description = ((formData.get("description") as string) ?? "").trim().slice(0, 2000);
  if (!description) {
    const { failBack } = await import("@/lib/actionError");
    return failBack("The description can't be empty.", "/qip");
  }
  const priority = formData.get("priority") as string;
  const steps = ((formData.get("steps") as string) ?? "")
    .split(/\r?\n/)
    .map((x) => x.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, "").trim())
    .filter(Boolean)
    .slice(0, 30)
    .map((x) => x.slice(0, 500));
  await ensureSaved(
    await supabase
      .from("qip_items")
      .update({
        description,
        priority: (["low", "medium", "high"] as const).includes(priority as "low") ? (priority as "low") : null,
        success_measure: ((formData.get("success_measure") as string) ?? "").trim().slice(0, 1000) || null,
        timeframe: ((formData.get("timeframe") as string) ?? "").trim().slice(0, 200) || null,
        steps,
        updated_at: new Date().toISOString(),
      })
      .eq("id", itemId)
      .select("id"),
    { expectRows: true, fallback: "/qip" },
  );
  revalidatePath("/qip");
}
