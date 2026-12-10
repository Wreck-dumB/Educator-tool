import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getServiceAccess, isPlatformOwner } from "@/lib/supabase/serviceAccess";
import NavBar, { type NavRole } from "@/components/layout/NavBar";
import WorkingCentreSwitcher from "@/components/layout/WorkingCentreSwitcher";
import PageTrail from "@/components/layout/PageTrail";
import ActionFailedBanner from "@/components/layout/ActionFailedBanner";
import { Suspense } from "react";
import { WhiteNoiseProvider } from "@/components/providers/WhiteNoiseProvider";
import Link from "next/link";
import { getShiftAccess } from "@/lib/supabase/shiftAccess";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Gate on terms acceptance and photo/media consent. /accept-terms and
  // /accept-media-consent live outside this route group so these checks
  // never run on those pages themselves.
  const { data: profile } = await supabase
    .from("profiles")
    .select("terms_accepted_at, media_consent_at")
    .eq("id", user.id)
    .maybeSingle();

  if (profile && !profile.terms_accepted_at) {
    redirect("/accept-terms");
  }

  if (profile && !profile.media_consent_at) {
    redirect("/accept-media-consent");
  }

  // Platform access gate: a centre whose access has been suspended/expired (or
  // whose trial has lapsed) is sent to /access-paused. Platform owners (Dan) are
  // never gated. Fails open — see getServiceAccess.
  // The menu shows regular staff a shorter list (manager-only tools hidden).
  // UX only: every manager-only page still checks the role itself.
  const [{ data: allMemberships }, { data: currentOwner }] = await Promise.all([
    supabase
      .from("staff_memberships")
      .select("role, is_responsible_person, service_id")
      .eq("user_id", user.id)
      .eq("status", "active"),
    supabase.rpc("my_service_owner_id"),
  ]);
  // Someone at more than one centre: menus follow the centre they're working in.
  const { data: myServices } = (allMemberships ?? []).length > 1
    ? await supabase.from("services").select("id, name, display_name, director_user_id").in("id", (allMemberships ?? []).map((m) => m.service_id))
    : { data: null };
  const serviceById = new Map((myServices ?? []).map((sv) => [sv.id, sv]));
  const currentMembership = myServices
    ? (allMemberships ?? []).find((m) => serviceById.get(m.service_id)?.director_user_id === currentOwner)
    : undefined;
  const memberships = currentMembership ? [currentMembership] : (allMemberships ?? []);
  const centres = (allMemberships ?? []).map((m) => ({
    id: m.service_id,
    name: serviceById.get(m.service_id)?.display_name || serviceById.get(m.service_id)?.name || "Centre",
  }));
  const memberRoles = memberships.map((m) => m.role as string);
  const navRole: NavRole = memberRoles.includes("director")
    ? "director"
    : memberRoles.includes("2ic")
      ? "2ic"
      : memberRoles.includes("staff")
        ? "staff"
        : null;

  const [shift, { data: hasFamilyView }] = await Promise.all([
    getShiftAccess(),
    supabase.rpc("i_have_linked_children"),
  ]);
  const offShift = shift.restricted && !shift.allowed;

  if (!isPlatformOwner(user.email)) {
    const access = await getServiceAccess();
    if (!access.allowed) {
      redirect("/access-paused");
    }
  }

  return (
    <WhiteNoiseProvider>
      <div className="flex min-h-screen bg-cream print:block print:bg-white">
        <NavBar
          email={user.email ?? ""}
          role={navRole}
          hasFamilyView={!!hasFamilyView}
          isResponsiblePerson={(memberships ?? []).some((m) => m.is_responsible_person)}
        />
        <div className="flex flex-col flex-1 min-w-0 pb-16 md:pb-0 print:pb-0">
          <main className="flex-1 mx-auto w-full max-w-4xl px-6 py-6 pt-18 md:pt-6 print:max-w-none print:p-0">
            {offShift && (
              <div role="status" className="mb-5 rounded-2xl border border-amber bg-amber-light px-4 py-3 text-sm text-ink print:hidden">
                <strong>You&apos;re off shift.</strong> Children&apos;s and families&apos; information is hidden until you{" "}
                <Link href="/signin" className="font-semibold text-coral-dark underline">
                  sign in for your shift
                </Link>
                .{hasFamilyView ? " Your own family view is still available from the menu." : ""}
              </div>
            )}
            <WorkingCentreSwitcher centres={centres} currentServiceId={currentMembership?.service_id ?? null} />
            <PageTrail />
            <Suspense fallback={null}>
              <ActionFailedBanner />
            </Suspense>
            {children}
          </main>
          <footer className="border-t border-ink/10 px-6 py-3 print:hidden">
            <div className="mx-auto max-w-4xl flex flex-wrap items-center justify-between gap-2 text-xs text-ink/70">
              <span>DR. SparkPlay &copy; {new Date().getFullYear()}</span>
              <div className="flex gap-4">
                <a href="/privacy" className="inline-block py-2.5 hover:text-ink hover:underline">Privacy Policy</a>
                <a href="/terms" className="inline-block py-2.5 hover:text-ink hover:underline">Terms of Service</a>
                <a href="mailto:support@drsparkplay.com.au" className="inline-block py-2.5 hover:text-ink hover:underline">Contact</a>
              </div>
            </div>
          </footer>
        </div>
      </div>
    </WhiteNoiseProvider>
  );
}
