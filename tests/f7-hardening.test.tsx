// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, fireEvent } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { useState } from "react";
import en from "@/messages/en.json";
import ur from "@/messages/ur.json";
import { errorKey, ensureOk, unwrap, ApiError } from "@/lib/api/errors";
import { OfflineBanner } from "@/components/shell/OfflineBanner";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

// openapi-fetch keeps the fetch it finds when the client module loads, so the fake goes in first.
const fetchMock = vi.hoisted(() => { const f = vi.fn(); globalThis.fetch = f as unknown as typeof fetch; return f; });
afterEach(() => fetchMock.mockReset());
const wrap = (node: React.ReactNode, locale: "en" | "ur" = "en") =>
  render(<NextIntlClientProvider locale={locale} messages={locale === "en" ? en : ur} timeZone="Asia/Karachi">{node}</NextIntlClientProvider>);

describe("connection lost", () => {
  it("a request that never reaches the server becomes a clear 'connection lost' error, in both languages", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    const { api, SESSION } = await import("@/lib/api/client");
    const r = await api.GET("/api/v1/hospitals/{hospital_id}/closures", { params: { path: SESSION } });
    expect(r.response.status).toBe(503);
    let err: unknown;
    try { unwrap(r); } catch (e) { err = e; }
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).key).toBe("network_error");
    expect(en.errors.network_error).toContain("connection was lost");
    expect(ur.errors.network_error).toMatch(/[\u0600-\u06FF]/);
  });
  it("network_error is a known message key", () => {
    expect(errorKey(503, { detail: { code: "network_error" } })).toBe("network_error");
  });
});

describe("session ended", () => {
  const assign = vi.fn();
  beforeEach(() => { assign.mockReset(); vi.stubGlobal("location", { ...window.location, pathname: "/ur/patients", assign }); });
  afterEach(() => vi.unstubAllGlobals());
  it("a 401 sends the person to sign in, in their language, with the 'session ended' note", () => {
    expect(() => unwrap({ error: { detail: { code: "session_expired" } }, response: new Response(null, { status: 401 }) })).toThrow(ApiError);
    expect(assign).toHaveBeenCalledWith("/ur/sign-in?expired=1");
  });
  it("204 answers (DELETE) count as success; errors and 401 behave like unwrap", () => {
    expect(() => ensureOk({ response: new Response(null, { status: 204 }) })).not.toThrow();
    expect(() => ensureOk({ error: { detail: "needs role admin" }, response: new Response(null, { status: 403 }) })).toThrow(ApiError);
    expect(() => ensureOk({ error: null, response: new Response(null, { status: 401 }) })).toThrow(ApiError);
    expect(assign).toHaveBeenCalledWith("/ur/sign-in?expired=1");
  });
});

describe("offline banner", () => {
  it("appears when the browser goes offline and goes away when it is back", () => {
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    wrap(<OfflineBanner />);
    expect(screen.queryByTestId("offline-banner")).toBeNull();
    online.mockReturnValue(false);
    act(() => { window.dispatchEvent(new Event("offline")); });
    expect(screen.getByRole("status").textContent).toContain("You are offline");
    online.mockReturnValue(true);
    act(() => { window.dispatchEvent(new Event("online")); });
    expect(screen.queryByTestId("offline-banner")).toBeNull();
    online.mockRestore();
  });
});

describe("accessibility helpers", () => {
  it("a sideways-scrolling table box is a named region that keyboard users can focus", () => {
    wrap(<ScrollRegion label="Weekly timetable"><table><tbody><tr><td>x</td></tr></tbody></table></ScrollRegion>);
    const r = screen.getByRole("region", { name: "Weekly timetable" });
    expect(r.getAttribute("tabindex")).toBe("0");
  });
  it("a confirmation dialog starts on Cancel and gives focus back to the button that opened it", () => {
    function Demo() {
      const [open, setOpen] = useState(false);
      return <><button onClick={() => setOpen(true)}>Remove</button>
        <ConfirmDialog open={open} title="Remove?" confirmLabel="Yes" cancelLabel="Cancel" onConfirm={() => setOpen(false)} onCancel={() => setOpen(false)} /></>;
    }
    render(<Demo />);
    const opener = screen.getByRole("button", { name: "Remove" });
    opener.focus();
    fireEvent.click(opener);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(document.activeElement).toBe(opener);
  });
});

describe("translations added in F7", () => {
  it("page titles, menus, offline, session and illustration text exist in both languages", () => {
    for (const m of [en, ur]) {
      expect(m.nav.mainLabel && m.nav.quickLabel && m.app.offline && m.app.doctorIllustration && m.signIn.expired && m.signIn.pageTitle).toBeTruthy();
    }
    // Urdu button label must contain the visible button text (WCAG 2.5.3 "label in name")
    expect(ur.settings.booking.editAria).toContain(ur.settings.booking.edit);
  });
});
