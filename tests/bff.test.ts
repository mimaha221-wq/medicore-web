import { describe, it, expect, beforeEach, vi } from "vitest";
import { handleBff } from "@/lib/server/bff";
import type { Session } from "@/lib/server/session";

const HID = "992f9886-5688-4e51-888d-2fb2ac56922f";
const OTHER = "11111111-2222-4333-8444-555555555555";
const ID = "4eba56b3-87e5-4a15-967b-b2628c2d66b4";
const O = "http://localhost:3000";
const session = (over: Partial<Session> = {}): Session => ({
  token: "staff.jwt.token", staffId: "dev-rec-1", hospitalId: HID, roles: ["receptionist"],
  expiresAt: Math.floor(Date.now() / 1000) + 600, ...over,
});
function req(method: string, path: string, opts: { origin?: string | null; csrf?: boolean; body?: string; type?: string } = {}) {
  const headers: Record<string, string> = {};
  if (opts.origin !== null) headers.origin = opts.origin ?? O;
  if (opts.csrf !== false) headers["x-medicore-csrf"] = "1";
  if (opts.body !== undefined) headers["content-type"] = opts.type ?? "application/json";
  return new Request(`${O}/api/bff${path}`, { method, headers, body: opts.body });
}
const segs = (p: string) => p.split("?")[0].split("/").filter(Boolean);
function backend(status = 200, body: unknown = { ok: true }) {
  return vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
    new Response(body === null ? null : JSON.stringify(body), { status }));
}

beforeEach(() => {
  process.env.MEDICORE_API_URL = "http://api.test";
  delete process.env.MEDICORE_WEB_ALLOW_ENABLE_SWITCHES;
  delete process.env.MEDICORE_WEB_ORIGIN;
});

describe("BFF proxy", () => {
  it("refuses routes outside the allowlist without calling the backend", async () => {
    const f = backend();
    for (const [m, p] of [["GET", "/availability"], ["POST", "/receptionist/messages"], ["GET", "/handoffs"], ["GET", "/nope"], ["PATCH", "/booking-policies"]]) {
      const r = await handleBff(req(m, p, { body: m === "GET" ? undefined : "{}" }), segs(p), session(), f);
      expect(r.status, `${m} ${p}`).toBe(404);
    }
    expect(f).not.toHaveBeenCalled();
  });
  it("needs a session", async () => {
    const f = backend();
    const r = await handleBff(req("GET", "/appointments/queue"), segs("/appointments/queue"), null, f);
    expect(r).toMatchObject({ status: 401, body: { detail: { code: "signed_out" } } });
    expect(f).not.toHaveBeenCalled();
  });
  it("treats an expired session as signed out and clears it", async () => {
    const r = await handleBff(req("GET", "/booking-policies"), ["booking-policies"], session({ expiresAt: 1 }), backend());
    expect(r).toMatchObject({ status: 401, clearSession: true });
  });
  it("forwards to the session's hospital with the staff token, never the browser's", async () => {
    const f = backend(200, [{ id: 1 }]);
    const p = `/appointments/${ID}`;
    const r = await handleBff(req("GET", p + "?x=1"), segs(p), session(), f);
    expect(r).toEqual({ status: 200, body: [{ id: 1 }] });
    const [url, init] = f.mock.calls[0];
    expect(String(url)).toBe(`http://api.test/api/v1/hospitals/${HID}${p}?x=1`);
    expect(String(url)).not.toContain(OTHER);
    expect((init!.headers as Record<string, string>).Authorization).toBe("Bearer staff.jwt.token");
    expect(init!.redirect).toBe("manual");
  });
  it("cannot be pointed at another hospital through the path", async () => {
    const f = backend();
    const p = `/hospitals/${OTHER}/appointments/queue`;
    expect((await handleBff(req("GET", p), segs(p), session(), f)).status).toBe(404);
    expect(f).not.toHaveBeenCalled();
  });
  it("passes GET query strings and blocks very long ones", async () => {
    const f = backend();
    await handleBff(req("GET", "/patients?q=ali"), ["patients"], session(), f);
    expect(String(f.mock.calls[0][0])).toMatch(/\/patients\?q=ali$/);
    const long = `/patients?q=${"a".repeat(3000)}`;
    expect((await handleBff(req("GET", long), ["patients"], session(), f)).status).toBe(414);
  });
  it("requires same origin and the CSRF header for writes", async () => {
    const f = backend();
    const p = `/appointments/${ID}/approve`;
    expect((await handleBff(req("POST", p, { origin: null, body: "{}" }), segs(p), session(), f)).status).toBe(403);
    expect((await handleBff(req("POST", p, { origin: "http://evil.test", body: "{}" }), segs(p), session(), f)).status).toBe(403);
    expect((await handleBff(req("POST", p, { csrf: false, body: "{}" }), segs(p), session(), f)).status).toBe(403);
    expect(f).not.toHaveBeenCalled();
    expect((await handleBff(req("POST", p, { body: "{}" }), segs(p), session(), f)).status).toBe(200);
  });
  it("honours MEDICORE_WEB_ORIGIN when set", async () => {
    process.env.MEDICORE_WEB_ORIGIN = "https://desk.example.pk";
    const p = `/appointments/${ID}/approve`;
    expect((await handleBff(req("POST", p, { body: "{}" }), segs(p), session(), backend())).status).toBe(403);
    expect((await handleBff(req("POST", p, { origin: "https://desk.example.pk", body: "{}" }), segs(p), session(), backend())).status).toBe(200);
  });
  it("accepts only JSON bodies up to 64 KB", async () => {
    const p = "/closures";
    expect((await handleBff(req("POST", p, { body: "a=1", type: "application/x-www-form-urlencoded" }), segs(p), session(), backend())).status).toBe(415);
    expect((await handleBff(req("POST", p, { body: "{bad" }), segs(p), session(), backend())).status).toBe(400);
    expect((await handleBff(req("POST", p, { body: JSON.stringify({ x: "a".repeat(70_000) }) }), segs(p), session(), backend())).status).toBe(413);
  });
  it("locks every switch-on route by default, even for admins", async () => {
    const f = backend();
    const admin = session({ roles: ["admin"] });
    for (const p of ["/whatsapp/sending/enable", "/whatsapp/reminders/enable", "/whatsapp/reminders/english-fallback"]) {
      const r = await handleBff(req("POST", p, { body: '{"enabled":true}' }), segs(p), admin, f);
      expect(r, p).toMatchObject({ status: 403, body: { detail: { code: "switch_locked_by_frontend" } } });
    }
    const empty = await handleBff(req("POST", "/whatsapp/sending/enable"), segs("/whatsapp/sending/enable"), admin, f);
    expect(empty.status).toBe(403);
    expect(f).not.toHaveBeenCalled();
  });
  it("always allows switching off", async () => {
    const f = backend();
    const admin = session({ roles: ["admin"] });
    for (const [p, body] of [["/whatsapp/sending/disable", '{"reason":"staff_paused"}'], ["/whatsapp/reminders/disable", "{}"], ["/whatsapp/reminders/english-fallback", '{"enabled":false}']]) {
      expect((await handleBff(req("POST", p, { body }), segs(p), admin, f)).status, p).toBe(200);
    }
    expect(f).toHaveBeenCalledTimes(3);
  });
  it("lets switch-on routes reach the backend only when the lock is lifted (backend checks still apply)", async () => {
    process.env.MEDICORE_WEB_ALLOW_ENABLE_SWITCHES = "true";
    const f = backend(409, { detail: { code: "not_ready" } });
    const r = await handleBff(req("POST", "/whatsapp/sending/enable"), segs("/whatsapp/sending/enable"), session({ roles: ["admin"] }), f);
    expect(r.status).toBe(409);
    expect(f).toHaveBeenCalledOnce();
  });
  it("passes backend errors through and maps 401 to session_expired", async () => {
    expect(await handleBff(req("GET", "/whatsapp/sending"), segs("/whatsapp/sending"), session(), backend(403, { detail: "needs role supervisor" })))
      .toEqual({ status: 403, body: { detail: "needs role supervisor" } });
    expect(await handleBff(req("GET", "/booking-policies"), ["booking-policies"], session(), backend(401, { detail: "x" })))
      .toMatchObject({ status: 401, clearSession: true, body: { detail: { code: "session_expired" } } });
  });
  it("reports an unreachable backend as 502", async () => {
    const f = vi.fn(async () => { throw new TypeError("fetch failed"); });
    expect(await handleBff(req("GET", "/booking-policies"), ["booking-policies"], session(), f))
      .toMatchObject({ status: 502, body: { detail: { code: "backend_unreachable" } } });
  });
  it("handles empty and non-JSON backend replies", async () => {
    const p = `/schedules/${ID}`;
    expect(await handleBff(req("DELETE", p), segs(p), session(), backend(204, null))).toEqual({ status: 204, body: null });
    const html = vi.fn(async () => new Response("<html>", { status: 500 }));
    expect(await handleBff(req("GET", "/closures"), ["closures"], session(), html))
      .toEqual({ status: 500, body: { detail: { code: "backend_non_json" } } });
  });
});

describe("BFF proxy: appointment routes used by F1", () => {
  it("forwards every appointment action as JSON with the staff token", async () => {
    const admin = session({ roles: ["receptionist"] });
    for (const [m, p, body] of [
      ["GET", "/appointments/queue", undefined], ["GET", "/appointments/availability", undefined], ["GET", "/appointments", undefined],
      ["GET", `/appointments/${ID}`, undefined], ["POST", "/appointments", '{"doctor_id":"x"}'],
      ["POST", `/appointments/${ID}/approve`, "{}"], ["POST", `/appointments/${ID}/reject`, '{"reason":"doctor_full"}'],
      ["POST", `/appointments/${ID}/cancel`, '{"by":"patient"}'], ["POST", `/appointments/${ID}/reschedule`, '{"start":"x"}'],
      ["POST", `/appointments/${ID}/attendance`, '{"outcome":"completed"}'], ["GET", "/patients", undefined],
    ] as const) {
      const f = backend();
      const r = await handleBff(req(m, p, { body }), segs(p), admin, f);
      expect(r.status, `${m} ${p}`).toBe(200);
      const init = f.mock.calls[0][1]!;
      expect(init.method).toBe(m);
      if (body) expect((init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
    }
  });
  it("refuses an appointment id that is not a UUID", async () => {
    const f = backend();
    expect((await handleBff(req("POST", "/appointments/123/approve", { body: "{}" }), ["appointments", "123", "approve"], session(), f)).status).toBe(404);
    expect(f).not.toHaveBeenCalled();
  });
});
