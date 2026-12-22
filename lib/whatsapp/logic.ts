import type { components } from "@/lib/api/schema";
import { hasRole, type Role } from "@/lib/shared/roles";

// Shapes come straight from the backend's OpenAPI (medicore/api/staff_whatsapp.py).
export type Wording = components["schemas"]["WordingOut"];
export type Template = components["schemas"]["TemplateOut"];
export type Reminders = components["schemas"]["RemindersOut"];
export type Sending = components["schemas"]["SendingOut"];
export type Readiness = components["schemas"]["ReadinessOut"];
export type Unsent = components["schemas"]["UnsentOut"];
export type Skipped = components["schemas"]["SkippedOut"];
export type Alert = components["schemas"]["AlertOut"];
export type Contact = components["schemas"]["ContactOut"];
export type Lang = Wording["language"];

export const LANGS = ["en", "ur", "ur-Latn"] as const;
export const UNSENT_STATUSES = ["skipped", "failed", "uncertain"] as const;
// Purposes the database allows (ck_outbound_messages_purpose_values); null = an ordinary reply.
export const PURPOSES = ["decision", "reminder", "opt_in", "staff_follow_up", "stop_confirmation", "staff_reply", "handoff_timeout"] as const;
// Skip reasons from medicore/services/outbox_gate.py (class Skip) and the outbox / switch code.
export const KNOWN_REASONS = [
  "templates_disabled", "not_a_whatsapp_reply", "message_missing", "window_closed", "wording_not_approved",
  "hospital_not_ready", "recipient_missing", "sender_number_missing", "opted_out", "identity_unverified",
  "wording_changed", "reminders_disabled", "handed_off", "template_unavailable", "contact_not_linked",
  "not_opted_in", "appointment_changed", "appointment_past", "reminder_too_late", "ticket_closed",
  "follow_up_pending_reply", "staff_text_blocked", "handoff_claimed", "handoff_resolved", "whatsapp_off",
  "hospital_sending_off", "quiet_hours", "queued_while_off", "readiness_lost", "worker_lost",
  // send results (medicore/channels/whatsapp/client.py, outbox.py, statuses.py)
  "bad_sender_number", "text_length", "bad_buttons", "bad_template_name", "bad_language_code", "bad_parameters",
  "connect_failed", "timeout", "connection_lost", "bad_response", "http_5xx", "meta_auth", "meta_rate_limited",
  "meta_temporary", "meta_window_closed", "meta_undeliverable", "meta_rejected", "retries_exhausted", "uncertain",
  "meta_delivery_failed",
] as const;
// Short reason codes staff can give when pausing (the backend accepts ^[a-z_]{1,48}$).
export const PAUSE_REASONS = ["staff_paused", "wording_review", "safety_concern", "maintenance"] as const;
// Meta events the backend records; every one of them switches a template OFF (templates.META_OFF_EVENTS).
export const META_EVENTS = ["PAUSED", "DISABLED", "REJECTED", "PENDING_DELETION", "DELETED"] as const;
export const SAFETY_KEYS = ["emergency", "self_harm", "clinical_boundary"] as const;
/** The backend's fixed note on safety-critical wording (medicore/services/wording.py). Shown translated; any other note is shown as sent. */
export const SAFETY_NOTE = "safety-critical: approve before WhatsApp is enabled";
export function translatedNote(w: Pick<Wording, "note" | "safety_critical">): "safetyNote" | null {
  return w.safety_critical && w.note === SAFETY_NOTE ? "safetyNote" : null;
}

// ---------------------------------------------------------------- roles
// A convenience only: the backend checks the role on every call.
export type Tab = "overview" | "unsent" | "wording" | "templates" | "reminders" | "alerts";
export const TABS: { key: Tab; min: Role }[] = [
  { key: "overview", min: "supervisor" },
  { key: "unsent", min: "receptionist" },
  { key: "wording", min: "supervisor" },
  { key: "templates", min: "supervisor" },
  { key: "reminders", min: "supervisor" },
  { key: "alerts", min: "supervisor" },
];
export function visibleTabs(roles: readonly Role[]): Tab[] {
  return TABS.filter((t) => hasRole(roles, t.min)).map((t) => t.key);
}
export function can(roles: readonly Role[]) {
  const sup = hasRole(roles, "supervisor");
  const adm = hasRole(roles, "admin");
  return {
    acknowledge: sup, pause: sup, contact: sup, link: sup, desk: sup,
    approveWording: adm, revokeWording: adm, registerTemplate: adm, metaStatus: adm, timing: adm,
    // Turning anything ON stays locked in this dashboard for every role.
    enable: false,
  };
}

// ---------------------------------------------------------------- client checks
// They mirror the backend's own patterns; the backend stays the authority.
export const REASON_RE = /^[a-z_]{1,48}$/;
export const META_NAME_RE = /^[a-z0-9_]{1,128}$/;
export const META_LANG_RE = /^[a-z]{2,3}(_[A-Z]{2})?$/;
export const VERSION_RE = /^[0-9a-f]{64}$/;
export const HHMM_RE = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

export function minutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}
// Same rule as outbox_gate.in_quiet_hours: quiet hours may run over midnight.
export function inQuietHours(t: string, start: string, end: string): boolean {
  const x = minutes(t), s = minutes(start), e = minutes(end);
  if (s > e) return x >= s || x < e;
  return s <= x && x < e;
}
export type TimingProblem = "bad_time" | "same_quiet" | "evening_in_quiet_hours" | null;
export function timingProblem(v: { evening_time: string; quiet_start: string; quiet_end: string }): TimingProblem {
  if (![v.evening_time, v.quiet_start, v.quiet_end].every((x) => HHMM_RE.test(x))) return "bad_time";
  if (v.quiet_start === v.quiet_end) return "same_quiet";
  if (inQuietHours(v.evening_time, v.quiet_start, v.quiet_end)) return "evening_in_quiet_hours";
  return null;
}

export type RegisterForm = { meta_name: string; meta_language_code: string };
export type RegisterProblem = "bad_name" | "bad_language_pair" | null;
// Mirrors templates.register_approval: allowed code per version, and the "_ru" rule for Roman Urdu.
export function registerProblem(t: Pick<Template, "language" | "allowed_language_codes">, f: RegisterForm): RegisterProblem {
  if (!META_NAME_RE.test(f.meta_name)) return "bad_name";
  if (!META_LANG_RE.test(f.meta_language_code) || !t.allowed_language_codes.includes(f.meta_language_code)) return "bad_language_pair";
  if (t.language === "ur-Latn" && !f.meta_name.endsWith("_ru")) return "bad_language_pair";
  if (t.language !== "ur-Latn" && f.meta_name.endsWith("_ru")) return "bad_language_pair";
  return null;
}

// ---------------------------------------------------------------- wording
// Approval needs the legal-review box wherever the backend says so.
export function approveProblem(w: Pick<Wording, "needs_legal_review" | "current_version" | "approved">, legalConfirmed: boolean): "already_approved" | "legal_review_required" | "bad_version" | null {
  if (w.approved) return "already_approved";
  if (!VERSION_RE.test(w.current_version)) return "bad_version";
  if (w.needs_legal_review && !legalConfirmed) return "legal_review_required";
  return null;
}
/** "responses.greeting=Hello…" -> { part: "responses.greeting", text: "Hello…" } */
export function previewParts(line: string): { part: string; text: string } {
  const i = line.indexOf("=");
  return i > 0 && i < 80 ? { part: line.slice(0, i), text: line.slice(i + 1) } : { part: "", text: line };
}
export type WordingFilter = { q: string; status: "" | "approved" | "not_approved"; kind: "" | "safety" | "legal"; lang: "" | Lang };
export const NO_WORDING_FILTER: WordingFilter = { q: "", status: "", kind: "", lang: "" };
export function filterWording(rows: readonly Wording[], f: WordingFilter): Wording[] {
  const q = f.q.trim().toLowerCase();
  return rows.filter((w) => {
    if (f.status === "approved" && !w.approved) return false;
    if (f.status === "not_approved" && w.approved) return false;
    if (f.kind === "safety" && !w.safety_critical) return false;
    if (f.kind === "legal" && !w.needs_legal_review) return false;
    if (f.lang && w.language !== f.lang) return false;
    if (q && !w.wording_key.includes(q)) return false;
    return true;
  });
}
/** Group the flat (key, language) list into one entry per key, keeping the backend's order. */
export function groupWording(rows: readonly Wording[]): { key: string; rows: Wording[] }[] {
  const m = new Map<string, Wording[]>();
  for (const w of rows) m.set(w.wording_key, [...(m.get(w.wording_key) ?? []), w]);
  return [...m.entries()].map(([key, r]) => ({ key, rows: r }));
}
export function wordingCounts(rows: readonly Wording[]) {
  return {
    total: rows.length,
    approved: rows.filter((w) => w.approved).length,
    safety: rows.filter((w) => w.safety_critical).length,
    safetyApproved: rows.filter((w) => w.safety_critical && w.approved).length,
  };
}

// ---------------------------------------------------------------- not sent
export type UnsentFilter = { status: "" | (typeof UNSENT_STATUSES)[number]; reason: string; purpose: string; acknowledged: boolean };
export const NO_UNSENT_FILTER: UnsentFilter = { status: "", reason: "", purpose: "", acknowledged: false };
/** Query for GET /unsent: only values the backend accepts are sent. */
export function unsentQuery(f: UnsentFilter): { status?: (typeof UNSENT_STATUSES)[number]; reason?: string; purpose?: string; include_acknowledged: boolean; limit: number } {
  const q: ReturnType<typeof unsentQuery> = { include_acknowledged: f.acknowledged, limit: 500 };
  if (f.status && (UNSENT_STATUSES as readonly string[]).includes(f.status)) q.status = f.status;
  if (f.reason && /^[a-z0-9_.]{1,32}$/.test(f.reason)) q.reason = f.reason;
  if (f.purpose && /^[a-z_]{1,24}$/.test(f.purpose)) q.purpose = f.purpose;
  return q;
}
export function unsentCounts(rows: readonly Unsent[]) {
  const c = { total: rows.length, skipped: 0, failed: 0, uncertain: 0, open: 0 };
  for (const r of rows) {
    if (r.status === "skipped") c.skipped++;
    else if (r.status === "failed") c.failed++;
    else if (r.status === "uncertain") c.uncertain++;
    if (!r.acknowledged) c.open++;
  }
  return c;
}
/** Reasons present in the loaded rows plus the known ones, for the filter list. */
export function reasonOptions(rows: readonly Unsent[]): string[] {
  const s = new Set<string>(rows.map((r) => r.reason).filter((x): x is string => !!x));
  return [...s].sort();
}
export function statusTone(s: string): "red" | "pending" | "done" {
  return s === "failed" ? "red" : s === "uncertain" ? "pending" : "done";
}
export function shortId(id: string): string {
  return id.slice(0, 8).toUpperCase();
}

// ---------------------------------------------------------------- alerts
export function openAlerts(rows: readonly Alert[]): number {
  return rows.filter((a) => !a.acknowledged).length;
}

// ---------------------------------------------------------------- contact and consent
export type ContactAction = "link" | "opt_in" | "opt_out";
/** Which consent actions make sense for one identifier (the backend still decides). */
export function contactActions(c: Contact): ContactAction[] {
  if (!c.linked_patient_id) return ["link"];
  const out: ContactAction[] = [];
  if (!c.reminders_opted_in) out.push("opt_in");
  if (!c.opted_out) out.push("opt_out");
  return out;
}

// ---------------------------------------------------------------- missing items
/** "template:appointment_reminder" -> { kind: "template", key: "appointment_reminder" } */
export function missingItem(item: string): { kind: "template" | "wording"; key: string } {
  return item.startsWith("template:") ? { kind: "template", key: item.slice(9) } : { kind: "wording", key: item };
}
