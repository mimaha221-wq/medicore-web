// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import en from "@/messages/en.json";
import { AppointmentList } from "@/components/appointments/AppointmentList";
import { Sheet } from "@/components/ui/Sheet";
import type { Appointment } from "@/lib/appointments/logic";

const row: Appointment = {
  id: "4eba56b3-87e5-4a15-967b-b2628c2d66b4", status: "pending_approval", doctor_id: "d", doctor: "Dr. Demo Imran", department_id: "x", mode: "tokens",
  slot_start: "2026-12-22T04:00:00Z", slot_end: "2026-12-22T08:00:00Z", slot_date: "2026-12-22", token_no: 3, source: "ai_agent",
  patient: { id: "p", name_masked: "D*** K****", mr_number: "MR-DEMO-1012", is_provisional: true },
  approval_reasons: ["same_day"], hold_expires_at: null, created_at: "2026-12-16T00:00:00Z", status_changed_at: "2026-12-16T00:00:00Z", replaces_id: null,
};
const wrap = (ui: React.ReactNode) => render(<NextIntlClientProvider locale="en" messages={en} timeZone="Asia/Karachi">{ui}</NextIntlClientProvider>);

describe("appointment list", () => {
  it("shows masked name, MR, token, source, status and approval reasons; opens on click", () => {
    const onOpen = vi.fn();
    wrap(<AppointmentList rows={[row]} onOpen={onOpen} showReasons />);
    expect(screen.getAllByText("D*** K****")[0]).toBeInTheDocument();
    expect(screen.getAllByText("MR-DEMO-1012")[0]).toBeInTheDocument();
    expect(screen.getAllByText("Token 3")[0]).toBeInTheDocument();
    expect(screen.getAllByText("WhatsApp AI")[0]).toBeInTheDocument();
    expect(screen.getAllByText("Pending approval")[0]).toBeInTheDocument();
    expect(screen.getAllByText("Same day")[0]).toBeInTheDocument();
    expect(screen.getAllByText("Unverified")[0]).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Open/ }));
    expect(onOpen).toHaveBeenCalledWith(row.id);
  });
});

describe("sheet", () => {
  it("is a labelled modal dialog that closes on Escape", () => {
    const onClose = vi.fn();
    render(<Sheet open onClose={onClose} title="Booking details" closeLabel="Close"><p>body</p></Sheet>);
    const d = screen.getByRole("dialog", { name: "Booking details" });
    expect(d).toHaveAttribute("aria-modal", "true");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });
  it("renders nothing when closed", () => {
    render(<Sheet open={false} onClose={() => {}} title="x" closeLabel="Close"><p>body</p></Sheet>);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
