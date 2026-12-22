import "server-only";
import { EncryptJWT, jwtDecrypt, base64url } from "jose";
import { cookies } from "next/headers";
import { isRole, type Role } from "@/lib/shared/roles";
import { secureCookies, sessionCookieName } from "@/lib/shared/cookies";
import { sessionSecret } from "./config";

export type Session = {
  token: string; // the backend staff JWT; never sent to the browser
  staffId: string;
  hospitalId: string;
  roles: Role[];
  expiresAt: number; // seconds since epoch, from the staff token
};

export class SessionConfigError extends Error {}

async function key(): Promise<Uint8Array> {
  const secret = sessionSecret();
  if (!secret) throw new SessionConfigError("MEDICORE_WEB_SESSION_SECRET must be 32+ characters");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return new Uint8Array(digest);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Reads the staff token's claims WITHOUT verifying the signature: only the
// backend holds the signing key. The caller must confirm the token with the
// backend before trusting it (see verifyWithBackend in sign-in).
export function readStaffClaims(token: string): Omit<Session, "token"> | null {
  const parts = token.split(".");
  if (parts.length !== 3 || token.length > 4096) return null;
  try {
    const json = JSON.parse(new TextDecoder().decode(base64url.decode(parts[1])));
    const roles = Array.isArray(json.roles) ? json.roles.filter(isRole) : [];
    const staffId = typeof json.sub === "string" ? json.sub : "";
    const hospitalId = typeof json.hid === "string" ? json.hid : "";
    const exp = typeof json.exp === "number" ? json.exp : 0;
    if (!staffId || staffId.length > 64 || !UUID.test(hospitalId) || roles.length === 0 || !exp) return null;
    return { staffId, hospitalId: hospitalId.toLowerCase(), roles, expiresAt: exp };
  } catch {
    return null;
  }
}

export async function sealSession(s: Session): Promise<string> {
  return new EncryptJWT({ t: s.token, sid: s.staffId, hid: s.hospitalId, roles: s.roles })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuedAt()
    .setExpirationTime(s.expiresAt)
    .setAudience("medicore-web")
    .encrypt(await key());
}

export async function unsealSession(value: string | undefined): Promise<Session | null> {
  if (!value) return null;
  try {
    const { payload } = await jwtDecrypt(value, await key(), { audience: "medicore-web" });
    const roles = Array.isArray(payload.roles) ? payload.roles.filter(isRole) : [];
    if (typeof payload.t !== "string" || typeof payload.sid !== "string" ||
        typeof payload.hid !== "string" || !roles.length || typeof payload.exp !== "number") return null;
    return { token: payload.t, staffId: payload.sid, hospitalId: payload.hid, roles, expiresAt: payload.exp };
  } catch {
    return null; // tampered, expired or sealed with another secret
  }
}

export async function currentSession(): Promise<Session | null> {
  const jar = await cookies();
  return unsealSession(jar.get(sessionCookieName())?.value);
}

export function cookieOptions(expiresAt: number) {
  return {
    httpOnly: true,
    secure: secureCookies(),
    sameSite: "strict" as const,
    path: "/",
    expires: new Date(expiresAt * 1000),
  };
}

// Clearing must repeat Secure/path, or browsers ignore it for "__Host-" cookies.
export function clearedCookie(): [string, string, ReturnType<typeof cookieOptions> & { maxAge: number }] {
  return [sessionCookieName(), "", { ...cookieOptions(0), maxAge: 0 }];
}
