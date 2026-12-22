"use client";
import createClient, { type Middleware } from "openapi-fetch";
import type { paths } from "./schema";

// Typed client for the existing FastAPI routes (types generated from the
// backend's own OpenAPI). Calls never go to FastAPI directly: the middleware
// rewrites /api/v1/hospitals/<anything>/... to this app's /api/bff/...,
// where the server adds the staff token and the session's hospital id.
// Pass hospital_id: "session" in params; the server ignores it.
export const CSRF_HEADER = "x-medicore-csrf";
const HOSPITAL_PREFIX = /^\/api\/v1\/hospitals\/[^/]+\//;

export function toBffUrl(url: string): string {
  const u = new URL(url);
  u.pathname = u.pathname.replace(HOSPITAL_PREFIX, "/api/bff/");
  return u.toString();
}

const bff: Middleware = {
  async onRequest({ request }) {
    const headers = new Headers(request.headers);
    headers.set(CSRF_HEADER, "1");
    const body = request.method === "GET" || request.method === "HEAD" ? undefined : await request.text();
    return new Request(toBffUrl(request.url), {
      method: request.method, headers, body, credentials: "same-origin", cache: "no-store",
    });
  },
  // The request never reached this server (offline, Wi-Fi dropped, server restarting):
  // answer with a clear "connection lost" error instead of an unexplained failure.
  onError() {
    return new Response(JSON.stringify({ detail: { code: "network_error" } }), { status: 503, headers: { "content-type": "application/json" } });
  },
};

export const api = createClient<paths>({
  baseUrl: typeof window === "undefined" ? "http://localhost" : window.location.origin,
});
api.use(bff);

export const SESSION = { hospital_id: "session" } as const;
