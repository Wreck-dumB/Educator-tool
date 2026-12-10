/**
 * Kiosk lock. A staff member locks a shared device (the front-door tablet) to
 * the Sign In / Out board. While the cookie is on that device the proxy sends
 * every other page back to /signin, so parents and visitors at the door can't
 * reach children's files, incidents or staff records through the logged-in
 * account. Unlocking needs that account's password.
 *
 * The cookie is per device, not per account: the same person stays unlocked
 * on their own phone.
 */
export const KIOSK_COOKIE = "sp_kiosk";

/** Pages a locked kiosk may still open. */
export function kioskAllows(path: string): boolean {
  return (
    path === "/signin" ||
    path.startsWith("/signin/") ||
    // Logging back in when the session runs out, and the second step.
    path === "/login" ||
    path === "/mfa" ||
    path === "/offline" ||
    path === "/manifest.webmanifest" ||
    path === "/sw.js" ||
    path === "/robots.txt"
  );
}
