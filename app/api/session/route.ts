import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { checkWriteOrigin } from "@/lib/server/bff";
import { apiBaseUrl, devSignInEnabled } from "@/lib/server/config";
import { clearedCookie, cookieOptions, readStaffClaims, sealSession, SessionConfigError } from "@/lib/server/session";
import { sessionCookieName } from "@/lib/shared/cookies";

export const dynamic = "force-dynamic";
const Body = z.object({ token: z.string().trim().min(20).max(4096) });

function json(body: unknown, status: number) {
  const res = NextResponse.json(body, { status });
  res.headers.set("Cache-Control", "no-store");
  return res;
}

// Development sign-in: a staff token from the backend's scripts/dev_token.py.
// The token is checked by the backend itself before a session is created.
export async function POST(req: NextRequest) {
  if (!devSignInEnabled()) return json({ detail: { code: "dev_sign_in_off" } }, 404);
  const bad = checkWriteOrigin(req);
  if (bad) return json(bad.body, bad.status);
  let parsed;
  try { parsed = Body.safeParse(await req.json()); } catch { parsed = null; }
  if (!parsed?.success) return json({ detail: { code: "bad_token" } }, 400);
  const token = parsed.data.token;
  const claims = readStaffClaims(token);
  if (!claims) return json({ detail: { code: "bad_token" } }, 400);
  if (claims.expiresAt * 1000 <= Date.now()) return json({ detail: { code: "token_expired" } }, 400);

  // Read-only, receptionist-level, not audited: proves signature, issuer,
  // audience, expiry and hospital match on the backend.
  let check: Response;
  try {
    check = await fetch(`${apiBaseUrl()}/api/v1/hospitals/${claims.hospitalId}/booking-policies`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return json({ detail: { code: "backend_unreachable" } }, 502);
  }
  if (check.status === 401 || check.status === 403) return json({ detail: { code: "token_refused" } }, 401);
  if (!check.ok) return json({ detail: { code: "backend_error" } }, 502);

  try {
    const sealed = await sealSession({ token, ...claims });
    const res = json({ staffId: claims.staffId, roles: claims.roles }, 200);
    res.cookies.set(sessionCookieName(), sealed, cookieOptions(claims.expiresAt));
    return res;
  } catch (e) {
    if (e instanceof SessionConfigError) return json({ detail: { code: "server_not_configured" } }, 500);
    throw e;
  }
}

export async function DELETE(req: NextRequest) {
  const bad = checkWriteOrigin(req);
  if (bad) return json(bad.body, bad.status);
  const res = json({ ok: true }, 200);
  res.cookies.set(...clearedCookie());
  return res;
}
