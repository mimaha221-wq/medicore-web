// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import en from "@/messages/en.json";
import { HandoffTable } from "@/components/handovers/HandoffTable";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Sheet } from "@/components/ui/Sheet";
import type { Ticket } from "@/lib/handovers/logic";

const t = (o: Partial<Ticket>): Ticket => ({
  ticket_id: "6b28ce08-bdc0-4229-9149-063b472a18f1", conversation_id: "c", reason: "emergency", priority: "urgent", status: "open",
  language: "ur-Latn", channel: "whatsapp", claimed_by: null, claimed_at: null, created_at: "2026-12-17T07:44:00Z",
  waiting_minutes: 75, window_open: false, window_ends_at: null, timeout_message_queued: false, ...o,
});
const wrap = (ui: React.ReactNode) => render(<NextIntlClientProvider locale="en" messages={en} timeZone="Asia/Karachi">{ui}</NextIntlClientProvider>);

describe("hand-off table", () => {
  it("shows reference, reason, chat language, window, priority, status; claim only on open tickets", () => {
    const onOpen = vi.fn(), onClaim = vi.fn();
    wrap(<HandoffTable rows={[t({}), t({ ticket_id: "aaaaaaaa-0000-4000-8000-000000000001", status: "claimed", claimed_by: "dev-rec-1", priority: "normal", reason: "complaint" })]}
      staffId="dev-rec-1" onOpen={onOpen} onClaim={onClaim} claiming={null} sort={{ key: "queue", dir: "asc" }} onSort={() => {}} />);
    const table = screen.getByRole("table");
    expect(within(table).getByText("#6B28CE08")).toBeInTheDocument();
    expect(within(table).getByText("Emergency words")).toBeInTheDocument();
    expect(within(table).getAllByText(/Roman Urdu/)).toHaveLength(2);
    expect(within(table).getAllByText("Reply window closed")).toHaveLength(2);
    expect(within(table).getByText("Urgent")).toBeInTheDocument();
    expect(within(table).getAllByText("Waiting 1 h 15 min")).toHaveLength(2);
    expect(within(table).getByText("You")).toBeInTheDocument();
    expect(within(table).getAllByRole("button", { name: "Claim" })).toHaveLength(1);
    fireEvent.click(within(table).getByRole("button", { name: "Claim" }));
    expect(onClaim).toHaveBeenCalledWith("6b28ce08-bdc0-4229-9149-063b472a18f1");
    fireEvent.click(within(table).getByRole("button", { name: "Open handover AAAAAAAA" }));
    expect(onOpen).toHaveBeenCalledWith("aaaaaaaa-0000-4000-8000-000000000001");
  });
});

describe("confirm dialog", () => {
  it("is an alert dialog; Escape cancels it without closing the sheet under it", () => {
    const onCancel = vi.fn(), onConfirm = vi.fn(), onClose = vi.fn();
    const ui = (open: boolean) => (
      <Sheet open onClose={onClose} title="Handover" closeLabel="Close">
        <ConfirmDialog open={open} title="Close this handover?" confirmLabel="Close handover" cancelLabel="Cancel" onConfirm={onConfirm} onCancel={onCancel}><p>Nothing is sent.</p></ConfirmDialog>
      </Sheet>
    );
    // The sheet is open first; the confirmation opens on top of it later, as in the app.
    const { rerender } = render(ui(false));
    rerender(ui(true));
    const d = screen.getByRole("alertdialog", { name: "Close this handover?" });
    expect(d).toHaveAttribute("aria-modal", "true");
    expect(within(d).getByRole("button", { name: "Cancel" })).toHaveFocus();
    fireEvent.keyDown(within(d).getByRole("button", { name: "Cancel" }), { key: "Escape" });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(within(d).getByRole("button", { name: "Close handover" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
