import { NextResponse } from "next/server";

/**
 * First-party proxy for GlitchTip envelopes so ad blockers / Brave Shields
 * don't drop error reports aimed at app.glitchtip.com.
 */
export async function POST(request: Request) {
  const dsn = process.env.NEXT_PUBLIC_GLITCHTIP_DSN;
  if (!dsn) {
    return NextResponse.json({ error: "DSN not configured" }, { status: 500 });
  }

  let parsed: URL;
  try {
    parsed = new URL(dsn);
  } catch {
    return NextResponse.json({ error: "Invalid DSN" }, { status: 500 });
  }

  const projectId = parsed.pathname.replace(/^\//, "").replace(/\/$/, "");
  if (!projectId) {
    return NextResponse.json({ error: "Invalid DSN project" }, { status: 500 });
  }

  const upstream = `${parsed.protocol}//${parsed.host}/api/${projectId}/envelope/`;
  const body = await request.text();

  const upstreamRes = await fetch(upstream, {
    method: "POST",
    headers: {
      "Content-Type": request.headers.get("content-type") ?? "text/plain;charset=UTF-8",
    },
    body,
  });

  return new NextResponse(await upstreamRes.text(), {
    status: upstreamRes.status,
    headers: {
      "Content-Type":
        upstreamRes.headers.get("content-type") ?? "application/json",
    },
  });
}
