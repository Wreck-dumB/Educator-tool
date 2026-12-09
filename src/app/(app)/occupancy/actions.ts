"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ensureSaved } from "@/lib/actionError";

export async function setRoomCapacity(roomId: string, capacity: number) {
  // Reject junk sent straight to the action (negative, fractional, absurd).
  if (!Number.isInteger(capacity) || capacity < 0 || capacity > 500) return;
  const supabase = await createClient();
  await ensureSaved(await supabase.from("rooms").update({ capacity }).eq("id", roomId).select("id"), { expectRows: true });
  revalidatePath("/occupancy");
}
