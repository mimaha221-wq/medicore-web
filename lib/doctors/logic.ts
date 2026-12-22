import type { components } from "@/lib/api/schema";
import type { Role } from "@/lib/shared/roles";
import { hasRole } from "@/lib/shared/roles";

export type Schedule = components["schemas"]["ScheduleOut"];
export type Leave = components["schemas"]["LeaveOut"];
export type Closure = components["schemas"]["ClosureOut"];
export type Affected = components["schemas"]["Affected"];

// The backend's limits (medicore/api/staff.py ScheduleIn, LeaveIn, ClosureIn), mirrored so the
// form can say what is wrong before sending. The backend still checks every value.
export const LIMITS = { slotMin: 5, slotMax: 120, capacityMin: 1, capacityMax: 500, location: 200, reason: 300, closureName: 120, deptCode: 32 } as const;

// Who may change what (backend roles): timetable = admin; leave, closures, sittings = supervisor.
export function canEdit(roles: readonly Role[], what: "schedule" | "leave" | "closure" | "sitting"): boolean {
  return hasRole(roles, what === "schedule" ? "admin" : "supervisor");
}

export const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const; // 0 = Monday, as the backend
/** Weekday of a YYYY-MM-DD date with Monday = 0. */
export function weekdayOf(date: string): number {
  return (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
}
/** A known Monday, so weekday names come from Intl in the page language. */
export function weekdayDate(wd: number): string {
  return `2026-01-${String(5 + wd).padStart(2, "0")}`;
}
export function hhmm(t: string): string {
  return t.slice(0, 5);
}
export function sortSchedules(rows: readonly Schedule[]): Schedule[] {
  return [...rows].sort((a, b) => a.weekday - b.weekday || a.start_time.localeCompare(b.start_time));
}
/** Clinic start times on a date, from the doctor's weekly timetable (what the sitting-cancel route accepts). */
export function sittingStarts(rows: readonly Schedule[], date: string): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
  const wd = weekdayOf(date);
  return [...new Set(rows.filter((r) => r.weekday === wd).map((r) => r.start_time))].sort();
}

export type ScheduleForm = { weekday: string; start: string; end: string; slot: string; mode: "timed" | "tokens"; capacity: string; location: string };
export const EMPTY_SCHEDULE: ScheduleForm = { weekday: "0", start: "09:00", end: "13:00", slot: "15", mode: "timed", capacity: "", location: "" };
const isTime = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const whole = (v: string) => /^\d{1,4}$/.test(v.trim());

export function scheduleProblems(f: ScheduleForm): Partial<Record<keyof ScheduleForm, string>> {
  const p: Partial<Record<keyof ScheduleForm, string>> = {};
  if (!/^[0-6]$/.test(f.weekday)) p.weekday = "weekday";
  if (!isTime(f.start)) p.start = "time";
  if (!isTime(f.end)) p.end = "time";
  else if (isTime(f.start) && f.start >= f.end) p.end = "endAfterStart";
  if (!whole(f.slot) || +f.slot < LIMITS.slotMin || +f.slot > LIMITS.slotMax) p.slot = "slot";
  if (f.mode === "tokens" && (!whole(f.capacity) || +f.capacity < LIMITS.capacityMin || +f.capacity > LIMITS.capacityMax)) p.capacity = "capacity";
  if (f.mode === "timed" && f.capacity.trim() && (!whole(f.capacity) || +f.capacity < LIMITS.capacityMin || +f.capacity > LIMITS.capacityMax)) p.capacity = "capacity";
  if (f.location.length > LIMITS.location) p.location = "location";
  return p;
}
export function scheduleBody(f: ScheduleForm): components["schemas"]["ScheduleIn"] {
  return {
    weekday: +f.weekday, start_time: `${f.start}:00`, end_time: `${f.end}:00`, slot_minutes: +f.slot,
    booking_mode: f.mode, session_capacity: f.capacity.trim() ? +f.capacity : null, location: f.location.trim() || null,
  };
}

export type LeaveForm = { fromDate: string; fromTime: string; toDate: string; toTime: string; reason: string; cancel: boolean };
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
/** Pakistan time with its offset: the backend refuses times without a time zone. */
export function pkt(date: string, time: string): string {
  return `${date}T${time}:00+05:00`;
}
export function leaveProblems(f: LeaveForm): Partial<Record<keyof LeaveForm, string>> {
  const p: Partial<Record<keyof LeaveForm, string>> = {};
  if (!isDate(f.fromDate)) p.fromDate = "date";
  if (!isTime(f.fromTime)) p.fromTime = "time";
  if (!isDate(f.toDate)) p.toDate = "date";
  if (!isTime(f.toTime)) p.toTime = "time";
  if (!Object.keys(p).length && pkt(f.fromDate, f.fromTime) >= pkt(f.toDate, f.toTime)) p.toDate = "endAfterStart";
  if (f.reason.length > LIMITS.reason) p.reason = "reason";
  return p;
}
export function leaveBody(f: LeaveForm): components["schemas"]["LeaveIn"] {
  return { starts_at: pkt(f.fromDate, f.fromTime), ends_at: pkt(f.toDate, f.toTime), reason: f.reason.trim() || null, cancel_bookings: f.cancel };
}

export type ClosureForm = { from: string; to: string; nameEn: string; nameUr: string; depts: string; cancel: boolean };
/** Department codes typed as "GEN, PED" (empty = whole hospital). */
export function deptCodes(raw: string): string[] | null {
  const parts = raw.split(/[\s,]+/).map((s) => s.trim().toUpperCase()).filter(Boolean);
  if (parts.some((c) => !/^[A-Z0-9_]{1,32}$/.test(c))) return null;
  return [...new Set(parts)];
}
export function closureProblems(f: ClosureForm): Partial<Record<keyof ClosureForm, string>> {
  const p: Partial<Record<keyof ClosureForm, string>> = {};
  if (!isDate(f.from)) p.from = "date";
  if (!isDate(f.to)) p.to = "date";
  else if (isDate(f.from) && f.from > f.to) p.to = "endNotBeforeStart";
  if (!f.nameEn.trim()) p.nameEn = "required";
  else if (f.nameEn.length > LIMITS.closureName) p.nameEn = "name";
  if (f.nameUr.length > LIMITS.closureName) p.nameUr = "name";
  if (deptCodes(f.depts) === null) p.depts = "codes";
  return p;
}
export function closureBody(f: ClosureForm): components["schemas"]["ClosureIn"] {
  return { starts_on: f.from, ends_on: f.to, name_en: f.nameEn.trim(), name_ur: f.nameUr.trim() || null, department_codes: deptCodes(f.depts) ?? [], cancel_bookings: f.cancel };
}
/** Closures that have not ended yet first (soonest first), then past ones (latest first). */
export function sortClosures(rows: readonly Closure[], today: string): Closure[] {
  const up = rows.filter((c) => c.ends_on >= today).sort((a, b) => a.starts_on.localeCompare(b.starts_on));
  const past = rows.filter((c) => c.ends_on < today).sort((a, b) => b.starts_on.localeCompare(a.starts_on));
  return [...up, ...past];
}
/** Doctors the browser already knows about: from booking lists and availability slots (there is no doctor list route). */
export function doctorChoices(...lists: Array<ReadonlyArray<{ doctor_id: string; doctor: string }> | undefined>): { id: string; name: string }[] {
  const m = new Map<string, string>();
  for (const l of lists) for (const r of l ?? []) if (r.doctor_id && r.doctor) m.set(r.doctor_id, r.doctor);
  return [...m].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
}
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
