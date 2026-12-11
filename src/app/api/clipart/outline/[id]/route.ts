import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { CLIPART_ITEMS } from "@/lib/clipart";
import { vectorToLineArt } from "@/lib/lineArt";

// Colour-in outline of a library picture, for craft templates (puppets,
// stand-ups, cards). Hand-drawn library art only: no AI, no credits. Login is
// required by the proxy like every other /api route.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = CLIPART_ITEMS.find((i) => i.id === id);
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const svg = await readFile(path.join(process.cwd(), "public", item.src));
  const png = await vectorToLineArt(svg, 512, 2);
  return new NextResponse(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=604800" },
  });
}
