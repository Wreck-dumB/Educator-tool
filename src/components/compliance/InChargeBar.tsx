import { createClient } from "@/lib/supabase/server";
import { takeCharge, endCharge } from "@/app/(app)/noticeboard/actions";

/**
 * Regs 150 and 173: a Responsible Person must be in day-to-day charge
 * whenever children are being educated and cared for, their name displayed,
 * and a record kept of who was in charge when.
 */
export default async function InChargeBar({ ownerUserId, back = "/dashboard" }: { ownerUserId: string; back?: string }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const [{ data: current }, { data: eligible }] = await Promise.all([
    supabase.from("responsible_person_log").select("*").eq("owner_user_id", ownerUserId).is("ended_at", null).maybeSingle(),
    supabase.rpc("rp_eligible", { _owner_user_id: ownerUserId, _user: user?.id ?? "" }),
  ]);
  const mine = current?.staff_user_id === user?.id;
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${
        current ? "border-sage bg-sage-light/50" : "border-amber-300 bg-amber-50"
      }`}
    >
      <p className={current ? "text-sage-dark" : "font-semibold text-amber-800"}>
        {current ? (
          <>
            Responsible Person in charge: <strong>{current.staff_name}</strong> since{" "}
            {new Date(current.started_at).toLocaleTimeString("en-AU", { timeZone: "Australia/Sydney", hour: "numeric", minute: "2-digit" })}
          </>
        ) : (
          "No Responsible Person is recorded as in charge right now."
        )}
      </p>
      <div className="flex gap-2">
        {eligible && !mine && (
          <form action={takeCharge}>
            <input type="hidden" name="back" value={back} />
            <button className="rounded-full bg-sage-dark px-3 py-1 text-xs font-semibold text-white hover:bg-sage-deep">
              {current ? "I'm taking over" : "I'm in charge"}
            </button>
          </form>
        )}
        {current && (mine || eligible) && (
          <form action={endCharge}>
            <input type="hidden" name="back" value={back} />
            <button className="rounded-full border border-ink/20 px-3 py-1 text-xs font-semibold text-ink/70 hover:bg-white">
              {mine ? "Hand back" : "End"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
