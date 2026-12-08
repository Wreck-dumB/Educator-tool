import * as Sentry from "@sentry/nextjs";
import { scrubSentryEvent } from "@/lib/sentryScrub";

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  sendDefaultPii: false,
  beforeSend: scrubSentryEvent,
  tracesSampleRate: process.env.NODE_ENV === "development" ? 1.0 : 0.1,
});
