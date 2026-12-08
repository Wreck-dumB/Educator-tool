import { createHash, randomBytes } from "crypto";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { getMyServiceOwnerId } from "@/lib/supabase/services";

/**
 * Service-issued device register (National Law Part 6A, from 27 Feb 2026):
 * images of children may only be captured, stored or sent on devices the
 * service supplies. A device is "registered" when its browser carries the
 * long-lived, httpOnly sp_device cookie whose hash is in service_devices and
 * not revoked. Personal phones never get that cookie, so they cannot upload
 * or view observation photos.
 */
export const DEVICE_COOKIE = "sp_device";
const FIVE_YEARS = 60 * 60 * 24 * 365 * 5;

export function hashDeviceToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function newDeviceToken(): string {
  return randomBytes(32).toString("base64url");
}

export async function setDeviceCookie(token: string) {
  const jar = await cookies();
  jar.set(DEVICE_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: FIVE_YEARS,
  });
}

export async function clearDeviceCookie() {
  const jar = await cookies();
  jar.delete(DEVICE_COOKIE);
}

/** The id of this browser's active service device, or null. */
export async function getCurrentServiceDeviceId(ownerUserId?: string | null): Promise<string | null> {
  const jar = await cookies();
  const token = jar.get(DEVICE_COOKIE)?.value;
  if (!token) return null;
  const owner = ownerUserId ?? (await getMyServiceOwnerId());
  if (!owner) return null;
  const supabase = await createClient();
  const { data } = await supabase.rpc("registered_device_id", {
    _owner_user_id: owner,
    _token_hash: hashDeviceToken(token),
  });
  return (data as string | null) ?? null;
}

export async function isRegisteredServiceDevice(): Promise<boolean> {
  return !!(await getCurrentServiceDeviceId());
}
