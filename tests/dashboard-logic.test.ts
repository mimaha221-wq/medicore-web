import { describe, it, expect } from "vitest";
import {
  ACTIVITY_DAYS, activityHref, addMonths, buildActivity, byDoctor, closuresOn, daysInMonth, filterActivity, monthGrid, monthStart,
  nextDays, openHandoverCounts, sourceCounts, todaySchedule, type AlertRow, type Closure, type Unsent,
} from "@/lib/dashboard/logic";
import type { Appointment } from "@/lib/appointments/logic";
import type { Ticket } from "@/lib/handovers/logic";
import type { Reminders, Sending } from "@/lib/whatsapp/logic";

const NOW = new Date("2026-12-17T10:00:00Z");
const ago = (min: number) => new Date(NOW.getTime() - min * 60_000).toISOString();
function appt(over: Partial<Appointment> = {}): Appointment {
  return {
    id: crypto.randomUUID(), status: "confirmed", doctor_id: "d1", doctor: "Dr. Demo A", department_id: "x", mode: "timed",
    slot_start: "2026-12-17T05:00:00Z", slot_end: "2026-12-17T05:15:00Z", slot_date: "2026-12-17", token_no: null, source: "staff",
    patient: { id: "p1", name_masked: "D*** S****", mr_number: "MR-DEMO-1002", is_provisional: false },
    approval_reasons: [], hold_expires_at: null, created_at: ago(60), status_changed_at: ago(60), replaces_id: null, ...over,
  };
}
function ticket(over: Partial<Ticket> = {}): Ticket {
  return {
    ticket_id: crypto.randomUUID(), conversation_id: crypto.randomUUID(), reason: "assistant_unsure", priority: "normal", status: "open",
    language: "en", channel: "whatsapp", claimed_by: null, claimed_at: null, created_at: ago(30), waiting_minutes: 30,
    window_open: true, window_ends_at: null, timeout_message_queued: false, ...over,
  } as Ticket;
}
const unsent = (over: Partial<Unsent> = {}): Unsent => ({
  id: crypto.randomUUID(), conversation_id: null, status: "failed", reason: "meta_undeliverable", purpose: "reply", detail: null, kind: "text",
  appointment_id: null, template_id: null, provider_error_code: null, wording_key: null, language: "en", attempts: 1,
  created_at: ago(20), last_attempt_at: null, acknowledged: false, acknowledged_by: null, ...over,
} as Unsent);
const alert = (over: Partial<AlertRow> = {}): AlertRow => ({
  id: crypto.randomUUID(), reason: "unknown_number", phone_number_id: "100", occurrences: 3, first_seen_at: ago(90), last_seen_at: ago(5),
  raised: true, acknowledged: false, ...over,
} as AlertRow);

describe("dates", () => {
  it("nextDays counts forward, across a year end", () => {
    expect(nextDays("2026-12-29", 5)).toEqual(["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  });
  it("month start, add months across years, days in month (leap year too)", () => {
    expect(monthStart("2026-12-17")).toBe("2026-12-01");
    expect(addMonths("2026-12-17", 1)).toBe("2027-01-01");
    expect(addMonths("2026-01-31", -1)).toBe("2025-12-01");
    expect(daysInMonth("2026-02-10")).toHaveLength(28);
    expect(daysInMonth("2028-02-10")).toHaveLength(29);
    expect(daysInMonth("2026-12-01").at(-1)).toBe("2026-12-31");
  });
  it("month grid: Monday-first whole weeks, padding marked not in month", () => {
    const g = monthGrid("2026-12-05"); // 1 Dec 2026 is a Tuesday
    expect(g.every((w) => w.length === 7)).toBe(true);
    expect(g[0][0]).toEqual({ date: "2026-11-30", inMonth: false });
    expect(g[0][1]).toEqual({ date: "2026-12-01", inMonth: true });
    expect(g.at(-1)!.at(-1)).toEqual({ date: "2027-01-03", inMonth: false });
    expect(g.flat().filter((d) => d.inMonth)).toHaveLength(31);
    const feb = monthGrid("2027-02-01"); // starts on a Monday, ends on a Sunday: no padding
    expect(feb).toHaveLength(4);
    expect(feb.flat().every((d) => d.inMonth)).toBe(true);
  });
  it("closures cover their start and end dates", () => {
    const c = [{ id: "c", starts_on: "2026-12-25", ends_on: "2026-12-26", name_en: "Holiday", name_ur: null, department_ids: [] }] as Closure[];
    expect(closuresOn("2026-12-24", c)).toHaveLength(0);
    expect(closuresOn("2026-12-25", c)).toHaveLength(1);
    expect(closuresOn("2026-12-26", c)).toHaveLength(1);
    expect(closuresOn("2026-12-27", undefined)).toHaveLength(0);
  });
});

describe("day summaries", () => {
  it("today's schedule leaves out cancelled, rejected and expired, sorted, with the next one", () => {
    const early = appt({ slot_start: "2026-12-17T04:00:00Z", slot_end: "2026-12-17T04:15:00Z" });
    const later = appt({ slot_start: "2026-12-17T11:00:00Z", slot_end: "2026-12-17T11:15:00Z", status: "pending_approval" });
    const gone = ["cancelled_by_patient", "cancelled_by_hospital", "rejected", "expired"].map((s) => appt({ status: s as Appointment["status"] }));
    const s = todaySchedule([later, ...gone, early], NOW);
    expect(s.active.map((a) => a.id)).toEqual([early.id, later.id]);
    expect(s.next?.id).toBe(later.id);
    expect(todaySchedule(undefined, NOW)).toEqual({ active: [], next: null });
  });
  it("completed and no-show are never the next booking", () => {
    const done = appt({ status: "completed", slot_end: "2026-12-17T11:00:00Z" });
    expect(todaySchedule([done], NOW).next).toBeNull();
  });
  it("counts by source and by doctor (active bookings only)", () => {
    const rows = [appt({ source: "ai_agent" }), appt({ source: "walk_in" }), appt({ source: "walk_in", doctor_id: "d2", doctor: "Dr. Demo B" }),
      appt({ doctor_id: "d2", doctor: "Dr. Demo B" }), appt({ doctor_id: "d2", doctor: "Dr. Demo B", status: "rejected" })];
    expect(sourceCounts(rows)).toEqual({ ai_agent: 1, staff: 2, walk_in: 2 });
    expect(sourceCounts(rows.slice(0, 4))).toEqual({ ai_agent: 1, staff: 1, walk_in: 2 });
    expect(byDoctor(rows)).toEqual([{ doctor: "Dr. Demo A", count: 2 }, { doctor: "Dr. Demo B", count: 2 }]);
  });
  it("open handover counts", () => {
    expect(openHandoverCounts([ticket({ priority: "urgent" }), ticket({ status: "claimed" }), ticket()])).toEqual({ total: 3, urgent: 1, waiting: 2 });
    expect(openHandoverCounts(undefined)).toEqual({ total: 0, urgent: 0, waiting: 0 });
  });
});

describe("activity feed", () => {
  it("merges sources newest first and removes duplicate bookings (queue + day list)", () => {
    const pending = appt({ status: "pending_approval", status_changed_at: ago(10) });
    const conf = appt({ status_changed_at: ago(40) });
    const t = ticket({ created_at: ago(30), claimed_at: ago(25), claimed_by: "dev-rec-1", status: "claimed" });
    const items = buildActivity({ queue: [pending], appointments: [[pending, conf], undefined], handovers: [t], unsent: [unsent({ created_at: ago(15) })] }, NOW);
    expect(items.map((i) => i.event)).toEqual(["pending_approval", "message_failed", "handover_claimed", "handover_opened", "confirmed"]);
    expect(items.filter((i) => i.kind === "booking")).toHaveLength(2);
    expect(items[0].href).toBe("queue");
    expect(items.at(-1)!.href).toBe("appointments");
  });
  it("skips held bookings, acknowledged rows and anything older than the window", () => {
    const old = ago(ACTIVITY_DAYS * 24 * 60 + 5);
    const items = buildActivity({
      appointments: [[appt({ status: "held", status_changed_at: ago(1) }), appt({ status_changed_at: old })]],
      handovers: [ticket({ created_at: old })],
      unsent: [unsent({ acknowledged: true }), unsent({ created_at: old })],
      alerts: [alert({ acknowledged: true }), alert({ last_seen_at: old })],
    }, NOW);
    expect(items).toEqual([]);
  });
  it("adds alerts and the last switch changes (supervisor data) with who changed them", () => {
    const sending = { enabled: false, changed_at: ago(3), changed_by: "dev-admin-1", reason: "pilot_pause" } as Sending;
    const reminders = { enabled: false, changed_at: null, changed_by: null, reason: null } as unknown as Reminders;
    const items = buildActivity({ alerts: [alert()], sending, reminders }, NOW);
    expect(items.map((i) => [i.kind, i.event])).toEqual([["switch", "sending_off"], ["alert", "alert"]]);
    expect(items[0].detail?.staff).toBe("dev-admin-1");
  });
  it("filters: WhatsApp includes messages, alerts and switches", () => {
    const items = buildActivity({
      appointments: [[appt({ status_changed_at: ago(1) })]], handovers: [ticket()], unsent: [unsent()], alerts: [alert()],
      sending: { enabled: true, changed_at: ago(2), changed_by: "x", reason: null } as Sending,
    }, NOW);
    expect(filterActivity(items, "all")).toHaveLength(5);
    expect(filterActivity(items, "booking").map((i) => i.kind)).toEqual(["booking"]);
    expect(filterActivity(items, "handover").map((i) => i.kind)).toEqual(["handover"]);
    expect(new Set(filterActivity(items, "message").map((i) => i.kind))).toEqual(new Set(["message", "alert", "switch"]));
  });
  it("links go to list screens only, never to an audited detail page", () => {
    expect(activityHref("en", { href: "queue" })).toBe("/en/appointments?view=queue");
    // 19:30 UTC on 17 Dec is 00:30 on 18 Dec in Pakistan
    expect(activityHref("ur", { href: "appointments", detail: { slot: "2026-12-17T19:30:00Z" } })).toBe("/ur/appointments?date=2026-12-18");
    expect(activityHref("en", { href: "appointments" })).toBe("/en/appointments");
    expect(activityHref("en", { href: "handovers" })).toBe("/en/handovers");
    expect(activityHref("en", { href: "whatsapp-unsent" })).toBe("/en/whatsapp?tab=unsent");
    expect(activityHref("en", { href: "whatsapp-alerts" })).toBe("/en/whatsapp?tab=alerts");
    expect(activityHref("en", { href: "whatsapp-overview" })).toBe("/en/whatsapp?tab=overview");
  });
});
