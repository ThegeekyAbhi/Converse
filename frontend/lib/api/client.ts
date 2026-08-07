import * as Sentry from "@sentry/react";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const baseUrl = () =>
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

/** Report unexpected API failures once, centrally — not at every call site. */
function reportApiFailure(error: unknown, path: string) {
  if (typeof window === "undefined" || !Sentry.getClient()) return;

  // Expected client errors (validation, auth, not found) are usually noise.
  if (error instanceof ApiError && error.status < 500) return;

  Sentry.captureException(error, {
    tags: { api_path: path },
    level: "error",
  });
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  try {
    const res = await fetch(`${baseUrl()}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...init?.headers,
      },
    });

    if (!res.ok) {
      const error = new ApiError(res.status, await res.text());
      reportApiFailure(error, path);
      throw error;
    }

    if (res.status === 204) {
      return undefined as T;
    }

    return res.json() as Promise<T>;
  } catch (error) {
    if (!(error instanceof ApiError)) {
      reportApiFailure(error, path);
    }
    throw error;
  }
}
