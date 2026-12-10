import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function switchCentre(formData: FormData) {
  "use server";
  const supabase = await createClient();
  const { data: ok } = await supabase.rpc("set_working_centre", { _service_id: String(formData.get("service_id")) });
  revalidatePath("/", "layout");
  redirect(ok ? "/dashboard" : "/dashboard?failed=" + encodeURIComponent("You're not an active member of that centre."));
}

/** Shown only to people who work at more than one centre. */
export default function WorkingCentreSwitcher({
  centres,
  currentServiceId,
}: {
  centres: { id: string; name: string }[];
  currentServiceId: string | null;
}) {
  if (centres.length < 2) return null;
  return (
    <form action={switchCentre} className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-sage bg-sage-light/50 px-4 py-2 text-sm print:hidden">
      <label htmlFor="working-centre" className="font-semibold text-ink">Working at</label>
      <select id="working-centre" name="service_id" defaultValue={currentServiceId ?? undefined} className="min-h-9 rounded-xl border border-sage bg-white px-2 py-1 text-sm">
        {centres.map((c) => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>
      <button className="min-h-9 rounded-full bg-sage-dark px-3 py-1 text-xs font-semibold text-white">Switch</button>
    </form>
  );
}
