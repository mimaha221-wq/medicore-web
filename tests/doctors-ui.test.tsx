// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import en from "@/messages/en.json";
import ur from "@/messages/ur.json";
import { ScheduleCard } from "@/components/doctors/ScheduleCard";
import { LeaveCard } from "@/components/doctors/LeaveCard";
import { SittingCancelCard } from "@/components/doctors/SittingCancelCard";
import { ClosuresCard } from "@/components/doctors/ClosuresCard";
import type { Role } from "@/lib/shared/roles";

const DOC = "7d0c7aed-78ad-4813-9913-df00ea7c4350";
const FRI = { id: "s-fri", doctor_id: DOC, weekday: 4, start_time: "09:00:00", end_time: "13:00:00", slot_minutes: 15, booking_mode: "timed", session_capacity: null, location: "Room 1" };
let calls: { method: string; path: string; body: unknown }[] = [];
let closuresStatus = 201;
const fetchMock = vi.hoisted(() => { const f = vi.fn(); globalThis.fetch = f as unknown as typeof fetch; return f; });
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });

beforeEach(() => {
  calls = []; closuresStatus = 201;
  fetchMock.mockImplementation(async (req: Request) => {
    const path = new URL(req.url).pathname;
    const body = req.method === "GET" || req.method === "DELETE" ? null : JSON.parse(await req.clone().text());
    calls.push({ method: req.method, path, body });
    if (req.method === "GET" && path.endsWith("/schedules")) return json([FRI]);
    if (req.method === "GET" && path.endsWith("/unavailability")) return json([]);
    if (req.method === "GET" && path.endsWith("/closures")) return json([]);
    if (req.method === "POST" && path.endsWith("/schedules")) return json({ ...(body as object), id: "new", doctor_id: DOC }, 201);
    if (req.method === "POST" && path.endsWith("/unavailability")) return json({ id: "l1", doctor_id: DOC, starts_at: "2026-12-25T04:00:00Z", ends_at: "2026-12-25T08:00:00Z", affected: { count: 2, cancelled: 2, appointment_ids: [] } }, 201);
    if (req.method === "POST" && path.endsWith("/sittings/cancel")) return json({ id: "x", doctor_id: DOC, session_date: "2026-12-25", start_time: "09:00:00", end_time: "13:00:00", status: "cancelled", affected: { count: 2, cancelled: 0, appointment_ids: [] } }, 201);
    if (req.method === "POST" && path.endsWith("/closures")) return closuresStatus === 404 ? json({ detail: "department NOPE not found" }, 404) : json({ id: "c1", starts_on: "2026-12-25", ends_on: "2026-12-25", name_en: "Test", name_ur: null, department_ids: [], affected: { count: 0, cancelled: 0, appointment_ids: [] } }, 201);
    return json({ detail: "unexpected" }, 500);
  });
});
afterEach(() => fetchMock.mockReset());
const writes = () => calls.filter((c) => c.method !== "GET");

function wrap(node: ReactNode, locale: "en" | "ur" = "en") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : ur} timeZone="Asia/Karachi">{node}</NextIntlClientProvider>
    </QueryClientProvider>,
  );
}
const recep: Role[] = ["receptionist"], sup: Role[] = ["supervisor"], adm: Role[] = ["admin"];

describe("role gating (the backend still checks every role)", () => {
  it("receptionist: reads the timetable and leave, no change buttons, no sitting card", async () => {
    wrap(<><ScheduleCard doctorId={DOC} roles={recep} /><LeaveCard doctorId={DOC} roles={recep} /><SittingCancelCard doctorId={DOC} roles={recep} /><ClosuresCard roles={recep} /></>);
    expect(await screen.findByTestId("schedule-table")).toBeTruthy();
    expect(screen.getByText(en.doctors.schedule.adminOnly)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Add clinic hours|Add leave|Add closure|Remove/ })).toBeNull();
    expect(screen.queryByTestId("sitting-card")).toBeNull();
    expect(screen.getByText(en.doctors.closures.supervisorOnly)).toBeTruthy();
    expect(writes()).toEqual([]);
  });
  it("supervisor: leave, closures and sitting; timetable stays read only", async () => {
    wrap(<><ScheduleCard doctorId={DOC} roles={sup} /><LeaveCard doctorId={DOC} roles={sup} /><SittingCancelCard doctorId={DOC} roles={sup} /></>);
    expect(await screen.findByTestId("schedule-table")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add clinic hours" })).toBeNull();
    expect(screen.getByRole("button", { name: "Add leave" })).toBeTruthy();
    expect(screen.getByTestId("sitting-card")).toBeTruthy();
  });
});

describe("timetable form (admin)", () => {
  it("checks the form before sending, then posts the backend body", async () => {
    wrap(<ScheduleCard doctorId={DOC} roles={adm} />);
    fireEvent.click(await screen.findByRole("button", { name: "Add clinic hours" }));
    const form = screen.getByTestId("schedule-form");
    fireEvent.change(within(form).getByLabelText("Slot length (minutes)"), { target: { value: "200" } });
    fireEvent.click(within(form).getByRole("button", { name: "Add to timetable" }));
    expect(await within(form).findByText("Enter a whole number from 5 to 120.")).toBeTruthy();
    expect(writes()).toEqual([]);
    fireEvent.change(within(form).getByLabelText("Slot length (minutes)"), { target: { value: "20" } });
    fireEvent.change(within(form).getByLabelText("Day"), { target: { value: "2" } });
    fireEvent.click(within(form).getByRole("button", { name: "Add to timetable" }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]).toMatchObject({ method: "POST", body: { weekday: 2, start_time: "09:00:00", end_time: "13:00:00", slot_minutes: 20, booking_mode: "timed", session_capacity: null, location: null } });
  });
  it("removing a row asks first and sends one DELETE", async () => {
    wrap(<ScheduleCard doctorId={DOC} roles={adm} />);
    fireEvent.click(await screen.findByRole("button", { name: /Remove clinic hours/ }));
    const dlg = screen.getByRole("alertdialog");
    expect(writes()).toEqual([]);
    fireEvent.click(within(dlg).getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(writes()).toEqual([{ method: "DELETE", path: expect.stringContaining("/schedules/s-fri"), body: null }]));
  });
});

describe("cannot-be-undone steps need the date typed", () => {
  it("sitting cancel: wrong text sends nothing; the exact date sends one POST", async () => {
    wrap(<SittingCancelCard doctorId={DOC} roles={sup} />);
    const card = await screen.findByTestId("sitting-card");
    fireEvent.change(within(card).getByLabelText("Date"), { target: { value: "2026-12-25" } });
    await waitFor(() => expect((within(card).getByLabelText("Clinic start") as HTMLSelectElement).value).toBe("09:00:00"));
    fireEvent.click(within(card).getByTestId("sitting-cancel-bookings"));
    fireEvent.click(within(card).getByRole("button", { name: "Cancel this sitting" }));
    const dlg = screen.getByRole("alertdialog");
    expect(within(dlg).getByText(en.danger.cannotUndo)).toBeTruthy();
    fireEvent.change(within(dlg).getByTestId("danger-typed"), { target: { value: "2026-12-24" } });
    fireEvent.click(within(dlg).getByRole("button", { name: "Cancel this sitting" }));
    expect(await within(dlg).findByText(en.danger.mismatch)).toBeTruthy();
    expect(writes()).toEqual([]);
    fireEvent.change(within(dlg).getByTestId("danger-typed"), { target: { value: "2026-12-25" } });
    fireEvent.click(within(dlg).getByRole("button", { name: "Cancel this sitting" }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]).toMatchObject({ method: "POST", path: expect.stringContaining("/sittings/cancel"), body: { date: "2026-12-25", start_time: "09:00:00", cancel_bookings: true } });
    expect(await screen.findByTestId("sitting-result")).toBeTruthy();
  });
  it("sitting cancel: a day without clinic offers no start and cannot be sent", async () => {
    wrap(<SittingCancelCard doctorId={DOC} roles={sup} />);
    const card = await screen.findByTestId("sitting-card");
    fireEvent.change(within(card).getByLabelText("Date"), { target: { value: "2026-12-26" } });
    expect((within(card).getByRole("button", { name: "Cancel this sitting" }) as HTMLButtonElement).disabled).toBe(true);
  });
  it("leave without cancelling bookings needs no typed date; with it, the typed date is required", async () => {
    wrap(<LeaveCard doctorId={DOC} roles={sup} />);
    fireEvent.click(await screen.findByRole("button", { name: "Add leave" }));
    const form = screen.getByTestId("leave-form");
    fireEvent.change(within(form).getByLabelText("From date"), { target: { value: "2026-12-25" } });
    fireEvent.change(within(form).getByLabelText("From time"), { target: { value: "09:00" } });
    fireEvent.change(within(form).getByLabelText("To date"), { target: { value: "2026-12-25" } });
    fireEvent.change(within(form).getByLabelText("To time"), { target: { value: "13:00" } });
    fireEvent.click(within(form).getByTestId("leave-cancel-bookings"));
    fireEvent.click(within(form).getByRole("button", { name: "Add leave and cancel bookings" }));
    const dlg = screen.getByRole("alertdialog");
    fireEvent.click(within(dlg).getByRole("button", { name: "Add leave and cancel bookings" }));
    expect(await within(dlg).findByText(en.danger.mismatch)).toBeTruthy();
    expect(writes()).toEqual([]);
    fireEvent.change(within(dlg).getByTestId("danger-typed"), { target: { value: "2026-12-25" } });
    fireEvent.click(within(dlg).getByRole("button", { name: "Add leave and cancel bookings" }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body).toEqual({ starts_at: "2026-12-25T09:00:00+05:00", ends_at: "2026-12-25T13:00:00+05:00", reason: null, cancel_bookings: true });
    expect(await screen.findByTestId("leave-result")).toBeTruthy();
  });
  it("closure: an unknown department code shows a clear message and nothing is saved", async () => {
    closuresStatus = 404;
    wrap(<ClosuresCard roles={sup} />);
    fireEvent.click(await screen.findByRole("button", { name: "Add closure" }));
    const form = screen.getByTestId("closure-form");
    fireEvent.change(within(form).getByLabelText("From"), { target: { value: "2026-12-25" } });
    fireEvent.change(within(form).getByLabelText("To (inclusive)"), { target: { value: "2026-12-25" } });
    fireEvent.change(within(form).getByLabelText("Name in English"), { target: { value: "Test day" } });
    fireEvent.change(within(form).getByLabelText(/Department codes/), { target: { value: "nope" } });
    fireEvent.click(within(form).getByRole("button", { name: "Add closure" }));
    expect(await screen.findByText(en.doctors.closures.unknownDept)).toBeTruthy();
    expect(writes()[0].body).toMatchObject({ department_codes: ["NOPE"], cancel_bookings: false });
  });
});

describe("Urdu", () => {
  it("renders the timetable with Urdu labels", async () => {
    wrap(<ScheduleCard doctorId={DOC} roles={adm} />, "ur");
    expect(await screen.findByText(ur.doctors.schedule.title)).toBeTruthy();
    expect(screen.getByRole("button", { name: ur.doctors.schedule.add })).toBeTruthy();
  });
});
