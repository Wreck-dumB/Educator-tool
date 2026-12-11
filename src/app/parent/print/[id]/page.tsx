import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { audienceOf, getPrintable, isThemeable } from "@/lib/printables/catalogue";
import { getTheme } from "@/lib/printables/themes";
import { parsePictures, pictureSlots } from "@/lib/printables/craftPictures";
import ReadySheetClient from "@/app/worksheet/ready/[id]/ReadySheetClient";

export const metadata: Metadata = { title: "Print at home · DR. SparkPlay" };

// A ready-to-print sheet opened from the parent app's "Play at home" shelf.
// Same sheet as the centre prints; educator-only cards aren't offered.
export default async function FamilyPrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ name?: string | string[]; theme?: string; pic?: string | string[] }>;
}) {
  const { id } = await params;
  const { name, theme, pic } = await searchParams;
  const entry = getPrintable(id);
  if (!entry || entry.source !== "sheet" || audienceOf(entry) === "educator") notFound();

  const names = (Array.isArray(name) ? name : name ? [name] : [])
    .flatMap((n) => n.split(","))
    .map((n) => n.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 10);
  const themeId = isThemeable(entry) ? getTheme(theme ?? entry.theme).id : null;
  const pictures = parsePictures(Array.isArray(pic) ? pic[0] : pic, pictureSlots(entry.spec));

  return <ReadySheetClient entry={entry} initialNames={names} initialThemeId={themeId} initialPictures={pictures} family />;
}
