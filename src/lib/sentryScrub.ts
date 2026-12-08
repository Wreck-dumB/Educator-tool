import type { ErrorEvent, EventHint } from "@sentry/nextjs";

// Sentry is US-hosted. Strip anything that could identify a child, family or
// staff member before an error report leaves Australia (APP 8/11).
const scrub = (t?: string) =>
  t
    ?.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
    .replace(/\b\d(?:[\s-]?\d){7,}\b/g, "[number]");

export function scrubSentryEvent(event: ErrorEvent, _hint?: EventHint): ErrorEvent {
  if (event.request) {
    delete event.request.cookies;
    delete event.request.data;
    delete event.request.headers;
    if (event.request.query_string) event.request.query_string = "[filtered]";
    if (event.request.url) event.request.url = event.request.url.split("?")[0];
  }
  if (event.user) event.user = event.user.id ? { id: String(event.user.id) } : {};
  event.message = scrub(event.message);
  for (const ex of event.exception?.values ?? []) ex.value = scrub(ex.value);
  delete event.extra;
  if (event.breadcrumbs) {
    event.breadcrumbs = event.breadcrumbs.map((b) => ({ ...b, message: scrub(b.message), data: undefined }));
  }
  return event;
}
