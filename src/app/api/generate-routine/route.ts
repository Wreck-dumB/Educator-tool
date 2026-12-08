import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateDailyRoutine, type DailyRoutineInput } from "@/lib/anthropic";
import { isRateLimited } from "@/lib/rateLimit";
import { checkAndConsumeCredit, creditErrorResponse, refundCredit } from "@/lib/credits";
import { todayInCentre } from "@/lib/dates";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  if (await isRateLimited(`routine:${user.id}`, 10, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Rate limit reached — try again shortly." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);

  const input: DailyRoutineInput = {
    date: typeof body?.date === "string" ? body.date : todayInCentre(),
    dayName: typeof body?.dayName === "string" ? body.dayName : "",
    childCount: typeof body?.childCount === "number" ? body.childCount : 10,
    ageRange: typeof body?.ageRange === "string" ? body.ageRange : undefined,
    roomName: typeof body?.roomName === "string" ? body.roomName : undefined,
    focusTopic: typeof body?.focusTopic === "string" ? body.focusTopic : undefined,
    plannedActivities: Array.isArray(body?.plannedActivities)
      ? (body.plannedActivities as unknown[]).filter((a): a is string => typeof a === "string").slice(0, 10)
      : [],
  };

  // Charge only once the request is valid and we're about to call the AI;
  // refunded below if the AI call fails.
  const credit = await checkAndConsumeCredit("generate-routine");
  if (!credit.ok) {
    return NextResponse.json(creditErrorResponse(credit.reason), { status: credit.reason === "out_of_credits" ? 402 : 403 });
  }

  let blocks;
  try {
    blocks = await generateDailyRoutine(input);
  } catch (err) {
    console.error("Daily routine generation failed", err);
    await refundCredit("generate-routine-failed");
    return NextResponse.json({ error: "Failed to generate daily routine" }, { status: 502 });
  }
  return NextResponse.json({ blocks });
}
