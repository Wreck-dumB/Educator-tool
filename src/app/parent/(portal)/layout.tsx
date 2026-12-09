import Link from "next/link";
import { Suspense } from "react";
import ActionFailedBanner from "@/components/layout/ActionFailedBanner";
import { mediaConsentExpired } from "@/lib/dates";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { logout } from "@/app/auth/actions";
import { ParentBottomNav, ParentTopNav } from "@/components/layout/ParentNav";

export default async function ParentPortalLayout({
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

  // Defense-in-depth alongside proxy.ts's UX-only redirect. A staff
  // member whose own child attends the centre also gets this family view.
  const [{ data: profile }, { data: hasChildren }, { data: staffOwner }] = await Promise.all([
    supabase.from("profiles").select("role, media_consent_at").eq("id", user.id).single(),
    supabase.rpc("i_have_linked_children"),
    supabase.rpc("my_service_owner_id"),
  ]);
  if (!profile || (profile.role !== "parent" && !hasChildren)) {
    redirect("/dashboard");
  }
  const alsoStaff = !!staffOwner;

  // Gate on photo/media consent. /accept-media-consent lives outside the
  // portal so this never runs on that page itself (and is proxy-public so a
  // parent isn't bounced back here before accepting).
  if (!profile.media_consent_at) {
    redirect("/accept-media-consent?next=/parent");
  }
  // Consent is re-confirmed every 12 months (draft Children's Online Privacy
  // Code; Reg 168 digital technology policy).
  if (mediaConsentExpired(profile.media_consent_at)) {
    redirect("/accept-media-consent?next=/parent&renew=1");
  }

  const { count: unreadCount } = await supabase
    .from("parent_notifications")
    .select("id", { count: "exact", head: true })
    .eq("recipient_user_id", user.id)
    .is("read_at", null);

  const unread = unreadCount ?? 0;

  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b border-coral-light bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-1">
            <Link href="/parent" className="font-display text-base font-semibold text-coral-dark mr-3">
              DR. SparkPlay
            </Link>
            <ParentTopNav />
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {unread > 0 && (
              <span className="rounded-full bg-coral-dark px-2.5 py-0.5 text-xs font-bold text-white">
                {unread} new
              </span>
            )}
            {alsoStaff && (
              <Link
                href="/dashboard"
                className="rounded-full border border-coral-light px-3 py-1 text-xs font-semibold text-coral-dark hover:bg-coral-light/40"
              >
                Staff view
              </Link>
            )}
            <Link href="/security" className="inline-flex min-h-10 min-w-10 items-center justify-center text-sm font-medium text-ink/70 hover:text-coral-dark" aria-label="Two-step login settings">
              🔐<span className="hidden sm:inline"> Security</span>
            </Link>
            <form action={logout}>
              <button type="submit" className="inline-flex min-h-10 items-center px-2 text-sm font-medium text-ink/70 hover:text-coral-dark">
                Log out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6 pb-24 md:pb-6">
        <Suspense fallback={null}>
          <ActionFailedBanner />
        </Suspense>
        {children}
      </main>
      <ParentBottomNav />
    </div>
  );
}
