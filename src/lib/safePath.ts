/**
 * An in-app path to go to after a form or sign-in, or the fallback.
 *
 * Addresses like `?next=https://evil.example` (or `//evil.example`,
 * `/\evil.example`, `@evil.example`) would otherwise send someone to an
 * outside site straight after they log in: a classic phishing trick.
 * Only plain same-site paths starting with a single "/" are allowed.
 */
export function safePath(value: unknown, fallback: string): string {
  const v = typeof value === "string" ? value.trim() : "";
  if (!v.startsWith("/") || v.startsWith("//") || v.startsWith("/\\")) return fallback;
  // No control characters or backslashes anywhere (browsers treat "\" as "/").
  if (/[\u0000-\u001f\u007f\\]/.test(v)) return fallback;
  return v;
}
