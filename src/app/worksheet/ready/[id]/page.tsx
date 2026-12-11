import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPrintable, isThemeable } from "@/lib/printables/catalogue";
import { getTheme } from "@/lib/printables/themes";
import { parsePictures, pictureSlots } from "@/lib/printables/craftPictures";
import ReadySheetClient from "./ReadySheetClient";

export const metadata: Metadata = { title: "Ready-to-print sheet · DR. SparkPlay" };

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ name?: string | string[]; theme?: string; pic?: string | string[] }>;
}

export default async function ReadySheetPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { name, theme, pic } = await searchParams;
  const entry = getPrintable(id);
  // Classic entries print through /worksheet — only library renderers live here
  if (!entry || entry.source !== "sheet") notFound();

  const names = (Array.isArray(name) ? name : name ? [name] : [])
    .flatMap((n) => n.split(","))
    .map((n) => n.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 100);
  const themeId = isThemeable(entry) ? getTheme(theme ?? entry.theme).id : null;

  const pictures = parsePictures(Array.isArray(pic) ? pic[0] : pic, pictureSlots(entry.spec));

  return <ReadySheetClient entry={entry} initialNames={names} initialThemeId={themeId} initialPictures={pictures} />;
}
