// Turns a backend or proxy error into a message key in messages/*.json "errors".
const KNOWN = new Set([
  "signed_out", "session_expired", "backend_unreachable", "network_error", "switch_locked_by_frontend",
  "bad_origin", "csrf_header_missing", "not_found", "bad_token", "token_expired",
  "token_refused", "server_not_configured", "dev_sign_in_off",
  // booking errors (medicore/services/booking.py)
  "invalid_transition", "too_early", "slot_taken", "slot_unavailable", "duplicate_booking", "phone_limit",
  "hold_expired", "idempotency_conflict", "invalid_request", "not_allowed", "patient_required", "rejected_by_database",
  // hand-off errors (medicore/services/handoff.py, templates.queue_staff_follow_up)
  "already_claimed", "takeover_needs_supervisor", "ticket_closed", "not_claimed", "claimed_by_someone_else",
  "not_whatsapp", "empty_text", "text_too_long", "bad_characters", "staff_text_blocked", "opted_out",
  "window_closed", "window_open", "ticket_not_found", "follow_up_pending_reply", "conversation_missing",
  "bad_timeout", "bad_desk_hours", "bad_status",
  // WhatsApp agent errors (medicore/api/staff_whatsapp.py and the wording, templates, switch and consent services)
  "unknown_wording", "version_changed", "legal_review_required", "already_approved", "not_ready", "bad_reason",
  "sending_off", "fallback_not_allowed", "no_switch_row", "unknown_template", "text_mismatch", "bad_name",
  "bad_language_pair", "conflict", "nothing_to_record", "evening_in_quiet_hours", "no_policy", "refused",
  "contact_not_found", "patient_not_found", "linked_to_other_patient", "contact_not_linked", "language_required",
]);

// Safe extra details some refusals carry (never message text): the rule names
// that blocked a staff reply, and who already holds a claimed chat.
export type ErrorInfo = { rules?: string[]; claimedBy?: string };
export function errorInfo(body: unknown): ErrorInfo {
  const d = body && typeof body === "object" ? (body as { detail?: unknown }).detail : null;
  if (!d || typeof d !== "object") return {};
  const o = d as { rules?: unknown; claimed_by?: unknown };
  const info: ErrorInfo = {};
  if (Array.isArray(o.rules)) info.rules = o.rules.filter((r): r is string => typeof r === "string" && /^[a-z_]{1,40}$/.test(r));
  if (typeof o.claimed_by === "string" && o.claimed_by.length <= 64) info.claimedBy = o.claimed_by;
  return info;
}

export function errorCode(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const detail = (body as { detail?: unknown }).detail;
  if (detail && typeof detail === "object" && "code" in detail && typeof (detail as { code: unknown }).code === "string") {
    return (detail as { code: string }).code;
  }
  return null;
}

export function errorKey(status: number | undefined, body: unknown): string {
  const code = errorCode(body);
  if (code && KNOWN.has(code)) return code;
  if (status === 401) return "session_expired";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 422) return "validation";
  if (status === 502 || status === 504) return "backend_unreachable";
  return "generic";
}

export class ApiError extends Error {
  constructor(public status: number, public key: string, public code: string | null, public info: ErrorInfo = {}) {
    super(key);
  }
}

// Use with openapi-fetch results: throws ApiError so React Query shows the error state.
export function unwrap<T>(r: { data?: T; error?: unknown; response: Response }): T {
  if (r.response.ok && r.data !== undefined) return r.data;
  throwApiError(r);
}

/** For routes that answer 204 with no body (DELETE): success is any 2xx. */
export function ensureOk(r: { error?: unknown; response: Response }): void {
  if (r.response.ok) return;
  throwApiError(r);
}

function throwApiError(r: { error?: unknown; response: Response }): never {
  if (r.response.status === 401 && typeof window !== "undefined") {
    // Session is gone: send the person to sign in (keeping the language), where a note says why.
    const locale = window.location.pathname.split("/")[1] || "en";
    window.location.assign(`/${locale}/sign-in?expired=1`);
  }
  throw new ApiError(r.response.status, errorKey(r.response.status, r.error), errorCode(r.error), errorInfo(r.error));
}
