import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getPolicy } from "@/lib/supabase/policies";
import { amendPolicyText } from "@/lib/anthropic";
import { isRateLimited } from "@/lib/rateLimit";
import { checkAndConsumeCredit, creditErrorResponse, refundCredit } from "@/lib/credits";
import { findEnrolledChildNameMentions } from "@/lib/childNameGuard";
import { cleanSnapshot, editBeforeText, editIsValid } from "@/lib/policyEdits";

export const runtime = "nodejs";
export const maxDuration = 120;

/**
 * AI tracked-change edits on a centre's own policy. Body: { draft, instruction }.
 * `draft` is what's in the editor now (may already include the educator's own
 * typing); line numbers in the reply refer to it. Nothing is saved here.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { id } = await params;
  const policy = await getPolicy(id); // RLS: only this centre's staff can read it
  if (!policy) return NextResponse.json({ error: "Policy not found" }, { status: 404 });

  if (await isRateLimited(`policy-amend:${user.id}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "You've made a lot of AI changes this hour. Try again shortly, or edit the wording by hand." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const instruction = typeof body?.instruction === "string" ? body.instruction.trim().slice(0, 2000) : "";
  const draft = cleanSnapshot(body?.draft);
  if (!instruction) return NextResponse.json({ error: "Say what you'd like changed." }, { status: 400 });
  if (!draft) return NextResponse.json({ error: "The policy text didn't come through. Reload the page and try again." }, { status: 400 });

  const names = await findEnrolledChildNameMentions(instruction);
  if (names.length > 0) {
    return NextResponse.json(
      { error: `Your instruction appears to name a child from your centre ("${names.join('", "')}"). Policies must stay generic. Describe the change without naming a child.` },
      { status: 400 },
    );
  }

  const credit = await checkAndConsumeCredit("policy-amend");
  if (!credit.ok) return NextResponse.json(creditErrorResponse(credit.reason), { status: credit.reason === "out_of_credits" ? 402 : 403 });

  try {
    const result = await amendPolicyText(draft, instruction);
    const edits = result.edits
      .filter((e) => editIsValid(draft, e))
      .map((e) => ({ ...e, before: editBeforeText(draft, e) }));
    if (edits.length === 0 && result.notes.length === 0) {
      await refundCredit("policy-amend-empty");
      return NextResponse.json({ edits: [], notes: ["The AI didn't find anything to change for that instruction. Try being more specific, e.g. which section or which words."] });
    }
    return NextResponse.json({ edits, notes: result.notes });
  } catch (err) {
    console.error("Policy amend failed", err);
    await refundCredit("policy-amend-failed");
    return NextResponse.json({ error: "The AI couldn't make that change just now. Please try again, or edit the wording by hand." }, { status: 502 });
  }
}
