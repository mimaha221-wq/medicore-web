// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import en from "@/messages/en.json";
import ur from "@/messages/ur.json";
import { LockedButton } from "@/components/whatsapp/Chips";
import { CheckedConfirm } from "@/components/whatsapp/Shared";
import { Preview } from "@/components/whatsapp/WordingTab";

const wrap = (ui: React.ReactNode, locale: "en" | "ur" = "en") =>
  render(<NextIntlClientProvider locale={locale} messages={locale === "en" ? en : ur} timeZone="Asia/Karachi">{ui}</NextIntlClientProvider>);

describe("locked switch buttons", () => {
  it("are disabled and say they are locked (never a working button)", () => {
    wrap(<LockedButton label="Turn sending on" />);
    const b = screen.getByRole("button", { name: /Turn sending on · Locked/ });
    expect(b).toBeDisabled();
    expect(b).toHaveAttribute("data-locked", "true");
    expect(b).toHaveAttribute("title", en.whatsapp.lockedHint);
  });
});

describe("confirmation with a required box (irreversible steps)", () => {
  it("does nothing until the box is ticked, then confirms once", () => {
    const onConfirm = vi.fn(), onCancel = vi.fn();
    wrap(<CheckedConfirm open title="Record desk consent?" confirmLabel="Record" box="The patient told me in person" needed="Tick the box first."
      warning="This cannot be undone from the dashboard." onCancel={onCancel} onConfirm={onConfirm}><p>Only in person.</p></CheckedConfirm>);
    const d = screen.getByRole("alertdialog", { name: "Record desk consent?" });
    expect(within(d).getByText("This cannot be undone from the dashboard.")).toBeInTheDocument();
    fireEvent.click(within(d).getByRole("button", { name: "Record" }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(within(d).getByRole("alert")).toHaveTextContent("Tick the box first.");
    fireEvent.click(within(d).getByRole("checkbox", { name: "The patient told me in person" }));
    fireEvent.click(within(d).getByRole("button", { name: "Record" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
  it("Cancel never confirms", () => {
    const onConfirm = vi.fn(), onCancel = vi.fn();
    wrap(<CheckedConfirm open title="Withdraw?" confirmLabel="Withdraw" onCancel={onCancel} onConfirm={onConfirm} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

describe("wording preview", () => {
  it("is labelled DRAFT and shows Urdu text with automatic direction", () => {
    wrap(<Preview lines={["responses.greeting=السلام علیکم"]} />, "ur");
    expect(screen.getByText(ur.whatsapp.draft)).toBeInTheDocument();
    const p = screen.getByText("السلام علیکم");
    expect(p).toHaveAttribute("dir", "auto");
    expect(screen.getByText("responses.greeting").closest("bdi")).toHaveAttribute("dir", "ltr");
  });
});
