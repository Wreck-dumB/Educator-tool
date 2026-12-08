import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import { getShiftAccess } from "@/lib/supabase/shiftAccess";
import { getEylfOutcomes } from "@/lib/supabase/eylf";
import { generateHomeIdea, type ChildObservationSummary } from "@/lib/anthropic";
import { isRateLimited } from "@/lib/rateLimit";
import { redactEnrolledChildNames } from "@/lib/childNameGuard";
import { decryptField } from "@/lib/encryption";
import { checkAndConsumeCredit, creditErrorResponse, refundCredit } from "@/lib/credits";
import {
  describeAge,
  getLearningSettings,
  getRoomBudgets,
  isOfficeReserveReached,
} from "@/lib/supabase/homeLearning";

// SparkPlay Learning: an educator asks the app to draft a play idea for a
// child's family. The draft is saved with status 'draft' and is never visible
// to the family until an educator checks it and presses Send.
//
// Body: { childId: string, observationId?: string, includeSupportNeeds?: boolean, focus?: string }
// Returns: { ideaId: string }

const CREDIT_REASON = "sparkplay_learning_idea";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  if (await isRateLimited(`home-idea:${user.id}`, 20, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "That's a lot of ideas in a short time. Try again in a little while." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || typeof body.childId !== "string" || !body.childId) {
    return NextResponse.json({ error: "childId is required" }, { status: 400 });
  }
  const childId: string = body.childId;
  const observationId: string | null = typeof body.observationId === "string" && body.observationId ? body.observationId : null;
  const includeSupportNeeds = body.includeSupportNeeds === true;
  const focus = typeof body.focus === "string" && body.focus.trim() ? body.focus.trim().slice(0, 100) : null;

  // Same on-shift rule as the rest of the child-data pages.
  const access = await getShiftAccess();
  if (!access.allowed) {
    return NextResponse.json({ error: "Sign in for your shift to suggest ideas for children." }, { status: 403 });
  }

  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) return NextResponse.json({ error: "No active service membership" }, { status: 403 });

  const settings = await getLearningSettings(ownerUserId);
  if (!settings.enabled) {
    return NextResponse.json({ error: "SparkPlay Learning is turned off for this service." }, { status: 403 });
  }

  // RLS scopes this to the caller's service.
  const { data: child } = await supabase
    .from("children")
    .select(
      "id, date_of_birth, room_id, current_interests, additional_needs, is_anaphylaxis_risk, dietary_restrictions, medical_conditions",
    )
    .eq("id", childId)
    .maybeSingle();
  if (!child) return NextResponse.json({ error: "Child not found" }, { status: 404 });

  // Room budget for the month.
  const budgets = await getRoomBudgets(ownerUserId, settings.credits_per_child_per_month);
  const budget = budgets.find((b) => b.roomId === child.room_id);
  if (!budget || budget.used >= budget.limit) {
    return NextResponse.json(
      {
        error: `${budget?.roomName ?? "This room"} has used its SparkPlay Learning credits for this month. ${
          access.role === "staff"
            ? "Ask your director to raise the room budget."
            : "You can raise it in Settings → SparkPlay Learning."
        }`,
      },
      { status: 402 },
    );
  }

  if (await isOfficeReserveReached(settings.office_reserve_credits)) {
    return NextResponse.json(
      { error: "The service's remaining credits are kept for office tools this month. Ask your director to top up." },
      { status: 402 },
    );
  }

  // Gather what the app knows. Free text routinely contains the child's real
  // name, so everything is redacted before it reaches the AI.
  const [{ data: sharedObs }, { data: sourceObs }, { data: milestoneObs }] = await Promise.all([
    supabase
      .from("observations")
      .select("note_text, observed_at")
      .eq("child_id", childId)
      .not("shared_with_parent_at", "is", null)
      .order("observed_at", { ascending: false })
      .limit(5),
    observationId
      ? supabase.from("observations").select("note_text").eq("id", observationId).eq("child_id", childId).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("child_milestone_observations")
      .select("milestone_id, custom_milestone_text, observed_at")
      .eq("child_id", childId)
      .order("observed_at", { ascending: false })
      .limit(6),
  ]);

  const sharedObservations: ChildObservationSummary[] = await Promise.all(
    (sharedObs ?? []).map(async (o) => ({
      noteText: await redactEnrolledChildNames(o.note_text.slice(0, 300)),
      observedAt: new Date(o.observed_at).toLocaleDateString("en-AU"),
      eylfCodes: [],
    })),
  );

  const milestoneIds = (milestoneObs ?? []).map((m) => m.milestone_id).filter((id): id is string => Boolean(id));
  const { data: milestoneRows } =
    milestoneIds.length > 0
      ? await supabase.from("developmental_milestones").select("id, domain, milestone_text").in("id", milestoneIds)
      : { data: [] as { id: string; domain: string; milestone_text: string }[] };
  const milestoneById = new Map((milestoneRows ?? []).map((m) => [m.id, m]));
  const recordedMilestones: string[] = (
    await Promise.all(
      (milestoneObs ?? []).map(async (m) => {
        const linked = m.milestone_id ? milestoneById.get(m.milestone_id) : undefined;
        if (linked) return `${linked.milestone_text} (${linked.domain.replace("_", " ")})`;
        // Custom milestone text is free text an educator typed: redact names.
        return m.custom_milestone_text ? redactEnrolledChildNames(m.custom_milestone_text.slice(0, 200)) : "";
      }),
    )
  ).filter(Boolean);

  const restrictionParts: string[] = [];
  if (child.is_anaphylaxis_risk) restrictionParts.push("ANAPHYLAXIS RISK (see conditions)");
  if (child.dietary_restrictions) restrictionParts.push(child.dietary_restrictions);
  if (child.medical_conditions) restrictionParts.push(child.medical_conditions);

  const interests = child.current_interests ? await redactEnrolledChildNames(child.current_interests) : null;
  const sourceObservation = sourceObs?.note_text ? await redactEnrolledChildNames(sourceObs.note_text.slice(0, 600)) : null;
  const restrictions = restrictionParts.length > 0 ? await redactEnrolledChildNames(restrictionParts.join("; ")) : null;
  const rawNeeds = includeSupportNeeds ? decryptField(child.additional_needs) : null;
  const supportNeeds = rawNeeds ? await redactEnrolledChildNames(rawNeeds.slice(0, 500)) : null;

  const credit = await checkAndConsumeCredit(CREDIT_REASON);
  if (!credit.ok) return NextResponse.json(creditErrorResponse(credit.reason), { status: 402 });

  const outcomes = await getEylfOutcomes();
  const validCodes = new Set(outcomes.map((o) => o.code));

  let idea;
  try {
    idea = await generateHomeIdea(
      {
        ageDescription: describeAge(child.date_of_birth),
        interests,
        sharedObservations,
        sourceObservation,
        recordedMilestones,
        restrictions,
        supportNeeds,
        focus,
      },
      outcomes,
    );
  } catch (err) {
    console.error("Home idea generation failed", err);
    await refundCredit(`${CREDIT_REASON}_refund`);
    return NextResponse.json({ error: "Couldn't write an idea just now. Please try again." }, { status: 502 });
  }

  const { data: saved, error } = await supabase
    .from("home_learning_ideas")
    .insert({
      owner_user_id: ownerUserId,
      child_id: childId,
      room_id: child.room_id,
      source: "educator",
      status: "draft",
      title: idea.title,
      why_this_idea: idea.why_this_idea,
      materials: idea.materials,
      steps: idea.steps,
      conversation_starters: idea.conversation_starters,
      make_it_easier: idea.make_it_easier ?? null,
      make_it_harder: idea.make_it_harder ?? null,
      safety_note: idea.safety_note ?? null,
      eylf_codes: idea.eylf_codes.filter((c) => validCodes.has(c)),
      observation_id: observationId,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error || !saved) {
    console.error("Saving home idea failed", error);
    await refundCredit(`${CREDIT_REASON}_refund`);
    return NextResponse.json({ error: "Couldn't save the idea. Please try again." }, { status: 500 });
  }

  return NextResponse.json({ ideaId: saved.id });
}
