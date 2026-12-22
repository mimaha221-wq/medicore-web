import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
import { readStaffClaims, sealSession, unsealSession, SessionConfigError, cookieOptions, clearedCookie } from "@/lib/server/session";

const HID = "992f9886-5688-4e51-888d-2fb2ac56922f";
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = (claims: object) => `${b64({ alg: "HS256", typ: "JWT" })}.${b64(claims)}.c2lnbmF0dXJl`;
const future = () => Math.floor(Date.now() / 1000) + 3600;

beforeEach(() => {
  process.env.MEDICORE_WEB_SESSION_SECRET = "a".repeat(40);
  delete process.env.MEDICORE_WEB_COOKIE_SECURE;
});

describe("readStaffClaims", () => {
  it("reads staff id, hospital, roles and expiry", () => {
    const exp = future();
    expect(readStaffClaims(jwt({ sub: "dev-rec-1", hid: HID.toUpperCase(), roles: ["receptionist"], exp })))
      .toEqual({ staffId: "dev-rec-1", hospitalId: HID, roles: ["receptionist"], expiresAt: exp });
  });
  it("drops unknown roles and refuses tokens without a known role", () => {
    expect(readStaffClaims(jwt({ sub: "x", hid: HID, roles: ["root", "admin"], exp: future() }))?.roles).toEqual(["admin"]);
    expect(readStaffClaims(jwt({ sub: "x", hid: HID, roles: ["root"], exp: future() }))).toBeNull();
  });
  it("refuses malformed input", () => {
    expect(readStaffClaims("not-a-token")).toBeNull();
    expect(readStaffClaims("a.b.c")).toBeNull();
    expect(readStaffClaims(jwt({ sub: "x", hid: "not-uuid", roles: ["admin"], exp: future() }))).toBeNull();
    expect(readStaffClaims(jwt({ sub: "x".repeat(65), hid: HID, roles: ["admin"], exp: future() }))).toBeNull();
    expect(readStaffClaims(jwt({ sub: "x", hid: HID, roles: ["admin"] }))).toBeNull();
    expect(readStaffClaims("a.".repeat(3000) + "b")).toBeNull();
  });
});

describe("encrypted session cookie", () => {
  const s = () => ({ token: "tok.en.value", staffId: "dev-rec-1", hospitalId: HID, roles: ["receptionist" as const], expiresAt: future() });
  it("round-trips", async () => {
    const v = s();
    expect(await unsealSession(await sealSession(v))).toEqual(v);
  });
  it("does not contain the token in readable form", async () => {
    const sealed = await sealSession({ ...s(), token: "SECRET-STAFF-TOKEN" });
    expect(sealed).not.toContain("SECRET");
    expect(Buffer.from(sealed.split(".")[3] ?? "", "base64url").toString()).not.toContain("SECRET");
  });
  it("rejects a tampered cookie", async () => {
    const sealed = await sealSession(s());
    const parts = sealed.split(".");
    parts[3] = parts[3].slice(0, -2) + (parts[3].endsWith("AA") ? "BB" : "AA");
    expect(await unsealSession(parts.join("."))).toBeNull();
  });
  it("rejects a cookie sealed with another secret", async () => {
    const sealed = await sealSession(s());
    process.env.MEDICORE_WEB_SESSION_SECRET = "b".repeat(40);
    expect(await unsealSession(sealed)).toBeNull();
  });
  it("rejects an expired session", async () => {
    const sealed = await sealSession({ ...s(), expiresAt: Math.floor(Date.now() / 1000) - 5 });
    expect(await unsealSession(sealed)).toBeNull();
  });
  it("refuses to work without a 32+ character secret", async () => {
    process.env.MEDICORE_WEB_SESSION_SECRET = "short";
    await expect(sealSession(s())).rejects.toBeInstanceOf(SessionConfigError);
    expect(await unsealSession("x.y.z.w.v")).toBeNull();
  });
  it("returns null for an empty cookie", async () => {
    expect(await unsealSession(undefined)).toBeNull();
    expect(await unsealSession("garbage")).toBeNull();
  });
});

describe("cookie options", () => {
  it("are httpOnly, SameSite=strict, path / and expire with the token", () => {
    const o = cookieOptions(2_000_000_000);
    expect(o).toMatchObject({ httpOnly: true, sameSite: "strict", path: "/" });
    expect(o.expires.getTime()).toBe(2_000_000_000_000);
  });
  it("use the __Host- prefix and Secure when secure cookies are on", () => {
    process.env.MEDICORE_WEB_COOKIE_SECURE = "true";
    expect(cookieOptions(1).secure).toBe(true);
    expect(clearedCookie()[0]).toBe("__Host-mc_session");
    expect(clearedCookie()[2]).toMatchObject({ secure: true, maxAge: 0, path: "/" });
    process.env.MEDICORE_WEB_COOKIE_SECURE = "false";
    expect(clearedCookie()[0]).toBe("mc_session");
  });
});
