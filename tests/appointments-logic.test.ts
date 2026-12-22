import { describe, it, expect } from "vitest";
import {
  addDays, allowedActions, countByStatus, groupSlots, isIsoDate, knownDoctors, patientQuery, quickFilter,
  REASON_CODE, REJECT_REASONS, CANCEL_REASONS, sortBySlot, weekDays, weekStart, newIdempotencyKey, type Appointment, type Slot,
} from "@/lib/appointments/logic";
import { APPOINTMENT_STATUSES } from "@/components/ui/StatusChip";
import en from "@/messages/en.json";
import ur from "@/messages/ur.json";

const past = "2020-01-01T04:00:00Z";
const future = "2999-01-01T04:00:00Z";
function appt(over: Partial<Appointment> = {}): Appointment {
  return {
    id: crypto.randomUUID(), status: "confirmed", doctor_id: "d1", doctor: "Dr. Demo A", department_id: "x", mode: "timed",
    slot_start: future, slot_end: future, slot_date: "2999-01-01", token_no: null, source: "staff",
    patient: { id: "p1", name_masked: "D*** S****", mr_number: "MR-DEMO-1002", is_provisional: false },
    approval_reasons: [], hold_expires_at: null, created_at: past, status_changed_at: past, replaces_id: null, ...over,
  };
}

describe("allowed actions (mirror of booking.py)", () => {
  it("pending: approve, reject, cancel, reschedule; no attendance", () => {
    expect(allowedActions(appt({ status: "pending_approval" }), ["receptionist"])).toEqual({
      approve: true, reject: true, cancelByPatient: true, cancelByHospital: false, reschedule: true, attendance: "no",
    });
  });
  it("confirmed: attendance only once the slot has started", () => {
    expect(allowedActions(appt({ slot_start: future }), ["receptionist"]).attendance).toBe("too_early");
    expect(allowedActions(appt({ slot_start: past }), ["receptionist"]).attendance).toBe("yes");
    const a = allowedActions(appt(), ["receptionist"]);
    expect([a.approve, a.reject, a.cancelByPatient, a.reschedule]).toEqual([false, false, true, true]);
  });
  it("hospital cancellation needs a supervisor (staff.py cancel)", () => {
    expect(allowedActions(appt(), ["receptionist"]).cancelByHospital).toBe(false);
    expect(allowedActions(appt(), ["supervisor"]).cancelByHospital).toBe(true);
    expect(allowedActions(appt(), ["admin"]).cancelByHospital).toBe(true);
  });
  it("closed and held bookings offer nothing", () => {
    for (const status of APPOINTMENT_STATUSES.filter((s) => !["pending_approval", "confirmed"].includes(s))) {
      expect(allowedActions(appt({ status, slot_start: past }), ["admin"]), status).toEqual({
        approve: false, reject: false, cancelByPatient: false, cancelByHospital: false, reschedule: false, attendance: "no",
      });
    }
  });
});

describe("dates", () => {
  it("validates ISO dates", () => {
    expect(isIsoDate("2026-12-16")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("16-12-2026")).toBe(false);
    expect(isIsoDate(null)).toBe(false);
    expect(isIsoDate("2026-12-16T00:00")).toBe(false);
  });
  it("moves days across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("weeks start on Monday", () => {
    expect(weekStart("2026-12-16")).toBe("2026-12-14"); // Wednesday
    expect(weekStart("2026-12-20")).toBe("2026-12-14"); // Sunday
    expect(weekStart("2026-12-14")).toBe("2026-12-14");
    expect(weekDays("2026-12-16")).toEqual(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]);
  });
});

describe("lists", () => {
  it("sorts by slot then token", () => {
    const r = sortBySlot([appt({ slot_start: "2026-01-01T05:00:00Z" }), appt({ slot_start: "2026-01-01T04:00:00Z", token_no: 2 }), appt({ slot_start: "2026-01-01T04:00:00Z", token_no: 1 })]);
    expect(r.map((a) => [a.slot_start.slice(11, 13), a.token_no])).toEqual([["04", 1], ["04", 2], ["05", null]]);
  });
  it("quick filter matches doctor, MR, masked name and token on rows already shown", () => {
    const rows = [appt({ doctor: "Dr. Demo Bilal", token_no: 7 }), appt({ doctor: "Dr. Demo Imran", patient: { id: "p", name_masked: "K***", mr_number: "MR-DEMO-1012", is_provisional: true } })];
    expect(quickFilter(rows, "bilal")).toHaveLength(1);
    expect(quickFilter(rows, "1012")).toHaveLength(1);
    expect(quickFilter(rows, "#7")).toHaveLength(1);
    expect(quickFilter(rows, "  ")).toHaveLength(2);
    expect(quickFilter(rows, "nobody")).toHaveLength(0);
  });
  it("counts by status group", () => {
    expect(countByStatus([appt(), appt({ status: "pending_approval" }), appt({ status: "completed" }), appt({ status: "no_show" }), appt({ status: "rejected" })]))
      .toEqual({ total: 5, confirmed: 1, pending: 1, done: 2, cancelled: 1 });
  });
  it("collects doctors only from data the backend returned", () => {
    expect(knownDoctors([appt({ doctor_id: "b", doctor: "Dr. B" }), appt({ doctor_id: "a", doctor: "Dr. A" })], undefined, [{ doctor_id: "b", doctor: "Dr. B" }]))
      .toEqual([{ id: "a", name: "Dr. A" }, { id: "b", name: "Dr. B" }]);
  });
  it("groups slots by date and doctor", () => {
    const s = (date: string, doctor_id: string, start: string): Slot => ({ doctor_id, doctor: doctor_id, mode: "timed", start, end: start, date, tokens_left: null, tokens_total: null, label: "" });
    const g = groupSlots([s("2026-12-18", "a", "1"), s("2026-12-17", "a", "2"), s("2026-12-17", "b", "3"), s("2026-12-17", "a", "4")]);
    expect(g.map((x) => x.date)).toEqual(["2026-12-17", "2026-12-18"]);
    expect(g[0].doctors.map((d) => [d.id, d.slots.length])).toEqual([["a", 2], ["b", 1]]);
  });
});

describe("patient search input", () => {
  it("sends mobiles as phone= and anything else as mr=", () => {
    expect(patientQuery("0300 1234567")).toEqual({ phone: "0300 1234567" });
    expect(patientQuery("+92-300-1234567")).toEqual({ phone: "+92-300-1234567" });
    expect(patientQuery("MR-DEMO-1002")).toEqual({ mr: "MR-DEMO-1002" });
    expect(patientQuery("   ")).toBeNull();
    expect(patientQuery("x".repeat(33))).toBeNull();
  });
});

describe("request values the backend accepts", () => {
  it("reason codes match the backend pattern", () => {
    for (const r of [...REJECT_REASONS, ...CANCEL_REASONS]) expect(REASON_CODE.test(r), r).toBe(true);
  });
  it("idempotency keys fit the backend's 64 characters and are unique", () => {
    const a = newIdempotencyKey(), b = newIdempotencyKey();
    expect(a.length).toBeLessThanOrEqual(64);
    expect(a).not.toBe(b);
  });
  it("every reason and approval reason has English and Urdu text", () => {
    for (const r of [...REJECT_REASONS, ...CANCEL_REASONS]) {
      expect((en.appt.reasons as Record<string, string>)[r]).toBeTruthy();
      expect((ur.appt.reasons as Record<string, string>)[r]).toBeTruthy();
    }
    for (const k of ["policy_requires_approval", "new_or_unverified_patient", "child_or_dependant", "same_day", "same_department_same_day"]) {
      expect((en.appt.approvalReasons as Record<string, string>)[k]).toBeTruthy();
      expect((ur.appt.approvalReasons as Record<string, string>)[k]).toBeTruthy();
    }
  });
  it("every booking error code the backend raises has a message", () => {
    const codes = ["duplicate_booking", "hold_expired", "idempotency_conflict", "invalid_request", "invalid_transition", "not_allowed",
      "not_found", "patient_required", "phone_limit", "rejected_by_database", "slot_taken", "slot_unavailable", "too_early"];
    for (const c of codes) {
      expect((en.errors as Record<string, string>)[c], c).toBeTruthy();
      expect((ur.errors as Record<string, string>)[c], c).toBeTruthy();
    }
  });
});
