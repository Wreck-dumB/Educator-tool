import sharp from "sharp";

/**
 * Removes hidden metadata from a photo before it is stored: GPS location
 * (which can reveal a child's home or the centre), the time it was taken,
 * the phone's make, model and serial, and any embedded thumbnail (which can
 * still show the uncropped original).
 *
 * The picture is re-encoded in the same format with its rotation applied,
 * so it still displays the right way up. Only the colour profile is kept.
 * Anything sharp can't read (PDF, HEIC) is returned unchanged with
 * `stripped: false`, so the caller can decide what to do.
 */
export async function stripImageMetadata(
  input: ArrayBuffer | Buffer,
  contentType: string,
): Promise<{ data: Buffer; stripped: boolean }> {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const kind = contentType === "image/jpeg" || contentType === "image/jpg" ? "jpeg" : contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : null;
  if (!kind) return { data: buf, stripped: false };
  try {
    // .rotate() with no angle bakes in the EXIF orientation; sharp drops all
    // other metadata on output unless asked to keep it.
    let img = sharp(buf, { failOn: "error" }).rotate().keepIccProfile();
    img = kind === "jpeg" ? img.jpeg({ quality: 88, mozjpeg: true }) : kind === "png" ? img.png() : img.webp({ quality: 88 });
    return { data: await img.toBuffer(), stripped: true };
  } catch (e) {
    console.error("[stripImageMetadata] could not read image:", (e as Error).message);
    throw new Error("That photo couldn't be read. Try taking it again or saving it as a JPEG.");
  }
}
