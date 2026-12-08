import { createClient } from "@/lib/supabase/server";

export interface ShiftAccessState {
  role: "director" | "2ic" | "staff" | null;
  /** Marked by the Director as a Responsible Person (access at any time). */
  isResponsiblePerson: boolean;
  /** Whether this user is subject to the on-shift rule. */
  restricted: boolean;
  /** Currently signed in for a shift today. */
  onShift: boolean;
  /** May view children's and families' information right now. */
  allowed: boolean;
}

/**
 * "Staff can only see children's and families' information while on shift."
 * The Director and anyone marked as a Responsible Person are exempt; 2ICs and
 * Staff must be signed in for a shift today. Enforced by the database since
 * migration 0076 (has_service_role checks service_shift_ok), so this is the
 * same rule, read for the UI: lock screens and the off-shift banner.
 */
export async function getShiftAccess(): Promise<ShiftAccessState> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_child_data_access");
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    return { role: null, isResponsiblePerson: false, restricted: false, onShift: false, allowed: false };
  }
  const role = row.role as ShiftAccessState["role"];
  const exempt = role === "director" || !!row.is_responsible_person;
  return {
    role,
    isResponsiblePerson: !!row.is_responsible_person,
    restricted: !exempt,
    onShift: !!row.on_shift,
    allowed: !!row.allowed,
  };
}
