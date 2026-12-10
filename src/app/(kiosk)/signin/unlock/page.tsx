import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import UnlockForm from "./UnlockForm";

export default async function UnlockPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return (
    <div className="p-4">
      <UnlockForm />
    </div>
  );
}
