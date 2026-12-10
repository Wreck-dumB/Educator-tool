import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getMyService, getStaffMembers, getStaffInvites } from "@/lib/supabase/staff";
import { inputClass, cardClass, primaryButtonClass, errorBannerClass, successBannerClass } from "@/lib/ui";
import { createStaffInvite, resetStaffTwoStep, revokeStaffInvite, setStaffMemberStatus } from "./actions";
import ConfirmDeleteButton from "@/components/ConfirmDeleteButton";
import RoleSelect from "./RoleSelect";
import ResponsiblePersonToggle from "./ResponsiblePersonToggle";
import FlagToggle from "./FlagToggle";
import StaffRegulatoryPanels from "./StaffRegulatoryPanels";
import { setEducationalLeader, updateStaffEmployment } from "./regulatory-actions";
import AttendanceExport from "./AttendanceExport";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Staff · DR. SparkPlay" };

const ROLE_LABELS: Record<string, string> = {
  director: "Director",
  "2ic": "2IC",
  staff: "Staff",
};

export default async function StaffPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; invited?: string; emailFailed?: string; token?: string; reset?: string }>;
}) {
  const { error, invited, emailFailed, token, reset } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const service = await getMyService();
  if (!service || !user) {
    return (
      <div className="mx-auto max-w-2xl">
        <p className="text-sm text-ink/70">No active service membership.</p>
      </div>
    );
  }

  const members = await getStaffMembers(service.id);
  const myMembership = members.find((m) => m.user_id === user.id);
  const canManage = myMembership?.role === "director" || myMembership?.role === "2ic";
  const isDirector = myMembership?.role === "director";
  const invites = canManage ? await getStaffInvites(service.id) : [];
  const { data: mfaRows } = canManage ? await supabase.rpc("staff_mfa_status", { _service_id: service.id }) : { data: null };
  const twoStepOn = new Set((mfaRows ?? []).filter((r) => r.enabled).map((r) => r.user_id));
  const canResetTwoStep = (role: string) => (isDirector ? role !== "director" : myMembership?.role === "2ic" && role === "staff");

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-display text-3xl font-semibold text-coral-dark">{service.name} — Staff</h1>
      <p className="mt-1 text-sm text-ink/70">
        {canManage
          ? "Invite staff, change roles, or remove access. Removing someone keeps their historical records exactly as attributed — it only revokes future access."
          : "Your role at this service."}
      </p>

      {error && <p className={errorBannerClass}>{error}</p>}
      <p className="mt-3 text-sm">
        <Link href="/staff/screening" className="font-semibold text-coral-dark underline">
          {canManage ? "Recruitment and induction checks →" : "My induction →"}
        </Link>
      </p>
      {reset && <p className={successBannerClass}>Two-step login was reset. They can log in with their password and set it up again.</p>}

      {invited && emailFailed && token && (
        <div className={errorBannerClass}>
          <p>
            Invite for <strong>{invited}</strong> was created, but the invite email couldn&apos;t be delivered.
            Share this link with them directly instead:
          </p>
          <p className="mt-2 break-all rounded bg-white/60 px-2 py-1 font-mono text-xs">
            {`${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/onboarding/accept-invite/${token}`}
          </p>
        </div>
      )}

      {invited && !emailFailed && (
        <p className={successBannerClass}>
          Invite sent to <strong>{invited}</strong>.
        </p>
      )}

      <div className={`mt-6 ${cardClass}`}>
        <div className="border-b border-coral-light px-4 py-3">
          <h2 className="font-display text-sm font-semibold text-ink">Team</h2>
          {canManage && (
        <StaffRegulatoryPanels
          ownerUserId={service.director_user_id}
          members={members}
          registerUpdatedAt={service.worker_register_updated_at ?? null}
          isDirector={isDirector}
        />
      )}

      {canManage && (
            <p className="mt-1 text-xs text-ink/70">
              Staff and 2ICs can only see children&apos;s and families&apos; information while signed in for a shift.
              The Director and anyone ticked as a Responsible Person can see it at any time.
            </p>
          )}
        </div>
        <ul className="divide-y divide-coral-light">
          {members.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="text-sm font-medium text-ink">{m.displayName}</p>
                <p className="text-xs text-ink/70">
                  {ROLE_LABELS[m.role]} · {m.status === "active" ? "Active" : "Removed"}
                  {m.role !== "director" && m.is_responsible_person && " · Responsible Person"}
                  {m.is_educational_leader && " · Educational Leader"}
                  {m.engagement_type !== "direct" && ` · ${m.engagement_type}`}
                  {m.started_on && ` · started ${new Date(m.started_on + "T00:00:00").toLocaleDateString("en-AU")}`}
                  {canManage && (twoStepOn.has(m.user_id) ? " · Two-step login on" : " · Two-step login off")}
                </p>
                {canManage && twoStepOn.has(m.user_id) && m.status === "active" && canResetTwoStep(m.role) && (
                  <form action={resetStaffTwoStep} className="mt-1">
                    <input type="hidden" name="id" value={m.id} />
                    <ConfirmDeleteButton
                      message={`Reset two-step login for ${m.displayName}? Only do this if they've lost their phone and you're sure it's them asking.`}
                      className="text-[11px] text-coral-dark hover:underline"
                    >
                      Reset two-step login (lost phone)
                    </ConfirmDeleteButton>
                  </form>
                )}
                {isDirector && (
                  <details className="mt-1">
                    <summary className="cursor-pointer text-[11px] text-ink/70 hover:text-coral-dark">Employment details</summary>
                    <form action={updateStaffEmployment} className="mt-1 flex flex-wrap items-center gap-2">
                      <input type="hidden" name="id" value={m.id} />
                      <input aria-label="Started on" type="date" name="started_on" defaultValue={m.started_on ?? ""} className="rounded-lg border border-coral-light px-2 py-1 text-xs" />
                      <select aria-label="Engagement type" name="engagement_type" defaultValue={m.engagement_type} className="rounded-lg border border-coral-light px-2 py-1 text-xs">
                        <option value="direct">Employed directly</option>
                        <option value="agency">Agency</option>
                        <option value="volunteer">Volunteer</option>
                        <option value="student">Student</option>
                      </select>
                      <button className="text-xs font-semibold text-coral-dark hover:underline">Save</button>
                    </form>
                  </details>
                )}
              </div>
              {isDirector && m.role === "director" && m.status === "active" && (
                <FlagToggle id={m.id} value={m.is_educational_leader} label="Educational Leader" action={setEducationalLeader} />
              )}
              {isDirector && m.role !== "director" && (
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {m.status === "active" && (
                    <FlagToggle id={m.id} value={m.is_educational_leader} label="Educational Leader" action={setEducationalLeader} />
                  )}
                  <ResponsiblePersonToggle membershipId={m.id} value={m.is_responsible_person} />
                  <RoleSelect membershipId={m.id} role={m.role} />
                  <form action={setStaffMemberStatus}>
                    <input type="hidden" name="id" value={m.id} />
                    <input type="hidden" name="status" value={m.status === "active" ? "removed" : "active"} />
                    <button type="submit" className="text-xs font-medium text-coral-dark hover:underline">
                      {m.status === "active" ? "Remove" : "Reinstate"}
                    </button>
                  </form>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>

      {canManage && (
        <div className={`mt-6 p-4 ${cardClass}`}>
          <h2 className="font-display text-sm font-semibold text-ink">Attendance export</h2>
          <p className="mt-1 text-xs text-ink/70">
            Download staff sign-in/out records as a CSV for payroll or compliance. Times are AEST.
          </p>
          <AttendanceExport />
        </div>
      )}

      {canManage && (
        <div className={`mt-6 p-4 ${cardClass}`}>
          <h2 className="font-display text-sm font-semibold text-ink">Invite staff</h2>
          <form action={createStaffInvite} className="mt-3 flex flex-wrap gap-2">
            <input type="hidden" name="service_id" value={service.id} />
            <input
              name="invited_email"
              type="email"
              required
              placeholder="staff@example.com"
              className={`${inputClass} mt-0 min-w-[12rem] flex-1`}
            />
            <select aria-label="Invited role" name="invited_role" defaultValue="staff" className={`${inputClass} mt-0 w-32 shrink-0`}>
              <option value="staff">Staff</option>
              {isDirector && <option value="2ic">2IC</option>}
            </select>
            <button type="submit" className={`shrink-0 ${primaryButtonClass}`}>
              Invite
            </button>
          </form>

          {invites.length > 0 && (
            <ul className="mt-4 divide-y divide-coral-light">
              {invites.map((invite) => (
                <li key={invite.id} className="flex items-center justify-between gap-3 py-2">
                  <div>
                    <p className="text-sm text-ink/80">{invite.invited_email}</p>
                    <p className="text-xs text-ink/70">{ROLE_LABELS[invite.invited_role]} · {invite.status}</p>
                  </div>
                  {invite.status === "pending" && (
                    <form action={revokeStaffInvite}>
                      <input type="hidden" name="id" value={invite.id} />
                      <button type="submit" className="text-xs font-medium text-coral-dark hover:underline">
                        Revoke
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
