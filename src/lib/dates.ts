// The app's calendar day is the centre's day, not the server's. Vercel runs in
// UTC, so `new Date().toISOString().slice(0, 10)` gave *yesterday* until 10-11am
// Sydney time: morning roll call, charts and the dashboard read and wrote the
// wrong day while the kiosk (already on Sydney time) used the right one.
// Same zone the kiosk, shift access and SparkPlay Learning already use.
export const CENTRE_TIME_ZONE = "Australia/Sydney";

/** Today's date (YYYY-MM-DD) in the centre's time zone. Safe on server and client. */
export function todayInCentre(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: CENTRE_TIME_ZONE });
}

/** Media/photo consent is re-confirmed every 12 months. */
export function mediaConsentExpired(consentAt: string | null | undefined): boolean {
  if (!consentAt) return false;
  return Date.now() - new Date(consentAt).getTime() > 365 * 86400000;
}

/** "2026-12-10" + "13:05:00" in Sydney time -> ISO instant (works whatever the server's time zone). */
export function sydneyToIso(date: string, time: string): string {
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Sydney", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(new Date(guess))
      .map((p) => [p.type, p.value]),
  );
  const asSydney = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute));
  return new Date(guess - (asSydney - guess)).toISOString();
}

