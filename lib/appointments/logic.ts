// Pure rules for the Appointments screen. They mirror the backend's booking
// state machine (medicore/services/booking.py ALLOWED, approve/reject/cancel/
// reschedule/record_attendance) and roles (medicore/api/staff.py) so the UI
// only offers what the backend allows. The backend still decides every call.
import type { components } from "@/lib/api/schema";
import { hasRole, type Role } from "@/lib/shared/roles";
import { TIME_ZONE } from "@/i18n/routing";

export type Appointment = components["schemas"]["AppointmentOut"];
export type AppointmentDetail = components["schemas"]["AppointmentDetail"];
export type Slot = components["schemas"]["SlotOut"];
export type PatientItem = components["schemas"]["PatientListItem"];
export type Status = components["schemas"]["AppointmentStatus"];

// Reason codes: the backend accepts any short code ^[a-z][a-z0-9_]{1,31}$.
// These are the examples it documents, plus "other".
export const REJECT_REASONS = ["doctor_full", "wrong_department", "duplicate", "other"] as const;
export const CANCEL_REASONS = ["patient_request", "doctor_unavailable", "other"] as const;
export const REASON_CODE = /^[a-z][a-z0-9_]{1,31}$/;
export const NOTE_MAX = 500;

export const APPROVAL_REASONS = [
  "policy_requires_approval", "new_or_unverified_patient", "child_or_dependant", "same_day", "same_department_same_day",
] as const;

export type Actions = {
  approve: boolean;
  reject: boolean;
  cancelByPatient: boolean;
  cancelByHospital: boolean; // supervisor and above (staff.py cancel)
  reschedule: boolean;
  attendance: "yes" | "too_early" | "no";
};

export function allowedActions(a: Pick<Appointment, "status" | "slot_start">, roles: readonly Role[], now: Date = new Date()): Actions {
  const pending = a.status === "pending_approval";
  const confirmed = a.status === "confirmed";
  const cancellable = pending || confirmed;
  return {
    approve: pending,
    reject: pending,
    cancelByPatient: cancellable,
    cancelByHospital: cancellable && hasRole(roles, "supervisor"),
    reschedule: cancellable,
    attendance: !confirmed ? "no" : now.getTime() >= new Date(a.slot_start).getTime() ? "yes" : "too_early",
  };
}

// ---- dates (all in Pakistan time, as YYYY-MM-DD strings)
export function pktDate(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
export function isIsoDate(s: string | null | undefined): s is string {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
// Monday of the week that holds this date.
export function weekStart(iso: string): string {
  const day = new Date(`${iso}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(iso, -((day + 6) % 7));
}
export function weekDays(iso: string): string[] {
  const start = weekStart(iso);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

// ---- list helpers
export function sortBySlot<T extends Pick<Appointment, "slot_start" | "token_no">>(rows: T[]): T[] {
  return [...rows].sort((a, b) => a.slot_start.localeCompare(b.slot_start) || (a.token_no ?? 0) - (b.token_no ?? 0));
}

// Narrows rows already on screen (no extra backend call, nothing new revealed).
export function quickFilter<T extends Appointment>(rows: T[], text: string): T[] {
  const q = text.trim().toLowerCase();
  if (!q) return rows;
  return rows.filter((r) =>
    [r.doctor, r.patient?.mr_number, r.patient?.name_masked, r.token_no != null ? `#${r.token_no}` : null, r.token_no?.toString()]
      .some((v) => v != null && v.toLowerCase().includes(q)));
}

export function countByStatus(rows: Appointment[]) {
  const c = { total: rows.length, confirmed: 0, pending: 0, done: 0, cancelled: 0 };
  for (const r of rows) {
    if (r.status === "confirmed") c.confirmed++;
    else if (r.status === "pending_approval" || r.status === "held") c.pending++;
    else if (r.status === "completed" || r.status === "no_show") c.done++;
    else c.cancelled++;
  }
  return c;
}

// Doctors the screen can offer, from data the backend already returned
// (there is no doctor list route): appointments and availability slots.
export function knownDoctors(...lists: Array<ReadonlyArray<{ doctor_id: string; doctor: string }> | undefined>) {
  const m = new Map<string, string>();
  for (const l of lists) for (const r of l ?? []) if (r.doctor) m.set(r.doctor_id, r.doctor);
  return [...m].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
}

export function groupSlots(slots: Slot[]) {
  const byDate = new Map<string, Map<string, { doctor: string; slots: Slot[] }>>();
  for (const s of slots) {
    const d = byDate.get(s.date) ?? new Map();
    const g = d.get(s.doctor_id) ?? { doctor: s.doctor, slots: [] };
    g.slots.push(s);
    d.set(s.doctor_id, g);
    byDate.set(s.date, d);
  }
  return [...byDate].sort(([a], [b]) => a.localeCompare(b))
    .map(([date, docs]) => ({ date, doctors: [...docs].map(([id, g]) => ({ id, ...g })) }));
}

// Patient search input: the backend takes a Pakistani mobile (phone=) or an MR number (mr=).
export function patientQuery(raw: string): { phone: string } | { mr: string } | null {
  const v = raw.trim();
  if (!v || v.length > 32) return null;
  const digits = v.replace(/[\s()+-]/g, "");
  if (/^\d{10,13}$/.test(digits)) return { phone: v };
  return { mr: v };
}

export function newIdempotencyKey(): string {
  return `desk-${crypto.randomUUID()}`; // max 64 chars on the backend
}

export function timeLabel(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale === "ur" ? "ur-PK-u-nu-latn" : "en-GB",
    { timeZone: TIME_ZONE, hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(iso));
}
export function dateLabel(iso: string, locale: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }): string {
  return new Intl.DateTimeFormat(locale === "ur" ? "ur-PK-u-nu-latn" : "en-GB", { timeZone: "UTC", ...opts }).format(new Date(`${iso}T00:00:00Z`));
}
export function dateTimeLabel(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale === "ur" ? "ur-PK-u-nu-latn" : "en-GB",
    { timeZone: TIME_ZONE, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}
