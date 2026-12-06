/**
 * Same-origin proxy to the Django backend.
 *
 * Why: the backend authenticates with Django session cookies + CSRF and has no
 * CORS configuration. Serving the API under the app's own origin lets the
 * browser keep those cookies first-party with zero backend changes.
 *
 * Only the Origin/Referer headers are adjusted so Django's CSRF origin check
 * sees a request from its own origin. No credentials are inspected or altered.
 */
import type { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

const BACKEND_URL = (process.env.BACKEND_URL ?? "http://127.0.0.1:8000").replace(/\/+$/, "");

const DROP_REQUEST_HEADERS = new Set([
  "host",
  "connection",
  "content-length",
  "origin",
  "referer",
  "accept-encoding",
  "x-forwarded-host",
  "x-forwarded-proto",
  "x-forwarded-for",
]);

const DROP_RESPONSE_HEADERS = new Set(["content-encoding", "content-length", "transfer-encoding", "connection", "set-cookie"]);

async function handler(request: NextRequest): Promise<Response> {
  const { pathname, search } = request.nextUrl;
  const target = `${BACKEND_URL}${pathname}${search}`;

  const headers = new Headers();
  request.headers.forEach((value, key) => {
    if (!DROP_REQUEST_HEADERS.has(key.toLowerCase())) headers.set(key, value);
  });
  headers.set("origin", BACKEND_URL);
  headers.set("referer", `${BACKEND_URL}/`);

  const hasBody = request.method !== "GET" && request.method !== "HEAD" && request.body !== null;
  const bodyBuffer = hasBody ? await request.arrayBuffer() : undefined;
  if (bodyBuffer) {
    headers.set("content-length", String(bodyBuffer.byteLength));
  }

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: bodyBuffer,
      redirect: "manual",
      cache: "no-store",
    });
  } catch {
    return Response.json(
      { error: "The Athenia backend is unreachable.", code: "backend_unreachable" },
      { status: 502 },
    );
  }

  const out = new Headers();
  upstream.headers.forEach((value, key) => {
    if (!DROP_RESPONSE_HEADERS.has(key.toLowerCase())) out.set(key, value);
  });
  for (const cookie of upstream.headers.getSetCookie()) out.append("set-cookie", cookie);

  return new Response(upstream.status === 204 || upstream.status === 304 ? null : upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: out,
  });
}

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE, handler as HEAD };
