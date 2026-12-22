import { describe, it, expect, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { proxy, buildCsp } from "@/proxy";

const r = (path: string, cookie?: string) =>
  new NextRequest(`http://localhost:3000${path}`, { headers: cookie ? { cookie } : {} });

beforeEach(() => { delete process.env.MEDICORE_WEB_COOKIE_SECURE; });

describe("proxy", () => {
  it("adds a language prefix, preferring the saved language", () => {
    expect(proxy(r("/dashboard")).headers.get("location")).toBe("http://localhost:3000/en/dashboard");
    expect(proxy(r("/dashboard", "mc_locale=ur")).headers.get("location")).toBe("http://localhost:3000/ur/dashboard");
    expect(proxy(r("/dashboard", "mc_locale=xx")).headers.get("location")).toBe("http://localhost:3000/en/dashboard");
  });
  it("sends people without a session cookie to sign-in", () => {
    expect(proxy(r("/en/appointments")).headers.get("location")).toBe("http://localhost:3000/en/sign-in");
    expect(proxy(r("/ur")).headers.get("location")).toBe("http://localhost:3000/ur/sign-in");
    expect(proxy(r("/en", "mc_session=abc")).headers.get("location")).toBe("http://localhost:3000/en/dashboard");
  });
  it("lets the sign-in page through with a nonce CSP", () => {
    const res = proxy(r("/en/sign-in"));
    expect(res.headers.get("location")).toBeNull();
    const csp = res.headers.get("content-security-policy")!;
    expect(csp).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
    expect(csp).toContain("frame-ancestors 'none'");
  });
  it("uses a fresh nonce each time", () => {
    const a = proxy(r("/en/sign-in")).headers.get("content-security-policy");
    const b = proxy(r("/en/sign-in")).headers.get("content-security-policy");
    expect(a).not.toBe(b);
  });
  it("allows eval and websockets only in development", () => {
    expect(buildCsp("n", false)).not.toContain("unsafe-eval");
    expect(buildCsp("n", false)).toContain("connect-src 'self';");
    expect(buildCsp("n", true)).toContain("'unsafe-eval'");
  });
});
