"use client";

import * as Sentry from "@sentry/react";
import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { useState } from "react";

import { ApiError } from "@/lib/api/client";

function shouldReportQueryError(error: unknown) {
  // apiFetch already reports 5xx/network; skip duplicates and expected 4xx.
  if (error instanceof ApiError) return false;
  return true;
}

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({
          onError: (error) => {
            if (shouldReportQueryError(error)) {
              Sentry.captureException(error);
            }
          },
        }),
        mutationCache: new MutationCache({
          onError: (error) => {
            if (shouldReportQueryError(error)) {
              Sentry.captureException(error);
            }
          },
        }),
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
