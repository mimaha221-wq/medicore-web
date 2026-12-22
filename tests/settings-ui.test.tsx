// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within, fireEvent, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import en from "@/messages/en.json";
import ur from "@/messages/ur.json";
import { BookingRulesCard } from "@/components/settings/BookingRulesCard";
import type { Role } from "@/lib/shared/roles";

const POLICY = { department_id: null, department_code: null, approval_required: true, auto_confirm_enabled: false,
  hold_minutes: 10, min_notice_minutes: 120, horizon_days: 30, max_active_per_phone_per_day: 3, offer_count: 3 };
let calls: { method: string; url: string; body: string | null }[] = [];
// openapi-fetch keeps the fetch it finds when the client module loads, so the fake goes in first.
const fetchMock = vi.hoisted(() => { const f = vi.fn(); globalThis.fetch = f as unknown as typeof fetch; return f; });

beforeEach(() => {
  calls = [];
  fetchMock.mockImplementation(async (req: Request) => {
    const body = req.method === "GET" ? null : await req.clone().text();
    calls.push({ method: req.method, url: req.url, body });
    const out = req.method === "PUT" ? JSON.parse(body!) : [POLICY];
    return new Response(JSON.stringify(req.method === "PUT" ? { ...out, department_id: null } : out), { status: 200, headers: { "content-type": "application/json" } });
  });
});
afterEach(() => fetchMock.mockReset());

function wrap(roles: Role[], locale: "en" | "ur" = "en") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : ur} timeZone="Asia/Karachi">
        <BookingRulesCard roles={roles} />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe("booking rules card", () => {
  it("shows the backend values read only to a receptionist (no Edit, no Add)", async () => {
    wrap(["receptionist"]);
    const list = await screen.findByTestId("policy-list");
    expect(within(list).getByText("10 min")).toBeInTheDocument();
    expect(within(list).getByText("30 days")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Edit/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Add department rules" })).toBeNull();
    expect(screen.getByText(en.settings.booking.adminOnly)).toBeInTheDocument();
    // the two pilot switches are display-only switches
    for (const name of [en.settings.booking.approval, en.settings.booking.autoConfirm]) {
      expect(screen.getAllByRole("switch", { name })[0]).toHaveAttribute("aria-disabled", "true");
    }
    expect(calls.every((c) => c.method === "GET" && new URL(c.url).pathname === "/api/bff/booking-policies")).toBe(true);
  });

  it("admin: an invalid value blocks review and nothing is sent", async () => {
    wrap(["admin"]);
    fireEvent.click(await screen.findByRole("button", { name: "Edit booking rules: Hospital-wide rules" }));
    const hold = screen.getByLabelText("Slot hold time");
    fireEvent.change(hold, { target: { value: "61" } });
    expect(screen.getByText("Enter a whole number from 2 to 60.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Review changes" })).toBeDisabled();
    expect(calls.some((c) => c.method !== "GET")).toBe(false);
  });

  it("admin: a change is confirmed before the PUT, which keeps the pilot locks", async () => {
    wrap(["admin"]);
    fireEvent.click(await screen.findByRole("button", { name: "Edit booking rules: Hospital-wide rules" }));
    expect(screen.getByRole("button", { name: "Review changes" })).toBeDisabled(); // nothing changed yet
    fireEvent.change(screen.getByLabelText("Slot hold time"), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: "Review changes" }));
    const d = screen.getByRole("alertdialog", { name: "Save booking rules: Hospital-wide rules?" });
    expect(within(d).getByTestId("policy-changes")).toHaveTextContent("10 min → 12 min");
    expect(calls.some((c) => c.method === "PUT")).toBe(false);
    fireEvent.click(within(d).getByRole("button", { name: "Save rules" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PUT")).toBe(true));
    const put = calls.find((c) => c.method === "PUT")!;
    expect(new URL(put.url).pathname).toBe("/api/bff/booking-policies");
    expect(JSON.parse(put.body!)).toMatchObject({ department_code: null, approval_required: true, auto_confirm_enabled: false, hold_minutes: 12 });
  });

  it("Urdu: labels in Urdu", async () => {
    wrap(["supervisor"], "ur");
    await screen.findByTestId("policy-list");
    expect(screen.getByText(ur.settings.booking.title)).toBeInTheDocument();
    expect(screen.getByText(ur.settings.booking.hospitalWide)).toBeInTheDocument();
  });
});
