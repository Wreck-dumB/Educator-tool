"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import type { PolicySuggestion } from "@/lib/types/domain";
import { ensureSaved } from "@/lib/actionError";

export async function savePolicy(
  category: string,
  userInput: string,
  suggestion: PolicySuggestion,
): Promise<{ id: string } | { error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Not authenticated" };
  }

  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) {
    return { error: "No active service membership" };
  }

  const title = suggestion.title?.trim() || `${category} Policy`;

  const { data, error } = await supabase
    .from("policies")
    .insert({
      owner_user_id: ownerUserId,
      category,
      title,
      your_input: userInput,
      purpose: suggestion.purpose,
      scope: suggestion.scope,
      procedure_steps: suggestion.procedureSteps,
      related_legislation: suggestion.relatedLegislation,
      suggested_additions: suggestion.suggestedAdditions,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { error: error?.message ?? "Could not save policy" };
  }

  revalidatePath("/policies");
  return { id: data.id };
}

export async function markPolicyReviewed(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const id = formData.get("id") as string;
  await ensureSaved(await supabase.from("policies").update({ reviewed_at: new Date().toISOString() }).eq("id", id).select("id"), { expectRows: true });
  revalidatePath(`/policies/${id}`);
  revalidatePath("/policies");
}

// Regulation 172: families get at least 14 days' notice before a change to a
// policy that affects them (fees, the way children are cared for), unless the
// change is needed urgently for children's safety (then as soon as practicable).
export async function notifyFamiliesOfPolicyChange(formData: FormData) {
  const { requireStaffContext } = await import("@/lib/supabase/regulatory");
  const { createAdminClient } = await import("@/lib/supabase/admin");
  const { redirect } = await import("next/navigation");
  const ctx = await requireStaffContext();
  const id = formData.get("id") as string;
  if (!ctx.isManager) redirect(`/policies/${id}?error=Only+the+Director+or+2IC+can+notify+families`);
  const summary = (formData.get("change_summary") as string)?.trim();
  const effective = formData.get("change_effective_from") as string;
  const urgent = formData.get("urgent_safety") === "on";
  if (!summary || !effective) redirect(`/policies/${id}?error=Describe+the+change+and+when+it+starts`);
  const earliest = new Date();
  earliest.setDate(earliest.getDate() + 14);
  if (!urgent && effective < earliest.toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" })) {
    redirect(`/policies/${id}?error=${encodeURIComponent("The change must start at least 14 days from today, unless it is urgently needed for children's safety.")}`);
  }
  const { data: policy } = await ctx.supabase.from("policies").select("title").eq("id", id).eq("owner_user_id", ctx.ownerUserId).maybeSingle();
  if (!policy) return redirect(`/policies?error=${encodeURIComponent("Policy not found.")}`);
  const admin = createAdminClient();
  const { data: kids } = await admin.from("children").select("id").eq("owner_user_id", ctx.ownerUserId).is("enrolment_ended_at", null);
  const { data: links } = kids?.length
    ? await admin.from("parent_child_links").select("parent_user_id").in("child_id", kids.map((k) => k.id))
    : { data: [] as { parent_user_id: string }[] };
  const parents = [...new Set((links ?? []).map((l) => l.parent_user_id))];
  if (parents.length) {
    await admin.from("parent_notifications").insert(
      parents.map((p) => ({
        recipient_user_id: p,
        type: "broadcast_message" as const,
        title: `Policy change: ${policy.title} (from ${new Date(effective + "T00:00:00").toLocaleDateString("en-AU")})`,
        body: summary,
        href: "/parent",
      })),
    );
  }
  await ctx.supabase
    .from("policies")
    .update({ families_notified_at: new Date().toISOString(), change_effective_from: effective, change_summary: summary })
    .eq("id", id);
  revalidatePath(`/policies/${id}`);
  redirect(`/policies/${id}?ok=${encodeURIComponent(`${parents.length} families notified.`)}`);
}
