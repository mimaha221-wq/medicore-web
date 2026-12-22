import "server-only";
import { matchRoute, pathFromSegments } from "./routes";
import { apiBaseUrl, enableSwitchesAllowed } from "./config";
import type { Session } from "./session";

// The browser never talks to FastAPI directly and never sees the staff token.
// Every call goes through here:
//   1. path must be one of the 55 staff routes (lib/server/routes.ts)
//   2. a valid encrypted session cookie is required
//   3. writes need same-origin + the x-medicore-csrf header + a JSON body
//   4. "switch ON" routes are refused unless MEDICORE_WEB_ALLOW_ENABLE_SWITCHES=true
//   5. the hospital id comes from the session, never from the browser
export const CSRF_HEADER = "x-medicore-csrf";
const MAX_BODY = 64 * 1024;
const MAX_QUERY = 2048;
const TIMEOUT_MS = 15_000;

export type BffResult = { status: number; body: unknown; clearSession?: boolean };

function err(status: number, code: string, extra: Record<string, unknown> = {}): BffResult {
  return { status, body: { detail: { code, ...extra } } };
}

export function expectedOrigin(req: Request): string {
  return (process.env.MEDICORE_WEB_ORIGIN ?? new URL(req.url).origin).replace(/\/+$/, "");
}

// Same-origin + custom header. A cross-site form cannot set the header, and
// SameSite=strict already keeps the cookie off cross-site requests.
export function checkWriteOrigin(req: Request): BffResult | null {
  const origin = req.headers.get("origin");
  if (!origin || origin !== expectedOrigin(req)) return err(403, "bad_origin");
  if (req.headers.get(CSRF_HEADER) !== "1") return err(403, "csrf_header_missing");
  return null;
}

export async function handleBff(
  req: Request,
  segments: readonly string[],
  session: Session | null,
  fetchImpl: typeof fetch = fetch,
): Promise<BffResult> {
  const method = req.method.toUpperCase();
  const path = pathFromSegments(segments);
  const route = path ? matchRoute(method, path) : null;
  if (!path || !route) return err(404, "not_found");
  if (!session || session.expiresAt * 1000 <= Date.now()) return { ...err(401, "signed_out"), clearSession: !!session };

  const url = new URL(req.url);
  if (url.search.length > MAX_QUERY) return err(414, "query_too_long");

  let body: string | undefined;
  if (method !== "GET") {
    const bad = checkWriteOrigin(req);
    if (bad) return bad;
    const raw = await req.text();
    if (raw.length > MAX_BODY) return err(413, "body_too_large");
    if (raw.length) {
      if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) {
        return err(415, "json_only");
      }
      try { JSON.parse(raw); } catch { return err(400, "bad_json"); }
      body = raw;
    }
    if (route.enables && !enableSwitchesAllowed()) {
      // Switching OFF the English fallback is always allowed; switching anything ON is not.
      let turningOff = false;
      if (route.template === "/whatsapp/reminders/english-fallback" && body) {
        try { turningOff = JSON.parse(body)?.enabled === false; } catch { /* handled above */ }
      }
      if (!turningOff) return err(403, "switch_locked_by_frontend");
    }
  }

  const target = `${apiBaseUrl()}/api/v1/hospitals/${session.hospitalId}${path}${url.search}`;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${session.token}`,
    Accept: "application/json",
  };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const lang = req.headers.get("accept-language");
  if (lang) headers["Accept-Language"] = lang.slice(0, 64);

  let res: Response;
  try {
    res = await fetchImpl(target, {
      method, headers, body, cache: "no-store", redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    return err(502, "backend_unreachable");
  }
  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try { parsed = JSON.parse(text); } catch { parsed = { detail: { code: "backend_non_json" } }; }
  }
  if (res.status === 401) return { ...err(401, "session_expired"), clearSession: true };
  return { status: res.status, body: parsed };
}
