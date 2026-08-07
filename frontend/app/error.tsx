"use client";

import * as Sentry from "@sentry/react";
import { useEffect } from "react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 p-8">
      <h2 className="text-lg font-medium">Something went wrong</h2>
      <button
        type="button"
        onClick={reset}
        className="rounded-md border px-3 py-1.5 text-sm"
      >
        Try again
      </button>
    </div>
  );
}
