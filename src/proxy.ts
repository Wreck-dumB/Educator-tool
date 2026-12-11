import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { KIOSK_COOKIE, kioskAllows } from "@/lib/kiosk";

const PUBLIC_PATHS = ["/", "/login", "/signup", "/auth", "/tour", "/faq", "/about", "/privacy", "/terms", "/demo", "/api/demo", "/parent/signup", "/parent/accept-invite", "/forgot-password", "/onboarding/accept-invite", "/accept-media-consent",
  // Fetched by browsers without a session (PWA install, offline fallback,
  // crawlers). Redirecting these to /login broke "Add to Home Screen".
  "/offline", "/manifest.webmanifest", "/sw.js", "/robots.txt", "/sitemap.xml",
  // Vercel Cron jobs: no session cookie, they check Bearer CRON_SECRET
  // themselves. Without this the proxy sent them to /login and they never ran.
  "/api/material-alerts", "/api/compliance-cron",
  // Called by the database when a notification is saved (Bearer secret).
  "/api/push/dispatch"];

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some(
    (p) => path === p || path.startsWith(`${p}/`),
  );

  // ── Locked kiosk ────────────────────────────────────────────────────────
  // A device locked to the sign-in board opens nothing else, whoever is
  // logged in on it (see lib/kiosk.ts). Checked before anything else so a
  // parent at the door can't type /children into the address bar.
  if (request.cookies.get(KIOSK_COOKIE)?.value === "1" && !kioskAllows(path)) {
    if (path.startsWith("/api/")) {
      return NextResponse.json({ error: "This screen is locked to the sign-in board" }, { status: 403 });
    }
    const url = request.nextUrl.clone();
    url.pathname = user ? "/signin" : "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (user) {
    // ── Two-step login ────────────────────────────────────────────────────
    // Someone who has an authenticator set up but hasn't typed a code this
    // session ("aal1") goes to /mfa. The database refuses them data anyway
    // (restrictive "Two-step login completed" policy on every table); this
    // just sends them somewhere useful. Read from the session, no network.
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    const needsCode = aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2";
    const isMfaPage = path === "/mfa";
    const isSecurityPage = path === "/security";
    if (needsCode) {
      if (isMfaPage) return response;
      if (path.startsWith("/api/")) {
        return NextResponse.json({ error: "Enter your two-step login code first" }, { status: 401 });
      }
      const isLoginPage = path === "/login" || path === "/signup";
      if (!isPublic || isLoginPage) {
        const url = request.nextUrl.clone();
        url.pathname = "/mfa";
        url.search = isLoginPage || path === "/mfa" ? "" : `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
        return NextResponse.redirect(url);
      }
      return response;
    }
    // Both pages work for staff and families alike.
    // Setting a new password after a reset link: same for staff and families.
    if (isMfaPage || isSecurityPage || path === "/reset-password") return response;
    // The picture library's line drawings are the same for everyone; family
    // printables use them too.
    if (path.startsWith("/api/clipart/")) return response;

    // Role-based routing is UX only -- the real security boundary is the
    // RLS policies and security-definer functions, not this redirect.
    //
    // One login can be staff, a parent, or both (staff whose own children
    // attend the centre). profiles.role is just the view they start in.
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    const startsAsParent = profile?.role === "parent";

    let staffCache: boolean | undefined;
    const isStaff = async () => {
      if (staffCache === undefined) {
        const { data } = await supabase.rpc("my_service_owner_id");
        staffCache = !!data;
      }
      return staffCache;
    };
    let familyCache: boolean | undefined;
    const isFamily = async () => {
      if (familyCache === undefined) {
        if (startsAsParent) familyCache = true;
        else {
          const { data } = await supabase.rpc("i_have_linked_children");
          familyCache = !!data;
        }
      }
      return familyCache;
    };
    const redirectTo = (pathname: string) => {
      const url = request.nextUrl.clone();
      url.pathname = pathname;
      url.search = "";
      return NextResponse.redirect(url);
    };

    const isAuthPage = path === "/login" || path === "/signup" || path.startsWith("/parent/signup");
    const isParentInvitePage = path.startsWith("/parent/accept-invite");
    const isParentRoute = path.startsWith("/parent") && !isParentInvitePage;

    if (isAuthPage) {
      if (request.cookies.get(KIOSK_COOKIE)?.value === "1") return redirectTo("/signin");
      if (startsAsParent && !(await isStaff())) return redirectTo("/parent");
      return redirectTo("/dashboard");
    }

    if (isParentRoute) {
      if (!(await isFamily())) return redirectTo("/dashboard");
    } else if (!isPublic && !isParentInvitePage) {
      // Staff side.
      // Directors of centres that require it must set up two-step login
      // before using the app (only checked for people with no second step).
      if (aal?.nextLevel === "aal1" && !path.startsWith("/api/") && !path.startsWith("/onboarding") && !path.startsWith("/accept-") && (await isStaff())) {
        const { data: mustSetUp } = await supabase.rpc("mfa_setup_required");
        if (mustSetUp) {
          const url = request.nextUrl.clone();
          url.pathname = "/security";
          url.search = "?required=1";
          return NextResponse.redirect(url);
        }
      }
      if (!(await isStaff())) {
        if (await isFamily()) return redirectTo("/parent");
        // Educator-side users with no active service membership at all (a
        // brand-new signup, before "start a new service" or redeeming a
        // staff invite) get routed to onboarding instead of the app -- UX
        // only, RLS is what actually blocks them from doing anything useful
        // in the meantime either way.
        if (!path.startsWith("/onboarding")) return redirectTo("/onboarding");
      }
    }
  }

  return response;
}

export const config = {
  matcher: [
    // /monitoring is Sentry's tunnel route (withSentryConfig's tunnelRoute in
    // next.config.ts) - pure pass-through proxying error reports to Sentry's
    // ingest API, not a real app page. It must skip auth/redirect logic
    // entirely, or error reports sent before a user is authenticated (e.g.
    // a crash on the login page itself) would get redirected to /login
    // instead of actually reaching Sentry.
    //
    // /api/billing/webhook is Stripe's server-to-server callback -- it has
    // no Supabase session cookie by definition and authenticates purely via
    // its own signature check (lib/stripe.ts webhooks.constructEvent). Found
    // 2026-08-19 during first real end-to-end checkout test: every webhook
    // POST was silently 307-redirected to /login before reaching the route
    // handler at all, so no subscription ever actually granted credits.
    "/((?!_next/static|_next/image|favicon.ico|monitoring|api/billing/webhook|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
