import type { components } from "@/lib/api/schema";
import { hasRole, type Role } from "@/lib/shared/roles";
import { pktDate, timeLabel } from "@/lib/appointments/logic";

// Shapes come straight from the backend's OpenAPI (medicore/api/staff_handoffs.py).
export type Ticket = components["schemas"]["QueueOut"];
export type ChatMessage = components["schemas"]["ChatMessageOut"];
export type Chat = components["schemas"]["ChatOut"];
export type TicketResult = components["schemas"]["TicketOut"];
export type ReplyResult = components["schemas"]["ReplyOut"];
export type Settings = components["schemas"]["SettingsOut"];
export type Contact = components["schemas"]["ContactOut"];

// Enum values from medicore/db/models.py (HandoffReason / HandoffPriority / HandoffStatus).
export const REASONS = ["patient_requested", "emergency", "clinical_question", "complaint", "agent_unsure", "registration_issue", "other"] as const;
export const PRIORITIES = ["urgent", "high", "normal"] as const;
export const QUEUE_STATUSES = ["open", "claimed"] as const; // the queue never lists "resolved"
export const CHAT_ROLES = ["patient", "assistant", "staff", "system"] as const;
// The rule names Step 2's check_outgoing can return (medicore/receptionist/safety.py).
export const BLOCK_RULES = ["diagnosing", "dosage", "prescribing", "severity_judgement"] as const;

export const TEXT_LIMIT = 1000; // medicore/services/handoff.py TEXT_LIMIT
export const DESK_HOURS_MAX = 120;
export const TIMEOUT_MIN = 5;
export const TIMEOUT_MAX = 60;

const CONTROL = /[\u0000-\u0009\u000B-\u001F\u007F\u200B\u202A-\u202E\u2066-\u2069]/;
const PRIORITY_RANK: Record<string, number> = { urgent: 0, high: 1, normal: 2 };

/** What the signed-in person may try on one ticket. The backend decides again on every call. */
export type HandoffActions = {
  claim: boolean;      // open ticket: anyone
  takeover: boolean;   // claimed by someone else: supervisor or admin only (claim with force)
  reply: boolean;      // only the person holding the claim
  release: boolean;    // claim holder, or supervisor/admin
  close: boolean;      // same rule as release
  mine: boolean;
};

export function allowedActions(t: Pick<Ticket, "status" | "claimed_by">, roles: readonly Role[], staffId: string): HandoffActions {
  const sup = hasRole(roles, "supervisor");
  const mine = t.status === "claimed" && t.claimed_by === staffId;
  if (t.status === "resolved") return { claim: false, takeover: false, reply: false, release: false, close: false, mine: false };
  // An open ticket can be released or closed by a supervisor/admin without claiming it.
  if (t.status === "open") return { claim: true, takeover: false, reply: false, release: sup, close: sup, mine: false };
  // claimed
  return { claim: false, takeover: !mine && sup, reply: mine, release: mine || sup, close: mine || sup, mine };
}

export type Filters = {
  q: string;
  status: "" | (typeof QUEUE_STATUSES)[number];
  priority: "" | (typeof PRIORITIES)[number];
  reason: "" | (typeof REASONS)[number];
  assigned: "" | "me" | "unassigned" | string; // "" = anyone, else a staff id
  created: "" | string; // yyyy-mm-dd in Pakistan time
};
export const NO_FILTERS: Filters = { q: "", status: "", priority: "", reason: "", assigned: "", created: "" };

export function isFiltered(f: Filters): boolean {
  return Object.values(f).some((v) => v !== "");
}

/** Short reference staff can read out: the first 8 characters of the ticket id. */
export function reference(ticketId: string): string {
  return ticketId.slice(0, 8).toUpperCase();
}

// Filters run on the rows the queue already returned (the backend filters by status only).
export function applyFilters(rows: readonly Ticket[], f: Filters, staffId: string, reasonLabel: (r: string) => string = (r) => r): Ticket[] {
  const q = f.q.trim().toLowerCase();
  return rows.filter((t) => {
    if (f.status && t.status !== f.status) return false;
    if (f.priority && t.priority !== f.priority) return false;
    if (f.reason && t.reason !== f.reason) return false;
    if (f.assigned === "me" && t.claimed_by !== staffId) return false;
    if (f.assigned === "unassigned" && t.claimed_by) return false;
    if (f.assigned && f.assigned !== "me" && f.assigned !== "unassigned" && t.claimed_by !== f.assigned) return false;
    if (f.created && pktDate(new Date(t.created_at)) !== f.created) return false;
    if (q) {
      const hay = [t.ticket_id, reference(t.ticket_id), t.claimed_by ?? "", t.reason, reasonLabel(t.reason)].join(" ").toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export type SortKey = "queue" | "priority" | "created" | "waiting" | "status";
export type SortDir = "asc" | "desc";

/** "queue" keeps the backend's own order (most urgent first, then oldest). */
export function sortTickets(rows: readonly Ticket[], key: SortKey, dir: SortDir): Ticket[] {
  if (key === "queue") return [...rows];
  const sign = dir === "asc" ? 1 : -1;
  const by: Record<Exclude<SortKey, "queue">, (a: Ticket, b: Ticket) => number> = {
    priority: (a, b) => (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9),
    created: (a, b) => a.created_at.localeCompare(b.created_at),
    waiting: (a, b) => a.waiting_minutes - b.waiting_minutes,
    status: (a, b) => a.status.localeCompare(b.status),
  };
  return [...rows].sort((a, b) => sign * by[key](a, b) || a.created_at.localeCompare(b.created_at));
}

export const PAGE_SIZE = 10;
export function paginate<T>(rows: readonly T[], page: number, size = PAGE_SIZE): { items: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const p = Math.min(Math.max(1, page), pages);
  return { items: rows.slice((p - 1) * size, p * size), page: p, pages };
}

export function summary(rows: readonly Ticket[], staffId: string) {
  return {
    total: rows.length,
    waiting: rows.filter((t) => t.status === "open").length,
    inProgress: rows.filter((t) => t.status === "claimed").length,
    mine: rows.filter((t) => t.status === "claimed" && t.claimed_by === staffId).length,
    urgent: rows.filter((t) => t.priority === "urgent").length,
  };
}

/** Staff ids seen in the loaded queue (the backend has no staff list). */
export function knownStaff(rows: readonly Ticket[]): string[] {
  return [...new Set(rows.map((t) => t.claimed_by).filter((s): s is string => !!s))].sort();
}

/** Mirrors the backend's checks so staff see the problem before sending; the backend checks again. */
export function replyProblem(text: string): null | "empty_text" | "text_too_long" | "bad_characters" {
  // Same rule as medicore/services/handoff.py _CONTROL: tabs, controls, bidi overrides and the
  // zero-width space are refused; new lines and ZWNJ/ZWJ (used in Urdu) are allowed.
  const t = text.replace(/\r\n/g, "\n").trim();
  if (CONTROL.test(t)) return "bad_characters";
  if (!t) return "empty_text";
  if (t.length > TEXT_LIMIT) return "text_too_long";
  return null;
}

export function settingsProblem(timeout: string, desk: string): null | "bad_timeout" | "bad_desk_hours" {
  if (!/^\d{1,2}$/.test(timeout.trim())) return "bad_timeout";
  const n = Number(timeout);
  if (n < TIMEOUT_MIN || n > TIMEOUT_MAX) return "bad_timeout";
  const d = desk.trim();
  if (d.length > DESK_HOURS_MAX || CONTROL.test(d) || d.includes("\n")) return "bad_desk_hours";
  return null;
}

/** Minutes as "45 min" / "3 h 5 min" / "2 d 4 h". */
export function waitingParts(min: number): { d: number; h: number; m: number } {
  const m = Math.max(0, Math.floor(min));
  return { d: Math.floor(m / 1440), h: Math.floor((m % 1440) / 60), m: m % 60 };
}

// Pakistan date format DD/MM/YYYY, in Pakistan time, for display only (the API keeps ISO dates).
const PK_DATE = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Karachi", day: "2-digit", month: "2-digit", year: "numeric" });
export function pkDate(iso: string): string {
  // A bare yyyy-mm-dd is a calendar date already; anything else is a moment in time.
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) { const [y, m, d] = iso.split("-"); return `${d}/${m}/${y}`; }
  return PK_DATE.format(new Date(iso));
}
export function pkDateTime(iso: string, locale: string): string {
  return `${pkDate(iso)}, ${timeLabel(iso, locale)}`;
}
/** The Pakistan dates (yyyy-mm-dd) on which the loaded tickets were created, newest first, with counts. */
export function createdDates(rows: readonly Ticket[]): { date: string; n: number }[] {
  const m = new Map<string, number>();
  for (const t of rows) { const d = pktDate(new Date(t.created_at)); m.set(d, (m.get(d) ?? 0) + 1); }
  return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([date, n]) => ({ date, n }));
}
