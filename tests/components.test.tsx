// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { StatusChip, STATUS_TONE, APPOINTMENT_STATUSES } from "@/components/ui/StatusChip";
import { LockedToggle } from "@/components/ui/LockedToggle";
import { Field } from "@/components/ui/Field";
import { Button } from "@/components/ui/Button";
import { DoctorIllustration } from "@/components/brand/DoctorIllustration";

describe("components", () => {
  it("every appointment status has a chip colour", () => {
    for (const s of APPOINTMENT_STATUSES) expect(STATUS_TONE[s]).toBeTruthy();
    render(<StatusChip tone="pending">Pending approval</StatusChip>);
    expect(screen.getByText("Pending approval")).toBeInTheDocument();
  });
  it("locked switch shows its state and cannot be used", () => {
    render(<LockedToggle label="WhatsApp sending" on={false} onLabel="On" offLabel="Off" />);
    const sw = screen.getByRole("switch", { name: "WhatsApp sending" });
    expect(sw).toHaveAttribute("aria-checked", "false");
    expect(sw).toHaveAttribute("aria-disabled", "true");
  });
  it("field links its label and error for screen readers", () => {
    render(<Field label="Patient phone" error="Enter a valid mobile number." />);
    const input = screen.getByLabelText("Patient phone");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Enter a valid mobile number.");
  });
  it("loading button is disabled and busy", () => {
    render(<Button loading>Save</Button>);
    const b = screen.getByRole("button", { name: "Save" });
    expect(b).toBeDisabled();
    expect(b).toHaveAttribute("aria-busy", "true");
  });
  it("doctor illustration has an accessible label and mirrors for Urdu", () => {
    const { container } = render(<DoctorIllustration label="Doctor" flip />);
    expect(screen.getByRole("img", { name: "Doctor" })).toBeInTheDocument();
    expect(container.querySelector("g")?.getAttribute("transform")).toContain("scale(-1,1)");
  });
});
