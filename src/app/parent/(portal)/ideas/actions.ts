"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { stripImageMetadata } from "@/lib/stripImageMetadata";
import { friendlyDbError } from "@/lib/actionError";
import { removeTryPhoto, TRY_BUCKET, TRY_NOTE_MAX } from "@/lib/supabase/homeLearningTries";

const PHOTO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

function back(ideaId: string, params: Record<string, string>): never {
  const q = new URLSearchParams(params).toString();
  redirect(`/parent/ideas/${ideaId}?${q}#tried`);
}

/** "We tried it!": a note and/or one photo for a play idea sent to the family. */
export async function addTry(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const ideaId = String(formData.get("idea_id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(ideaId)) redirect("/parent");
  const note = String(formData.get("note") ?? "").trim().slice(0, TRY_NOTE_MAX);
  const photo = formData.get("photo");
  const hasPhoto = photo instanceof File && photo.size > 0;

  if (!note && !hasPhoto) back(ideaId, { error: "Add a photo or a few words about how it went." });

  // Row-level rules only show a family ideas sent for their own child, so
  // finding it here is what allows the upload below.
  const { data: idea } = await supabase
    .from("home_learning_ideas")
    .select("id, owner_user_id, status")
    .eq("id", ideaId)
    .eq("status", "sent")
    .maybeSingle();
  if (!idea) redirect("/parent");

  let photoPath: string | null = null;
  if (hasPhoto) {
    const file = photo as File;
    const ext = PHOTO_TYPES[file.type];
    if (!ext) back(ideaId, { error: "Please choose a photo (JPEG or PNG). On iPhone, pick it from Photos." });
    if (file.size > MAX_PHOTO_BYTES) back(ideaId, { error: "That photo is too big (4 MB most). Try a smaller one." });
    let clean: Buffer;
    try {
      // Removes the GPS location (your home), time taken and phone details.
      const result = await stripImageMetadata(await file.arrayBuffer(), file.type);
      if (!result.stripped) throw new Error("not stripped");
      clean = result.data;
    } catch {
      back(ideaId, { error: "That photo couldn't be read. Try taking it again or choose a different one." });
    }
    photoPath = `${idea.owner_user_id}/${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await createAdminClient()
      .storage.from(TRY_BUCKET)
      .upload(photoPath, clean!, { contentType: file.type === "image/jpg" ? "image/jpeg" : file.type, upsert: false });
    if (upErr) {
      console.error("[addTry] upload failed", upErr.message);
      back(ideaId, { error: "The photo didn't upload. Check your connection and try again." });
    }
  }

  const { error } = await supabase.from("home_learning_tries").insert({ idea_id: ideaId, note, photo_path: photoPath });
  if (error) {
    await removeTryPhoto(photoPath);
    back(ideaId, { error: friendlyDbError(error) });
  }
  revalidatePath(`/parent/ideas/${ideaId}`);
  revalidatePath("/parent");
  back(ideaId, { posted: "1" });
}

/** A family removes one of their own posts (and its photo). */
export async function removeTry(formData: FormData) {
  const supabase = await createClient();
  const tryId = String(formData.get("try_id") ?? "");
  const ideaId = String(formData.get("idea_id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(ideaId)) redirect("/parent");
  const { data, error } = await supabase.from("home_learning_tries").delete().eq("id", tryId).select("photo_path");
  if (error || !data || data.length === 0) back(ideaId, { error: "That post couldn't be removed. Refresh and try again." });
  await removeTryPhoto(data[0].photo_path);
  revalidatePath(`/parent/ideas/${ideaId}`);
  back(ideaId, { removed: "1" });
}
