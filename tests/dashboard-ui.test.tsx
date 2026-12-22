// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within, fireEvent, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import en from "@/messages/en.json";
import ur from "@/messages/ur.json";
import { DashboardScreen } from "@/components/dashboard/DashboardScreen";
import { MonthCalendar } from "@/components/appointments/MonthCalendar";
import { pktDate, addDays, type Appointment } from "@/lib/appointments/logic";
import type { Role } from "@/lib/shared/roles";

const today = pktDate();
const recent = new Date(Date.now() - 5 * 60_000).toISOString();
function appt(over: Partial<Appointment> = {}): Appointment {
  return {
    id: crypto.randomUUID(), status: "confirmed", doctor_id: "d1", doctor: "Dr. Demo A", department_id: "x", mode: "timed",
    slot_start: `${today}T23:00:00Z`, slot_end: `${today}T23:15:00Z`, slot_date: today, token_no: null, source: "staff",
    patient: { id: "p1", name_masked: "D*** S****", mr_number: "MR-DEMO-1002", is_provisional: false },
    approval_reasons: [], hold_expires_at: null, created_at: recent, status_changed_at: recent, replaces_id: null, ...over,
  };
}
const TODAY_ROWS = [appt(), appt({ status: "pending_approval", source: "ai_agent", doctor_id: "d2", doctor: "Dr. Demo B" }), appt({ status: "cancelled_by_patient" })];
const QUEUE = [TODAY_ROWS[1], appt({ status: "pending_approval", slot_date: addDays(today, 3), slot_start: `${addDays(today, 3)}T05:00:00Z` })];
const HANDOFFS = [{ ticket_id: "t1", conversation_id: "c1", reason: "emergency_words", priority: "urgent", status: "open", language: "en", channel: "whatsapp",
  claimed_by: null, claimed_at: null, created_at: recent, waiting_minutes: 5, window_open: true, window_ends_at: null, timeout_message_queued: false }];
const UNSENT = [{ id: "u1", conversation_id: null, status: "failed", reason: "meta_undeliverable", purpose: "reply", detail: null, kind: "text", appointment_id: null,
  template_id: null, provider_error_code: null, wording_key: null, language: "en", attempts: 1, created_at: recent, last_attempt_at: null, acknowledged: false, acknowledged_by: null },
  { id: "u2", conversation_id: null, status: "failed", reason: "meta_undeliverable", purpose: "reply", detail: null, kind: "text", appointment_id: null,
  template_id: null, provider_error_code: null, wording_key: null, language: "en", attempts: 1, created_at: recent, last_attempt_at: null, acknowledged: true, acknowledged_by: "x" }];
const SWITCH = { enabled: false, global_enabled: false, ready: false, missing: [], changed_by: null, changed_at: null, reason: null };

let paths: { method: string; path: string; date: string | null }[] = [];
let failAppointments = false;
const fetchMock = vi.hoisted(() => { const f = vi.fn(); globalThis.fetch = f as unknown as typeof fetch; return f; });
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });

beforeEach(() => {
  paths = []; failAppointments = false;
  fetchMock.mockImplementation(async (req: Request) => {
    const u = new URL(req.url);
    const p = u.pathname.replace("/api/bff", "");
    paths.push({ method: req.method, path: p, date: u.searchParams.get("date") });
    if (p === "/appointments") {
      if (failAppointments) return json({ detail: "boom" }, 503);
      return json(u.searchParams.get("date") === today ? TODAY_ROWS : []);
    }
    if (p === "/appointments/queue") return json(QUEUE);
    if (p === "/whatsapp/handoffs") return json(HANDOFFS);
    if (p === "/whatsapp/unsent") return json(UNSENT);
    if (p === "/whatsapp/alerts") return json([]);
    if (p === "/whatsapp/sending" || p === "/whatsapp/reminders") return json(SWITCH);
    if (p === "/closures") return json([]);
    if (p === "/booking-policies") return json([]);
    return json({ detail: "not found" }, 404);
  });
});
afterEach(() => fetchMock.mockReset());

function wrap(roles: Role[], locale: "en" | "ur" = "en") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : ur} timeZone="Asia/Karachi">
        <DashboardScreen roles={roles} />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}
const value = async (id: string) => { const el = await screen.findByTestId(id); await waitFor(() => expect(el.querySelector("[data-value]")).not.toBeNull()); return el.querySelector("[data-value]")!.textContent; };

describe("dashboard", () => {
  it("supervisor: numbers come from the backend lists; only GET list reads, no audited detail reads", async () => {
    wrap(["supervisor"]);
    expect(await value("kpi-today")).toBe("3");
    expect(await value("kpi-queue")).toBe("2");
    expect(await value("kpi-handovers")).toBe("1");
    expect(await value("kpi-unsent")).toBe("1"); // acknowledged rows are not counted
    const sched = await screen.findByTestId("today-schedule");
    expect(within(sched).getAllByRole("listitem")).toHaveLength(2); // cancelled left out
    const sys = screen.getByTestId("system-summary");
    await waitFor(() => expect(within(sys).getAllByText("Off")).toHaveLength(2));
    await waitFor(() => expect(within(sys).getByText(en.home.system.connected)).toBeInTheDocument());
    // seven day calls (today + 6) — the same one-date-at-a-time list route as F1
    await waitFor(() => expect(new Set(paths.filter((p) => p.path === "/appointments").map((p) => p.date)).size).toBe(7));
    expect(paths.every((p) => p.method === "GET")).toBe(true);
    expect(paths.some((p) => /^\/appointments\/[0-9a-f-]{36}$/.test(p.path) || /^\/whatsapp\/handoffs\/.+/.test(p.path) || p.path.startsWith("/patients"))).toBe(false);
    expect(paths.some((p) => p.path === "/whatsapp/alerts")).toBe(true);
  });

  it("receptionist: does not ask for supervisor-only data and says so", async () => {
    wrap(["receptionist"]);
    expect(await value("kpi-today")).toBe("3");
    expect(screen.getByText(en.home.system.supervisorOnly)).toBeInTheDocument();
    await waitFor(() => expect(paths.some((p) => p.path === "/whatsapp/unsent")).toBe(true));
    for (const p of ["/whatsapp/alerts", "/whatsapp/sending", "/whatsapp/reminders"]) expect(paths.some((x) => x.path === p)).toBe(false);
    expect(screen.getByText(en.home.activity.noteRec)).toBeInTheDocument();
  });

  it("activity filter shows one kind at a time", async () => {
    wrap(["supervisor"]);
    const feed = await screen.findByTestId("activity");
    await waitFor(() => expect(feed.querySelectorAll("li[data-kind=handover]").length).toBe(1));
    fireEvent.click(screen.getByRole("radio", { name: en.home.activity.kinds.handover }));
    const items = screen.getByTestId("activity").querySelectorAll("li");
    expect([...items].every((li) => li.getAttribute("data-kind") === "handover")).toBe(true);
    expect(screen.getByRole("radio", { name: en.home.activity.kinds.handover })).toHaveAttribute("aria-checked", "true");
    // links go to list screens only
    expect(items[0].querySelector("a")!.getAttribute("href")).toBe("/en/handovers");
  });

  it("shows an error state with retry when bookings cannot be loaded", async () => {
    failAppointments = true;
    wrap(["receptionist"]);
    expect(await screen.findByText(en.home.partialError)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: en.errors.retry }).length).toBeGreaterThan(0);
  });

  it("renders in Urdu", async () => {
    wrap(["receptionist"], "ur");
    expect(await screen.findByText(ur.home.schedule.title)).toBeInTheDocument();
    expect(screen.getByText(ur.home.kpi.today)).toBeInTheDocument();
  });
});

describe("month calendar", () => {
  it("shows counts, closures and opens a day", () => {
    const onPick = vi.fn();
    const rows = [appt({ slot_date: "2026-12-21" }), appt({ status: "pending_approval" }), appt({ status: "cancelled_by_hospital" })];
    render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="Asia/Karachi">
        <MonthCalendar month="2026-12-01" data={{ "2026-12-21": rows }} loading={{ "2026-12-02": true }} error={{ "2026-12-03": true }}
          closures={[{ id: "c", starts_on: "2026-12-25", ends_on: "2026-12-25", name_en: "Quaid-e-Azam Day", name_ur: null, department_ids: [] }]} onPickDay={onPick} />
      </NextIntlClientProvider>,
    );
    const cal = screen.getByTestId("month-calendar");
    expect(cal.querySelectorAll("button[data-day]")).toHaveLength(31);
    const d21 = cal.querySelector('button[data-day="2026-12-21"]')!;
    expect(d21.getAttribute("data-total")).toBe("3");
    expect(d21.textContent).toContain("1 confirmed");
    expect(d21.textContent).toContain("1 pending");
    expect(d21.textContent).toContain("1 cancelled");
    expect(cal.querySelector('button[data-day="2026-12-25"] .sr-only')!.textContent).toContain("Hospital closed: Quaid-e-Azam Day");
    expect(cal.querySelector('button[data-day="2026-12-03"] .sr-only')!.textContent).toContain("could not load");
    fireEvent.click(d21);
    expect(onPick).toHaveBeenCalledWith("2026-12-21");
  });
});
