import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generatePolicy } from "@/lib/anthropic";
import { isRateLimited } from "@/lib/rateLimit";
import { checkAndConsumeCredit, creditErrorResponse, refundCredit } from "@/lib/credits";
import { findEnrolledChildNameMentions } from "@/lib/childNameGuard";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  if (await isRateLimited(`policy:${user.id}`, 20, 60 * 60 * 1000)) {
    return NextResponse.json(
      { error: "You've hit the generation limit for now — try again in a bit." },
      { status: 429 },
    );
  }

  const body = await request.json().catch(() => null);
  const category = typeof body?.category === "string" ? body.category.trim().slice(0, 120) : "";
  const userInput = typeof body?.userInput === "string" ? body.userInput.trim().slice(0, 3000) : "";
  if (!category || !userInput) {
    return NextResponse.json({ error: "Category and description are required" }, { status: 400 });
  }

  const childNameMatches = await findEnrolledChildNameMentions(userInput);
  if (childNameMatches.length > 0) {
    return NextResponse.json(
      {
        error: `Your description appears to name a child from your centre ("${childNameMatches.join('", "')}"). Policies and procedures must stay generic — describe the situation without naming a specific child, then try again.`,
      },
      { status: 400 },
    );
  }

  // Charge only once the request is valid and we're about to call the AI;
  // refunded below if the AI call fails.
  const credit = await checkAndConsumeCredit("policy");
  if (!credit.ok) {
    return NextResponse.json(creditErrorResponse(credit.reason), { status: credit.reason === "out_of_credits" ? 402 : 403 });
  }

  let raw;
  try {
    raw = await generatePolicy(category, userInput);
  } catch (err) {
    console.error("Policy generation failed", err);
    await refundCredit("policy-failed");
    return NextResponse.json({ error: "Failed to generate policy" }, { status: 502 });
  }

  // generatePolicy() already sanitizes title/array fields against a
  // malformed AI response (see sanitizeRawPolicy in lib/anthropic.ts).
  return NextResponse.json({
    title: raw.title,
    purpose: raw.purpose ?? null,
    scope: raw.scope ?? null,
    procedureSteps: raw.procedure_steps,
    relatedLegislation: raw.related_legislation,
    suggestedAdditions: raw.suggested_additions,
  });
}
