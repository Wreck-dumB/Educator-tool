import { redirect } from "next/navigation";
import { updateMediaConsentScopes } from "@/app/accept-media-consent/actions";
import { createClient } from "@/lib/supabase/server";
import { getMyLinkedChildren } from "@/lib/supabase/children";
import { cardClass } from "@/lib/ui";
import PrintButton from "./PrintButton";
import WithdrawConsentButton from "@/components/WithdrawConsentButton";
import { cancelCarerAccessRequest, requestCarerAccess } from "../actions";

const IMMUNISATION_LABELS: Record<string, string> = {
  up_to_date: "Up to date",
  medical_exemption: "Medical exemption",
  approved_catch_up: "Approved catch-up",
  not_sighted: "Not sighted",
  overdue: "Overdue",
};

function ageFromDob(dob: string | null): string | null {
  if (!dob) return null;
  const b = new Date(dob);
  if (Number.isNaN(b.getTime())) return null;
  const now = new Date();
  let years = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) years--;
  return `${years} year${years === 1 ? "" : "s"} old`;
}

function Field({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="border-b border-coral-light/50 py-2">
      <dt className="text-xs font-medium uppercase tracking-wide text-ink/70">{label}</dt>
      <dd className={`mt-0.5 text-sm ${value ? "text-ink" : "text-ink/70"}`}>
        {value || "Not recorded"}
      </dd>
    </div>
  );
}

export default async function ParentFilePage({ searchParams }: { searchParams: Promise<{ carer?: string }> }) {
  const { carer } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const children = await getMyLinkedChildren();

  const { data: myProfile } = await supabase
    .from("profiles")
    .select("media_consent_at, media_consent_withdrawn_at, media_consent_group, media_consent_display, media_consent_public")
    .eq("id", user.id)
    .maybeSingle();

  const { data: carerRequests } = await supabase
    .from("carer_access_requests")
    .select("id, child_id, carer_name, carer_email, relationship, status, created_at")
    .eq("requested_by", user.id)
    .order("created_at", { ascending: false })
    .limit(20);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-coral-dark">Your child&apos;s file</h1>
          <p className="mt-1 text-sm text-ink/70">
            This is the personal information the service holds about your child. Under the Australian
            Privacy Act (Australian Privacy Principle 12) you have the right to access it. If anything
            here is inaccurate or out of date, contact the service to have it corrected.
          </p>
        </div>
        {children.length > 0 && (
          <div className="print:hidden">
            <PrintButton />
          </div>
        )}
      </div>

      {children.length === 0 ? (
        <p className={`p-5 text-sm text-ink/70 ${cardClass}`}>
          No children are linked to your account yet. Ask your child&apos;s educator for an invite link.
        </p>
      ) : (
        children.map((child) => {
          const age = ageFromDob(child.date_of_birth);
          const dob = child.date_of_birth
            ? new Date(child.date_of_birth).toLocaleDateString("en-AU")
            : null;
          return (
            <div key={child.id} className={`p-5 ${cardClass}`}>
              <h2 className="font-display text-xl font-semibold text-ink">🧒 {child.first_name}</h2>

              <h3 className="mt-4 text-sm font-semibold text-coral-dark">Profile</h3>
              <dl className="mt-1">
                <Field label="First name" value={child.first_name} />
                <Field
                  label="Date of birth"
                  value={dob ? `${dob}${age ? ` (${age})` : ""}` : null}
                />
                <Field label="Home address" value={child.address} />
                <Field label="Current interests" value={child.current_interests} />
                <Field label="Additional needs" value={child.additional_needs} />
              </dl>

              <h3 className="mt-4 text-sm font-semibold text-coral-dark">Health &amp; medical</h3>
              <dl className="mt-1">
                <Field label="Medical conditions" value={child.medical_conditions} />
                <Field
                  label="Anaphylaxis risk"
                  value={child.is_anaphylaxis_risk ? "Yes" : "No"}
                />
                <Field label="Medical management plan" value={child.medical_management_plan} />
                <Field label="Dietary restrictions" value={child.dietary_restrictions} />
                <Field label="Medicare number" value={child.medicare_number} />
                <Field
                  label="Medical practice"
                  value={
                    child.medical_practice_name
                      ? `${child.medical_practice_name}${child.medical_practice_phone ? ` — ${child.medical_practice_phone}` : ""}`
                      : null
                  }
                />
                <Field
                  label="Immunisation status"
                  value={
                    child.immunisation_status
                      ? IMMUNISATION_LABELS[child.immunisation_status] ?? child.immunisation_status
                      : null
                  }
                />
              </dl>

              <h3 className="mt-4 text-sm font-semibold text-coral-dark">Enrolment</h3>
              <dl className="mt-1">
                <Field
                  label="Enrolment status"
                  value={
                    child.enrolment_ended_at
                      ? `Ended ${new Date(child.enrolment_ended_at).toLocaleDateString("en-AU")}`
                      : "Currently enrolled"
                  }
                />
              </dl>
            </div>
          );
        })
      )}

      <p className="text-xs text-ink/70 print:hidden">
        Note: your child&apos;s day-to-day records — observations, daily diary, messages, and shared
        documents — are available on the other tabs. This page shows the enrolment and health
        information held on file.
      </p>

      {children.length > 0 && (
        <div id="carer-access" className={`p-5 print:hidden ${cardClass}`}>
          <h2 className="font-display text-sm font-semibold text-ink">Another parent or carer</h2>
          <p className="mt-1 text-sm text-ink/70">
            Ask the centre to give someone else their own login (another parent, a grandparent who does pick-ups).
            The Director or 2IC checks it against your enrolment details and any court orders before they get an invite.
          </p>
          {carer === "sent" ? (
            <p role="status" className="mt-2 rounded-xl bg-sage-light px-3 py-2 text-sm text-sage-dark">Sent. The centre will check it and send them an invite.</p>
          ) : carer ? (
            <p role="alert" className="mt-2 rounded-xl bg-coral-light px-3 py-2 text-sm text-coral-dark">{carer}</p>
          ) : null}
          <form action={requestCarerAccess} className="mt-3 grid gap-2 sm:grid-cols-2">
            {children.length > 1 ? (
              <label className="text-xs text-ink/70 sm:col-span-2">
                For
                <select name="child_id" className="mt-1 block w-full rounded-xl border border-coral-light px-3 py-2 text-sm">
                  {children.map((c) => <option key={c.id} value={c.id}>{c.first_name}</option>)}
                </select>
              </label>
            ) : (
              <input type="hidden" name="child_id" value={children[0].id} />
            )}
            <label className="text-xs text-ink/70">Their name<input name="carer_name" required maxLength={120} className="mt-1 block w-full rounded-xl border border-coral-light px-3 py-2 text-sm" /></label>
            <label className="text-xs text-ink/70">Relationship to your child<input name="relationship" required maxLength={60} placeholder="e.g. Dad, Grandma" className="mt-1 block w-full rounded-xl border border-coral-light px-3 py-2 text-sm" /></label>
            <label className="text-xs text-ink/70 sm:col-span-2">Their email<input type="email" name="carer_email" required maxLength={254} className="mt-1 block w-full rounded-xl border border-coral-light px-3 py-2 text-sm" /></label>
            <button className="rounded-full bg-coral-dark px-4 py-2 text-sm font-semibold text-white hover:bg-coral-deep sm:col-span-2 sm:justify-self-start">Ask the centre</button>
          </form>
          {(carerRequests ?? []).length > 0 && (
            <ul className="mt-3 divide-y divide-coral-light text-sm">
              {(carerRequests ?? []).map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2 py-2">
                  <span>{r.carer_name} ({r.relationship}) · {r.status === "pending" ? "waiting for the centre" : r.status === "approved" ? "approved: invite sent" : "not approved: talk to the centre"}</span>
                  {r.status === "pending" && (
                    <form action={cancelCarerAccessRequest}>
                      <input type="hidden" name="id" value={r.id} />
                      <button className="text-xs text-coral-dark underline">Cancel</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {myProfile?.media_consent_at && (
        <div id="photo-consent" className={`p-5 print:hidden ${cardClass}`}>
          <h2 className="font-display text-sm font-semibold text-ink">Photo &amp; media consent</h2>
          {myProfile.media_consent_withdrawn_at ? (
            <p className="mt-1 text-sm text-ink/70">
              You withdrew consent on {new Date(myProfile.media_consent_withdrawn_at).toLocaleDateString("en-AU")}.
              Educators can&apos;t attach photos of your child while consent is withdrawn.{" "}
              <a href="/accept-media-consent?next=/parent" className="font-semibold text-coral-dark underline">Give consent again</a>
            </p>
          ) : (
            <>
              <p className="mt-1 text-sm text-ink/70">
                You accepted photo/media consent on {new Date(myProfile.media_consent_at).toLocaleDateString("en-AU")}.
                If you withdraw it, educators can no longer attach photos of your child.
              </p>
              <form action={updateMediaConsentScopes} className="mt-3 space-y-2 text-sm">
                <p className="font-medium text-ink">Your consent also covers:</p>
                <label className="flex items-start gap-2"><input type="checkbox" name="scope_group" defaultChecked={myProfile.media_consent_group} className="mt-0.5 h-5 w-5" /> <span>Group photos that the other families in that group also see</span></label>
                <label className="flex items-start gap-2"><input type="checkbox" name="scope_display" defaultChecked={myProfile.media_consent_display} className="mt-0.5 h-5 w-5" /> <span>Photos displayed inside the centre</span></label>
                <label className="flex items-start gap-2"><input type="checkbox" name="scope_public" defaultChecked={myProfile.media_consent_public} className="mt-0.5 h-5 w-5" /> <span>The centre&apos;s website or social media</span></label>
                <button className="rounded-full bg-coral-light px-4 py-1.5 text-xs font-semibold text-coral-dark hover:bg-coral/20">Save choices</button>
              </form>
              <div className="mt-3">
                <WithdrawConsentButton />
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
