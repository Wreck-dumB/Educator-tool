import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { loadMeeting } from "@/lib/meetingData";
import { fmtDate } from "@/lib/meetings";
import PrintButton from "@/app/parent/(portal)/file/PrintButton";
import MinutesView from "../MinutesView";

export const metadata: Metadata = { title: "Print · Staff meeting · DR. SparkPlay" };

// A clean agenda (before) or minutes (after) to print or save as PDF.
export default async function PrintMeetingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await loadMeeting(id);
  if (!data) notFound();
  const { meeting, items, actions, sourceActions, team } = data;
  const held = meeting.status === "held";
  return (
    <div className="mx-auto max-w-3xl bg-white p-6 print:p-0">
      <div className="mb-4 flex items-center justify-between gap-3 print:hidden">
        <Link href={`/meetings/${meeting.id}`} className="text-sm font-medium text-coral-dark hover:underline">
          ← Back to the meeting
        </Link>
        <PrintButton />
      </div>
      <h1 className="font-display text-3xl font-semibold text-ink">
        {meeting.title}: {held ? "minutes" : "agenda"}
      </h1>
      <p className="mb-6 text-sm text-ink/70">
        {fmtDate(meeting.meeting_date, true)}
        {meeting.start_time ? ` · ${meeting.start_time.slice(0, 5)}` : ""}
        {meeting.location ? ` · ${meeting.location}` : ""}
      </p>
      <MinutesView meeting={meeting} items={items} actions={actions} sourceActions={sourceActions} team={new Map(team.map((t) => [t.id, t.name]))} print />
    </div>
  );
}
