/**
 * Did this fail because the connection dropped (not a bug in the app)?
 * Browsers word it differently: Chrome "Failed to fetch", Safari "Load
 * failed", Firefox "NetworkError when attempting to fetch resource".
 */
export function isConnectionError(error: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  const msg = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? "");
  return /failed to fetch|load failed|networkerror|network request failed|fetch failed|ERR_INTERNET_DISCONNECTED|connection (was )?(lost|closed|reset)/i.test(msg);
}
