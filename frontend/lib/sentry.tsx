"use client";

import * as Sentry from "@sentry/react";
import { useEffect } from "react";

const dsn = process.env.NEXT_PUBLIC_GLITCHTIP_DSN;

function initSentry() {
  if (typeof window === "undefined" || !dsn || Sentry.getClient()) {
    return;
  }

  try {
    Sentry.init({
      dsn,
      // Bypass ad blockers by posting envelopes to our own origin.
      tunnel: "/api/glitchtip-tunnel",
      tracesSampleRate: 0.01,
      environment: process.env.NEXT_PUBLIC_ENVIRONMENT ?? process.env.NODE_ENV,
      // GlitchTip does not support session tracking (Sentry v10 default integration).
      integrations: (integrations) =>
        integrations.filter((integration) => integration.name !== "BrowserSession"),
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("Sentry init failed:", err);
  }
}

initSentry();

export default function SentryInit({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    initSentry();
  }, []);

  return (
    <Sentry.ErrorBoundary
      fallback={<div>Something went wrong.</div>}
      onError={(error) => {
        Sentry.captureException(error);
      }}
    >
      {children}
    </Sentry.ErrorBoundary>
  );
}
