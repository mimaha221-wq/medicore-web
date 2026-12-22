import type { components } from "@/lib/api/schema";
import { addDays, countByStatus, sortBySlot, type Appointment } from "@/lib/appointments/logic";
import type { Ticket } from "@/lib/handovers/logic";
import type { Reminders, Sending } from "@/lib/whatsapp/logic";

export type Closure = components["schemas"]["ClosureOut"];
export type Unsent = components["schemas"]["UnsentOut"];
export type AlertRow = components["schemas"]["AlertOut"];

// ---- dates (YYYY-MM-DD strings in Pakistan time, like F1)
export function nextDays(from: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(from, i));
}
export function monthStart(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}
export function addMonths(iso: string, n: number): string {
  const [y, m] = iso.slice(0, 7).split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 10);
}
export function daysInMonth(iso: string): string[] {
  const start = monthStart(iso);
  const next = addMonths(start, 1);
  const out: string[] = [];
  for (let d = start; d < next; d = addDays(d, 1)) out.push(d);
  return out;
}
/** Calendar grid for a month: whole weeks from Monday to Sunday; inMonth=false for padding days. */
export function monthGrid(iso: string): { date: string; inMonth: boolean }[][] {
  const days = daysInMonth(iso);
  const first = days[0], last = days[days.length - 1];
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  const trail = 6 - ((new Date(`${last}T00:00:00Z`).getUTCDay() + 6) % 7);
  const all = [...nextDays(addDays(first, -lead), lead), ...days, ...nextDays(addDays(last, 1), trail)];
  const set = new Set(days);
  const weeks: { date: string; inMonth: boolean }[][] = [];
  for (let i = 0; i < all.length; i += 7) weeks.push(all.slice(i, i + 7).map((date) => ({ date, inMonth: set.has(date) })));
  return weeks;
}
export function closuresOn(date: string, closures: readonly Closure[] | undefined): Closure[] {
  return (closures ?? []).filter((c) => c.starts_on <= date && date <= c.ends_on);
}

// ---- day summaries
export type DayCount = ReturnType<typeof countByStatus>;
export function dayCounts(rows: Appointment[] | undefined): DayCount | null {
  return rows ? countByStatus(rows) : null;
}
export function sourceCounts(rows: readonly Appointment[]): Record<"ai_agent" | "staff" | "walk_in", number> {
  const c = { ai_agent: 0, staff: 0, walk_in: 0 };
  for (const r of rows) c[r.source] += 1;
  return c;
}
const INACTIVE = new Set(["cancelled_by_patient", "cancelled_by_hospital", "rejected", "expired"]);
/** Today's bookings in time order, without cancelled/rejected/expired ones; plus the next one still to come. */
export function todaySchedule(rows: readonly Appointment[] | undefined, now: Date = new Date()) {
  const active = sortBySlot((rows ?? []).filter((r) => !INACTIVE.has(r.status)));
  const next = active.find((r) => new Date(r.slot_end).getTime() > now.getTime() && r.status !== "completed" && r.status !== "no_show") ?? null;
  return { active, next };
}
export function byDoctor(rows: readonly Appointment[]): { doctor: string; count: number }[] {
  const m = new Map<string, { doctor: string; count: number }>();
  for (const r of rows) {
    if (INACTIVE.has(r.status)) continue;
    const e = m.get(r.doctor_id) ?? { doctor: r.doctor, count: 0 };
    e.count += 1;
    m.set(r.doctor_id, e);
  }
  return [...m.values()].sort((a, b) => b.count - a.count || a.doctor.localeCompare(b.doctor));
}

// ---- activity: built only from lists the dashboard already loads (there is no audit-log reader)
export type ActivityKind = "booking" | "handover" | "message" | "alert" | "switch";
export type Activity = {
  key: string; kind: ActivityKind; at: string; event: string;
  detail?: { doctor?: string; patient?: string; slot?: string; staff?: string | null; reason?: string | null; priority?: string };
  href: "appointments" | "queue" | "handovers" | "whatsapp-unsent" | "whatsapp-alerts" | "whatsapp-overview";
};
export const ACTIVITY_DAYS = 7;

export function buildActivity(src: {
  appointments?: (readonly Appointment[] | undefined)[]; queue?: readonly Appointment[];
  handovers?: readonly Ticket[]; unsent?: readonly Unsent[]; alerts?: readonly AlertRow[];
  sending?: Sending; reminders?: Reminders;
}, now: Date = new Date()): Activity[] {
  const since = now.getTime() - ACTIVITY_DAYS * 86_400_000;
  const inRange = (iso: string | null | undefined): iso is string => {
    if (!iso) return false;
    const t = new Date(iso).getTime();
    return t >= since && t <= now.getTime() + 60_000;
  };
  const out: Activity[] = [];
  const seen = new Set<string>();
  const appts = [...(src.queue ?? []), ...(src.appointments ?? []).flatMap((l) => l ?? [])];
  for (const a of appts) {
    if (seen.has(a.id) || a.status === "held") continue;
    seen.add(a.id);
    if (!inRange(a.status_changed_at)) continue;
    out.push({ key: `a:${a.id}`, kind: "booking", at: a.status_changed_at, event: a.status,
      detail: { doctor: a.doctor, patient: a.patient?.name_masked, slot: a.slot_start, reason: a.source },
      href: a.status === "pending_approval" ? "queue" : "appointments" });
  }
  for (const h of src.handovers ?? []) {
    if (inRange(h.created_at)) out.push({ key: `h:${h.ticket_id}:open`, kind: "handover", at: h.created_at, event: "handover_opened",
      detail: { reason: h.reason, priority: h.priority }, href: "handovers" });
    if (inRange(h.claimed_at)) out.push({ key: `h:${h.ticket_id}:claim`, kind: "handover", at: h.claimed_at!, event: "handover_claimed",
      detail: { staff: h.claimed_by, reason: h.reason, priority: h.priority }, href: "handovers" });
  }
  for (const u of src.unsent ?? []) {
    if (!u.acknowledged && inRange(u.created_at)) out.push({ key: `u:${u.id}`, kind: "message", at: u.created_at, event: `message_${u.status}`,
      detail: { reason: u.reason }, href: "whatsapp-unsent" });
  }
  for (const al of src.alerts ?? []) {
    if (!al.acknowledged && inRange(al.last_seen_at)) out.push({ key: `al:${al.id}`, kind: "alert", at: al.last_seen_at, event: "alert",
      detail: { reason: al.reason }, href: "whatsapp-alerts" });
  }
  if (src.sending && inRange(src.sending.changed_at)) out.push({ key: "s:sending", kind: "switch", at: src.sending.changed_at!,
    event: src.sending.enabled ? "sending_on" : "sending_off", detail: { staff: src.sending.changed_by, reason: src.sending.reason }, href: "whatsapp-overview" });
  if (src.reminders && inRange(src.reminders.changed_at)) out.push({ key: "s:reminders", kind: "switch", at: src.reminders.changed_at!,
    event: src.reminders.enabled ? "reminders_on" : "reminders_off", detail: { staff: src.reminders.changed_by, reason: src.reminders.reason }, href: "whatsapp-overview" });
  return out.sort((a, b) => b.at.localeCompare(a.at) || a.key.localeCompare(b.key));
}

export function filterActivity(items: readonly Activity[], kind: ActivityKind | "all"): Activity[] {
  if (kind === "all") return [...items];
  if (kind === "message") return items.filter((i) => i.kind === "message" || i.kind === "alert" || i.kind === "switch");
  return items.filter((i) => i.kind === kind);
}

export function activityHref(locale: string, a: Pick<Activity, "href" | "detail">): string {
  switch (a.href) {
    case "queue": return `/${locale}/appointments?view=queue`;
    case "appointments": {
      const d = a.detail?.slot ? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(a.detail.slot)) : null;
      return d ? `/${locale}/appointments?date=${d}` : `/${locale}/appointments`;
    }
    case "handovers": return `/${locale}/handovers`;
    case "whatsapp-unsent": return `/${locale}/whatsapp?tab=unsent`;
    case "whatsapp-alerts": return `/${locale}/whatsapp?tab=alerts`;
    case "whatsapp-overview": return `/${locale}/whatsapp?tab=overview`;
  }
}

/** Open handovers: total, urgent ones, and ones nobody has claimed yet. */
export function openHandoverCounts(rows: readonly Ticket[] | undefined) {
  const r = rows ?? [];
  return { total: r.length, urgent: r.filter((t) => t.priority === "urgent").length, waiting: r.filter((t) => t.status === "open").length };
}
