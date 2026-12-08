import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Vercel servers run on UTC, so any date or time formatted on the server
    // without an explicit timeZone came out 10-11 hours off for Australian
    // centres (parents saw "10:21 pm" for a 9:21 am update). Run the server
    // on the centre's zone instead: the same zone development and testing use.
    // Node re-reads TZ when it changes. Keep in step with CENTRE_TIME_ZONE.
    process.env.TZ = "Australia/Sydney";
    await import("./sentry.server.config");
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("./sentry.edge.config");
  }
}

// Automatically captures all unhandled server-side request errors —
// route handlers, server actions, RSC render errors.
export const onRequestError = Sentry.captureRequestError;
