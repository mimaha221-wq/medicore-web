// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import en from "@/messages/en.json";
import { PatientSearch } from "@/components/appointments/PatientSearch";
import { PatientRecord } from "@/components/patients/PatientRecord";

const P = { id: "11111111-1111-4111-8111-111111111111", name_masked: "D*** S***", mr_number: "MR-DEMO-1002", birth_year: 1988, has_guardian: false, is_provisional: false, preferred_language: "ur-Latn" as const };
const DETAIL = { id: P.id, full_name: "Demo Sadia Ali", phone: "+923000000101", cnic_masked: "00000-*******-2", date_of_birth: "1988-06-15", guardian_name: null, mr_number: P.mr_number, is_provisional: false, preferred_language: "ur-Latn" as const };
let calls: { method: string; path: string; search: string }[] = [];
const fetchMock = vi.hoisted(() => { const f = vi.fn(); globalThis.fetch = f as unknown as typeof fetch; return f; });
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });

beforeEach(() => {
  calls = [];
  fetchMock.mockImplementation(async (req: Request) => {
    const u = new URL(req.url);
    calls.push({ method: req.method, path: u.pathname, search: u.search });
    if (u.pathname.endsWith("/patients")) return json([P]);
    if (u.pathname.endsWith(`/patients/${P.id}`)) return json(DETAIL);
    if (u.pathname.endsWith("/appointments")) return json([]);
    return json({ detail: "unexpected" }, 500);
  });
});
afterEach(() => fetchMock.mockReset());
const searches = () => calls.filter((c) => c.path.endsWith("/patients"));
const reads = () => calls.filter((c) => c.path.endsWith(`/patients/${P.id}`));

function wrap(node: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <NextIntlClientProvider locale="en" messages={en} timeZone="Asia/Karachi">{node}</NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe("patient search (each search is audited)", () => {
  it("typing sends nothing; one search per press", async () => {
    wrap(<PatientSearch onPick={() => {}} pickLabel="Open record" />);
    const box = screen.getByLabelText(/Mobile number or MR number/);
    fireEvent.change(box, { target: { value: "MR-DEMO-1002" } });
    fireEvent.change(box, { target: { value: "MR-DEMO-10022" } });
    fireEvent.change(box, { target: { value: "MR-DEMO-1002" } });
    expect(calls).toEqual([]);
    fireEvent.submit(box.closest("form")!);
    expect(await screen.findByText("MR-DEMO-1002", { exact: false })).toBeTruthy();
    expect(searches()).toHaveLength(1);
    expect(searches()[0].search).toBe("?mr=MR-DEMO-1002");
  });
  it("empty text is never sent", async () => {
    wrap(<PatientSearch onPick={() => {}} pickLabel="Open record" />);
    const box = screen.getByLabelText(/Mobile number or MR number/);
    fireEvent.change(box, { target: { value: "   " } });
    fireEvent.submit(box.closest("form")!);
    await waitFor(() => expect(box.getAttribute("aria-invalid")).toBe("true"));
    expect(calls).toEqual([]);
  });
  it("text from the top bar runs exactly one search", async () => {
    wrap(<PatientSearch onPick={() => {}} pickLabel="Open record" initial="MR-DEMO-1002" />);
    await screen.findByRole("button", { name: "Open record" });
    await new Promise((r) => setTimeout(r, 50));
    expect(searches()).toHaveLength(1);
  });
});

describe("patient record (opening it is audited)", () => {
  it("is not read while closed", async () => {
    wrap(<PatientRecord patient={null} roles={["receptionist"]} onClose={() => {}} onDoctors={() => {}} />);
    await new Promise((r) => setTimeout(r, 50));
    expect(calls).toEqual([]);
  });
  it("opening reads it once, plus the bookings list (no booking detail reads)", async () => {
    wrap(<PatientRecord patient={P} roles={["receptionist"]} onClose={() => {}} onDoctors={() => {}} />);
    expect(await screen.findByText("Demo Sadia Ali")).toBeTruthy();
    expect(screen.getByText(/38 years/)).toBeTruthy();
    expect(reads()).toHaveLength(1);
    const other = calls.filter((c) => !c.path.endsWith(`/patients/${P.id}`));
    expect(other.every((c) => c.path.endsWith("/appointments") && c.search.includes(`patient_id=${P.id}`))).toBe(true);
  });
});
