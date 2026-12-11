"use client";

import { useRef, useState } from "react";

// Picks one photo and shrinks it on the phone before it's sent: phone photos
// are often bigger than the 4.5 MB an upload may be, and iPhones save HEIC,
// which the server can't read. Redrawing it as a JPEG (longest side 1600px)
// fixes both, and also drops the hidden location data. If the browser can't
// redraw it, the original is sent and the server checks it.
const MAX_SIDE = 1600;

async function shrink(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  if (!blob) throw new Error("no blob");
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}

export default function TriedPhotoInput() {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    if (!file) return;
    setBusy(true);
    try {
      const small = await shrink(file);
      const dt = new DataTransfer();
      dt.items.add(small);
      e.target.files = dt.files;
      setPreview(URL.createObjectURL(small));
    } catch {
      setPreview(URL.createObjectURL(file));
    } finally {
      setBusy(false);
    }
  }

  function clear() {
    if (input.current) input.current.value = "";
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
  }

  return (
    <div>
      <label htmlFor="tried-photo" className="block text-sm font-medium text-ink">
        📸 Add a photo <span className="font-normal text-ink/70">(optional)</span>
      </label>
      <input
        ref={input}
        id="tried-photo"
        name="photo"
        type="file"
        accept="image/*"
        onChange={onChange}
        className="mt-1 block w-full text-sm text-ink file:mr-3 file:rounded-full file:border-0 file:bg-coral-light file:px-4 file:py-2 file:font-medium file:text-coral-dark"
      />
      {busy && <p className="mt-2 text-sm text-ink/70">Getting the photo ready…</p>}
      {preview && (
        <div className="mt-3 flex items-end gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="The photo you chose" className="max-h-48 rounded-xl border border-coral-light" />
          <button type="button" onClick={clear} className="text-sm font-medium text-ink/70 hover:text-coral-dark hover:underline">
            Remove photo
          </button>
        </div>
      )}
    </div>
  );
}
