import { describe, it, expect } from "vitest";
import {
  LIMITS, canEdit, weekdayOf, weekdayDate, hhmm, sortSchedules, sittingStarts, EMPTY_SCHEDULE, scheduleProblems, scheduleBody,
  pkt, leaveProblems, leaveBody, deptCodes, closureProblems, closureBody, sortClosures, doctorChoices, UUID_RE,
  type Schedule, type Closure,
} from "@/lib/doctors/logic";

const sch = (weekday: number, start_time: string, end_time = "13:00:00"): Schedule =>
  ({ id: `${weekday}-${start_time}`, doctor_id: "d", weekday, start_time, end_time, slot_minutes: 15, booking_mode: "timed", session_capacity: null, location: null } as Schedule);

describe("roles (backend: timetable = admin; leave, closures, sittings = supervisor)", () => {
  it("matches the backend role per action", () => {
    expect(canEdit(["receptionist"], "schedule")).toBe(false);
    expect(canEdit(["receptionist"], "leave")).toBe(false);
    expect(canEdit(["receptionist"], "closure")).toBe(false);
    expect(canEdit(["receptionist"], "sitting")).toBe(false);
    expect(canEdit(["supervisor"], "schedule")).toBe(false);
    expect(canEdit(["supervisor"], "leave")).toBe(true);
    expect(canEdit(["supervisor"], "closure")).toBe(true);
    expect(canEdit(["supervisor"], "sitting")).toBe(true);
    expect(canEdit(["admin"], "schedule")).toBe(true);
    expect(canEdit(["admin"], "sitting")).toBe(true);
  });
});

describe("weekdays and times", () => {
  it("uses Monday = 0 like the backend", () => {
    expect(weekdayOf("2026-12-21")).toBe(0); // Monday
    expect(weekdayOf("2026-12-25")).toBe(4); // Friday
    expect(weekdayOf("2026-12-27")).toBe(6); // Sunday
    for (let wd = 0; wd < 7; wd++) expect(weekdayOf(weekdayDate(wd))).toBe(wd);
  });
  it("shortens times and sorts rows by day then start", () => {
    expect(hhmm("09:30:00")).toBe("09:30");
    const s = sortSchedules([sch(2, "14:00:00"), sch(0, "09:00:00"), sch(2, "09:00:00")]);
    expect(s.map((r) => `${r.weekday} ${r.start_time}`)).toEqual(["0 09:00:00", "2 09:00:00", "2 14:00:00"]);
  });
  it("offers only the clinic starts on that date's weekday", () => {
    const rows = [sch(4, "14:00:00", "17:00:00"), sch(4, "09:00:00"), sch(4, "09:00:00"), sch(0, "10:00:00")];
    expect(sittingStarts(rows, "2026-12-25")).toEqual(["09:00:00", "14:00:00"]);
    expect(sittingStarts(rows, "2026-12-26")).toEqual([]);
    expect(sittingStarts(rows, "")).toEqual([]);
  });
});

describe("timetable form", () => {
  it("accepts the default and builds the backend body", () => {
    expect(scheduleProblems(EMPTY_SCHEDULE)).toEqual({});
    expect(scheduleBody({ ...EMPTY_SCHEDULE, weekday: "3", location: "  Room 2 " })).toEqual({
      weekday: 3, start_time: "09:00:00", end_time: "13:00:00", slot_minutes: 15, booking_mode: "timed", session_capacity: null, location: "Room 2",
    });
  });
  it("mirrors the backend limits", () => {
    expect(scheduleProblems({ ...EMPTY_SCHEDULE, end: "09:00" }).end).toBe("endAfterStart");
    expect(scheduleProblems({ ...EMPTY_SCHEDULE, start: "25:00" }).start).toBe("time");
    expect(scheduleProblems({ ...EMPTY_SCHEDULE, slot: String(LIMITS.slotMin - 1) }).slot).toBe("slot");
    expect(scheduleProblems({ ...EMPTY_SCHEDULE, slot: String(LIMITS.slotMax + 1) }).slot).toBe("slot");
    expect(scheduleProblems({ ...EMPTY_SCHEDULE, slot: "1.5" }).slot).toBe("slot");
    expect(scheduleProblems({ ...EMPTY_SCHEDULE, mode: "tokens" }).capacity).toBe("capacity");
    expect(scheduleProblems({ ...EMPTY_SCHEDULE, mode: "tokens", capacity: "501" }).capacity).toBe("capacity");
    expect(scheduleProblems({ ...EMPTY_SCHEDULE, mode: "tokens", capacity: "40" })).toEqual({});
    expect(scheduleProblems({ ...EMPTY_SCHEDULE, location: "x".repeat(201) }).location).toBe("location");
    expect(scheduleProblems({ ...EMPTY_SCHEDULE, weekday: "7" }).weekday).toBe("weekday");
  });
});

describe("leave form", () => {
  const ok = { fromDate: "2026-12-24", fromTime: "09:00", toDate: "2026-12-24", toTime: "13:00", reason: "", cancel: false };
  it("sends Pakistan time with its offset (the backend refuses times without a zone)", () => {
    expect(pkt("2026-12-24", "09:00")).toBe("2026-12-24T09:00:00+05:00");
    expect(leaveBody(ok)).toEqual({ starts_at: "2026-12-24T09:00:00+05:00", ends_at: "2026-12-24T13:00:00+05:00", reason: null, cancel_bookings: false });
    expect(leaveBody({ ...ok, cancel: true, reason: " away " })).toMatchObject({ reason: "away", cancel_bookings: true });
  });
  it("needs an end after the start and a short reason", () => {
    expect(leaveProblems(ok)).toEqual({});
    expect(leaveProblems({ ...ok, toTime: "09:00" }).toDate).toBe("endAfterStart");
    expect(leaveProblems({ ...ok, fromDate: "" }).fromDate).toBe("date");
    expect(leaveProblems({ ...ok, reason: "x".repeat(301) }).reason).toBe("reason");
  });
});

describe("closure form", () => {
  const ok = { from: "2026-12-25", to: "2026-12-25", nameEn: "Quaid Day", nameUr: "", depts: "", cancel: false };
  it("reads department codes (empty = whole hospital)", () => {
    expect(deptCodes("")).toEqual([]);
    expect(deptCodes("gen, ped  GEN")).toEqual(["GEN", "PED"]);
    expect(deptCodes("GEN; PED")).toBeNull();
    expect(deptCodes("X".repeat(33))).toBeNull();
  });
  it("checks dates, names and codes and builds the body", () => {
    expect(closureProblems(ok)).toEqual({});
    expect(closureProblems({ ...ok, to: "2026-12-24" }).to).toBe("endNotBeforeStart");
    expect(closureProblems({ ...ok, nameEn: " " }).nameEn).toBe("required");
    expect(closureProblems({ ...ok, nameUr: "ا".repeat(121) }).nameUr).toBe("name");
    expect(closureProblems({ ...ok, depts: "G/EN" }).depts).toBe("codes");
    expect(closureBody({ ...ok, depts: "gen", cancel: true })).toEqual({
      starts_on: "2026-12-25", ends_on: "2026-12-25", name_en: "Quaid Day", name_ur: null, department_codes: ["GEN"], cancel_bookings: true,
    });
  });
  it("lists upcoming closures first, then past ones", () => {
    const c = (id: string, s: string, e: string) => ({ id, starts_on: s, ends_on: e, name_en: id, name_ur: null, department_ids: [] } as unknown as Closure);
    const out = sortClosures([c("old", "2026-01-01", "2026-01-01"), c("later", "2027-01-01", "2027-01-02"), c("now", "2026-12-17", "2026-12-19"), c("older", "2025-01-01", "2025-01-01")], "2026-12-18");
    expect(out.map((x) => x.id)).toEqual(["now", "later", "old", "older"]);
  });
});

describe("doctor choices (no doctor list route)", () => {
  it("merges lists by id, skips blanks and sorts by name", () => {
    const out = doctorChoices([{ doctor_id: "b", doctor: "Dr. B" }, { doctor_id: "a", doctor: "Dr. A" }], undefined, [{ doctor_id: "b", doctor: "Dr. B" }, { doctor_id: "", doctor: "x" }]);
    expect(out).toEqual([{ id: "a", name: "Dr. A" }, { id: "b", name: "Dr. B" }]);
  });
  it("accepts only a UUID from the address bar", () => {
    expect(UUID_RE.test("7d0c7aed-78ad-4813-9913-df00ea7c4350")).toBe(true);
    expect(UUID_RE.test("../schedules")).toBe(false);
  });
});
