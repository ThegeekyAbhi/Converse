"use client";

import * as Sentry from "@sentry/react";

const dsn = process.env.NEXT_PUBLIC_GLITCHTIP_DSN;

if (typeof window !== "undefined" && dsn && !Sentry.getClient()) {
  try {
    Sentry.init({
      dsn,
      tracesSampleRate: 0.01,
      environment: process.env.NEXT_PUBLIC_ENVIRONMENT ?? process.env.NODE_ENV,
      // GlitchTip does not support session tracking (Sentry v10 default integration).
      integrations: (integrations) =>
        integrations.filter((integration) => integration.name !== "BrowserSession"),
    });

    if (process.env.NODE_ENV === "development") {
      Sentry.captureMessage("GlitchTip connected");
    }
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("Sentry init failed:", err);
  }
}

export default function SentryInit({ children }: { children: React.ReactNode }) {
  return (
    <Sentry.ErrorBoundary fallback={<div>Something went wrong.</div>}>
      {children}
    </Sentry.ErrorBoundary>
  );
}
