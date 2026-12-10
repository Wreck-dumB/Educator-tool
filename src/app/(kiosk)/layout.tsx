import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import Image from "next/image";
import { cookies } from "next/headers";
import { KIOSK_COOKIE } from "@/lib/kiosk";
import { lockKiosk } from "./signin/kioskLock";

export default async function KioskLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: service } = await supabase
    .from("services")
    .select("name, display_name, logo_path")
    .eq("director_user_id", (await supabase.rpc("my_service_owner_id")).data ?? "")
    .maybeSingle();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const logoUrl = service?.logo_path
    ? `${supabaseUrl}/storage/v1/object/public/service-logos/${service.logo_path}`
    : null;
  const centreName = service?.display_name ?? service?.name ?? null;
  const locked = (await cookies()).get(KIOSK_COOKIE)?.value === "1";

  return (
    <div className="flex min-h-screen flex-col bg-cream">
      {/* Kiosk header — no nav links, no access to the rest of the app */}
      <div className="flex items-center justify-between border-b border-coral-light bg-white px-5 py-3 print:hidden">
        <div className="flex items-center gap-3">
          {logoUrl ? (
            <div className="relative h-12 max-w-[180px] min-w-[60px]">
              <Image
                src={logoUrl}
                alt={centreName ?? "Centre logo"}
                fill
                className="object-contain object-left"
                unoptimized
              />
            </div>
          ) : null}

          {centreName && centreName !== "My Service" ? (
            <div className="flex items-center gap-2">
              <span className="font-display text-lg font-semibold text-ink leading-tight">
                {centreName}
              </span>
              <span className="rounded-full bg-coral-light px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-widest text-coral-dark">
                Kiosk
              </span>
            </div>
          ) : !logoUrl ? (
            <div className="flex items-center gap-2">
              <span className="font-display text-lg font-semibold text-coral-dark">
                ✨ DR. SparkPlay
              </span>
              <span className="rounded-full bg-coral-light px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-widest text-coral-dark">
                Kiosk
              </span>
            </div>
          ) : (
            <span className="rounded-full bg-coral-light px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-widest text-coral-dark">
              Kiosk
            </span>
          )}
        </div>

        {locked ? (
          /* Discreet: visitors don't need it, staff know where it is. */
          <Link href="/signin/unlock" className="min-h-7 px-2 py-1 text-xs text-ink/70 hover:text-ink">
            🔒 Staff unlock
          </Link>
        ) : (
          <div className="flex items-center gap-2">
            <form action={lockKiosk}>
              <button
                type="submit"
                className="rounded-full bg-coral-dark px-4 py-2 text-sm font-semibold text-white"
                title="Families and visitors at this screen won't be able to open anything else. Unlocking needs your password."
              >
                🔒 Lock as kiosk
              </button>
            </form>
            <Link href="/dashboard" className="min-h-7 px-2 py-1 text-sm text-ink/70 hover:text-ink">
              Back to app
            </Link>
          </div>
        )}
      </div>

      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
