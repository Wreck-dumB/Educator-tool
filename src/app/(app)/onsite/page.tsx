/* eslint-disable react/no-children-prop */
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";
import { getOnsiteData, getRatioData } from "@/lib/supabase/signinBoard";
import OnsiteBoard from "./OnsiteBoard";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "On Site Board · DR. SparkPlay" };

function todayAEST(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" });
}

export default async function OnsitePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const ownerUserId = await getMyServiceOwnerId();
  if (!ownerUserId) redirect("/family/setup");

  const today = todayAEST();

  const [onsite, ratioData, serviceRow] = await Promise.all([
    getOnsiteData(today, ownerUserId),
    getRatioData(today, ownerUserId),
    supabase.from("services").select("jurisdiction").eq("director_user_id", ownerUserId).maybeSingle(),
  ]);

  const jurisdiction = (serviceRow.data?.jurisdiction ?? "national") as string;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-6">
      <OnsiteBoard
        children={onsite.children}
        staff={onsite.staff}
        visitors={onsite.visitors}
        rooms={onsite.rooms}
        ratioRooms={ratioData.rooms}
        totalSignedInStaff={ratioData.totalSignedInStaff}
        today={today}
        jurisdiction={jurisdiction}
      />
    </div>
  );
}
