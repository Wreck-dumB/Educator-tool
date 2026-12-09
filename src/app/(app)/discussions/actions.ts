"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaffContext } from "@/lib/supabase/regulatory";
import { applyPolicySnapshot } from "@/lib/supabase/policyChanges";
import { cleanSnapshot } from "@/lib/policyEdits";
import { ensureSaved, failBack, friendlyDbError } from "@/lib/actionError";
import type { ChangeProposalKind } from "@/lib/types/database.types";
import { notifyProposalDecided, notifyTeamOfProposal } from "@/lib/supabase/staffNotifications";

function back(id: string, msg?: string, ok?: string): never {
  const q = msg ? `?error=${encodeURIComponent(msg)}` : ok ? `?ok=${encodeURIComponent(ok)}` : "";
  redirect(`/discussions/${id}${q}`);
}

/** Raise a QIP point (or a suggested change to a QIP item) for the team to discuss. */
export async function raiseQipDiscussion(formData: FormData) {
  const ctx = await requireStaffContext();
  const kind = (formData.get("kind") as ChangeProposalKind) || "qip_general";
  if (!["qip_item", "qip_general", "qip_checkin"].includes(kind)) return failBack("Unknown kind of discussion.");
  const title = ((formData.get("title") as string) ?? "").trim().slice(0, 300);
  const details = ((formData.get("details") as string) ?? "").trim().slice(0, 5000) || null;
  const qa = Number(formData.get("quality_area_number")) || null;
  const qipItemId = (formData.get("qip_item_id") as string) || null;
  const status = formData.get("proposed_status") as string;
  if (!title) return failBack("Give it a short title so the team knows what it's about.", "/qip");

  const { data, error } = await ctx.supabase
    .from("change_proposals")
    .insert({
      owner_user_id: ctx.ownerUserId,
      kind,
      qip_item_id: kind === "qip_item" ? qipItemId : null,
      quality_area_number: qa && qa >= 1 && qa <= 7 ? qa : null,
      title,
      details,
      proposed: kind === "qip_item" && ["not_started", "in_progress", "achieved"].includes(status) ? { status: status as "achieved" } : null,
    })
    .select("id")
    .single();
  if (error || !data) return failBack(friendlyDbError(error), "/qip");
  await notifyTeamOfProposal(data.id);
  revalidatePath("/discussions");
  revalidatePath("/qip");
  redirect(`/discussions/${data.id}?ok=${encodeURIComponent("Raised for discussion. The team can now add comments.")}`);
}

export async function addProposalComment(formData: FormData) {
  const ctx = await requireStaffContext();
  const id = formData.get("proposal_id") as string;
  const body = ((formData.get("body") as string) ?? "").trim().slice(0, 3000);
  if (!body) back(id, "Write a comment first.");
  await ensureSaved(await ctx.supabase.from("change_proposal_comments").insert({ proposal_id: id, owner_user_id: ctx.ownerUserId, body }), { fallback: `/discussions/${id}` });
  revalidatePath(`/discussions/${id}`);
  redirect(`/discussions/${id}#comments`);
}

export async function withdrawProposal(formData: FormData) {
  const ctx = await requireStaffContext();
  const id = formData.get("proposal_id") as string;
  await ensureSaved(await ctx.supabase.from("change_proposals").update({ status: "withdrawn" }).eq("id", id).eq("created_by", ctx.user.id).eq("status", "open").select("id"), { expectRows: true, fallback: `/discussions/${id}` });
  revalidatePath("/discussions");
  back(id, undefined, "Withdrawn.");
}

/**
 * Director/2IC final decision. Accepting a policy proposal applies the
 * proposed wording (old wording kept in the version history). Accepting a QIP
 * item proposal applies its suggested status. Accepting a check-in or general
 * point can add it to the QIP as an improvement item.
 */
export async function decideProposal(formData: FormData) {
  const ctx = await requireStaffContext();
  const id = formData.get("proposal_id") as string;
  const decision = formData.get("decision") as string;
  const note = ((formData.get("decision_note") as string) ?? "").trim().slice(0, 2000) || null;
  if (!ctx.isManager) back(id, "Only the Director or 2IC can make the final decision.");
  if (decision !== "accepted" && decision !== "declined") back(id, "Choose accept or decline.");
  if (decision === "declined" && !note) back(id, "Add a short reason so the team knows why it was declined.");

  const { data: p } = await ctx.supabase.from("change_proposals").select("*").eq("id", id).eq("owner_user_id", ctx.ownerUserId).maybeSingle();
  if (!p) back(id, "Not found.");
  if (p.status !== "open") back(id, "This has already been decided.");

  let doneMsg = decision === "accepted" ? "Accepted." : "Declined.";
  if (decision === "accepted") {
    if (p.kind === "policy" && p.policy_id && p.proposed && "policy" in p.proposed) {
      const { data: current } = await ctx.supabase.from("policies").select("*").eq("id", p.policy_id).maybeSingle();
      if (!current) back(id, "The policy no longer exists.");
      if ((current.version ?? 1) !== p.base_version) {
        back(id, "The policy has been changed since this was proposed, so applying it would undo those changes. Decline this one and raise the change again on the current wording.");
      }
      const next = cleanSnapshot(p.proposed.policy);
      if (!next) back(id, "The proposed wording is empty.");
      const res = await applyPolicySnapshot(ctx.supabase, current, next, `${p.title}${note ? ` (${note})` : ""}`);
      if ("error" in res) back(id, res.error);
      doneMsg = "Accepted. The policy now uses the new wording; the old wording is in its version history.";
    }
    if (p.kind === "qip_item" && p.qip_item_id && p.proposed && "status" in p.proposed) {
      const r = await ctx.supabase.from("qip_items").update({ status: p.proposed.status, updated_at: new Date().toISOString() }).eq("id", p.qip_item_id).select("id");
      if (r.error || !r.data?.length) back(id, r.error ? friendlyDbError(r.error) : "Couldn't update the QIP item.");
      doneMsg = "Accepted. The QIP item's status has been updated.";
    }
    if ((p.kind === "qip_checkin" || p.kind === "qip_general") && formData.get("add_to_qip") === "on") {
      const { getOrCreateQip } = await import("@/lib/supabase/qip");
      const qip = await getOrCreateQip();
      if (!qip) back(id, "Couldn't open the QIP.");
      const r = await ctx.supabase.from("qip_items").insert({
        qip_id: qip.id,
        owner_user_id: ctx.ownerUserId,
        quality_area_number: p.quality_area_number ?? 7,
        standard_code: null,
        item_type: "improvement",
        description: `${p.title}${p.details ? `: ${p.details}` : ""}${note ? ` (Decision: ${note})` : ""}`.slice(0, 2000),
        priority: "medium",
        success_measure: null,
        steps: [],
        timeframe: null,
      }).select("id");
      if (r.error) back(id, friendlyDbError(r.error));
      doneMsg = "Accepted and added to the QIP as an improvement item.";
    }
  }

  const r = await ctx.supabase.from("change_proposals").update({ status: decision, decision_note: note }).eq("id", id).eq("status", "open").select("id");
  if (r.error || !r.data?.length) back(id, r.error ? friendlyDbError(r.error) : "Couldn't record the decision.");
  await notifyProposalDecided(id);
  revalidatePath("/discussions");
  revalidatePath("/qip");
  back(id, undefined, doneMsg);
}
