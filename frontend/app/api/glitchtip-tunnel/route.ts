import { NextResponse } from "next/server";

/**
 * First-party proxy for GlitchTip envelopes so ad blockers / Brave Shields
 * don't drop error reports aimed at app.glitchtip.com.
 *
 * GlitchTip requires `sentry_key` as a query param (unlike sentry.io which
 * accepts auth from the envelope header alone). The browser SDK omits that
 * param when `tunnel` is set, so we restore it server-side.
 */
export async function POST(request: Request) {
  const configuredDsn = process.env.NEXT_PUBLIC_GLITCHTIP_DSN;
  if (!configuredDsn) {
    return NextResponse.json({ error: "DSN not configured" }, { status: 500 });
  }

  let configured: URL;
  try {
    configured = new URL(configuredDsn);
  } catch {
    return NextResponse.json({ error: "Invalid DSN" }, { status: 500 });
  }

  const envelopeBytes = await request.arrayBuffer();
  const envelopeText = new TextDecoder().decode(envelopeBytes);

  let headerDsn: URL | null = null;
  try {
    const headerLine = envelopeText.split("\n")[0];
    const header = JSON.parse(headerLine) as { dsn?: string };
    if (header.dsn) headerDsn = new URL(header.dsn);
  } catch {
    // Fall back to configured DSN if envelope header is unreadable.
  }

  const dsn = headerDsn ?? configured;

  // Only proxy to our configured GlitchTip host/project.
  if (
    dsn.host !== configured.host ||
    dsn.pathname.replace(/\/$/, "") !== configured.pathname.replace(/\/$/, "")
  ) {
    return NextResponse.json({ error: "DSN mismatch" }, { status: 400 });
  }

  const projectId = dsn.pathname.replace(/^\//, "").replace(/\/$/, "");
  const sentryKey = dsn.username;
  if (!projectId || !sentryKey) {
    return NextResponse.json({ error: "Invalid DSN" }, { status: 500 });
  }

  const upstream = new URL(
    `${dsn.protocol}//${dsn.host}/api/${projectId}/envelope/`,
  );
  upstream.searchParams.set("sentry_key", sentryKey);
  upstream.searchParams.set("sentry_version", "7");

  const upstreamRes = await fetch(upstream, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-sentry-envelope",
    },
    body: envelopeBytes,
  });

  return new NextResponse(await upstreamRes.arrayBuffer(), {
    status: upstreamRes.status,
    headers: {
      "Content-Type":
        upstreamRes.headers.get("content-type") ?? "application/json",
    },
  });
}
