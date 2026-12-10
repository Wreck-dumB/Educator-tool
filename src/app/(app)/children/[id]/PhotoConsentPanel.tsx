import { getChildPhotoConsentDetail, PHOTO_CONSENT_LABEL } from "@/lib/supabase/photoConsent";
import { cardClass, inputClass } from "@/lib/ui";
import { todayInCentre } from "@/lib/dates";
import { saveChildPhotoConsent } from "./photoConsentActions";

/** Effective photo consent for one child, and (Director/2IC) the paper record. */
export default async function PhotoConsentPanel({
  child,
  canEdit,
}: {
  child: { id: string; first_name: string; media_consent_on: string | null; media_consent_refused: boolean; media_consent_note: string | null; media_consent_group: boolean; media_consent_display: boolean; media_consent_public: boolean };
  canEdit: boolean;
}) {
  const detail = (await getChildPhotoConsentDetail([child.id])).get(child.id);
  const status = detail?.status ?? "unknown";
  const ok = status === "given";
  const today = todayInCentre();
  return (
    <div className={`mt-6 print:hidden ${cardClass}`} id="photo-consent">
      <div className="border-b border-coral-light px-4 py-3">
        <h2 className="font-display text-sm font-semibold text-ink">Photo consent</h2>
      </div>
      <div className="space-y-3 px-4 py-4 text-sm">
        <p className={`rounded-xl px-3 py-2 font-semibold ${ok ? "bg-sage-light text-sage-dark" : "bg-amber-50 text-amber-900"}`}>
          {PHOTO_CONSENT_LABEL[status]}
          {!ok && <span className="block text-xs font-normal">Observation photos of {child.first_name} won&apos;t be kept until this is sorted.</span>}
        </p>
        {ok && (
          <ul className="flex flex-wrap gap-2 text-xs">
            {([["group", "Group photos other families see"], ["display", "Displays in the centre"], ["public", "Website / social media"]] as const).map(([k, label]) => (
              <li key={k} className={`rounded-full px-2.5 py-1 font-semibold ${detail?.[k] ? "bg-sage-light text-sage-dark" : "bg-ink/5 text-ink/70"}`}>
                {detail?.[k] ? "✓" : "✗"} {label}
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-ink/70">
          Consent comes from a parent accepting it in the family app (renewed yearly), or a signed form recorded here. If any parent withdraws in the app,
          photos stop until they give it again.
        </p>
        {child.media_consent_note && <p className="text-xs text-ink/80">Note: {child.media_consent_note}</p>}
        {canEdit && (
          <form action={saveChildPhotoConsent} className="grid gap-2 sm:grid-cols-2">
            <input type="hidden" name="child_id" value={child.id} />
            <label className="text-xs text-ink/70">
              Signed paper consent on
              <input type="date" name="media_consent_on" max={today} defaultValue={child.media_consent_on ?? ""} className={`${inputClass} py-1`} />
            </label>
            <label className="flex items-center gap-2 text-sm sm:mt-5">
              <input type="checkbox" name="media_consent_refused" defaultChecked={child.media_consent_refused} className="h-5 w-5" />
              Family said no to photos
            </label>
            <fieldset className="text-sm sm:col-span-2">
              <legend className="text-xs text-ink/70">The signed form also covers (used only when no parent has answered in the app):</legend>
              <label className="mr-4 inline-flex items-center gap-2"><input type="checkbox" name="media_consent_group" defaultChecked={child.media_consent_group} className="h-5 w-5" /> Group photos</label>
              <label className="mr-4 inline-flex items-center gap-2"><input type="checkbox" name="media_consent_display" defaultChecked={child.media_consent_display} className="h-5 w-5" /> Centre displays</label>
              <label className="inline-flex items-center gap-2"><input type="checkbox" name="media_consent_public" defaultChecked={child.media_consent_public} className="h-5 w-5" /> Website / social media</label>
            </fieldset>
            <label className="text-xs text-ink/70 sm:col-span-2">
              Note (e.g. &quot;OK in the app, not on the centre wall&quot;)
              <input name="media_consent_note" maxLength={500} defaultValue={child.media_consent_note ?? ""} className={`${inputClass} py-1`} />
            </label>
            <button className="justify-self-start rounded-full bg-coral-light px-4 py-1.5 text-xs font-semibold text-coral-dark hover:bg-coral/20">Save photo consent</button>
          </form>
        )}
      </div>
    </div>
  );
}
