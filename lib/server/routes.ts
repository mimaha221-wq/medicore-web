// The only backend routes the browser may reach through this server.
// Every path is relative to /api/v1/hospitals/{hospital_id}; the hospital id
// is always taken from the signed-in session, never from the browser.
// Source: medicore/api/staff.py (24), staff_whatsapp.py (23), staff_handoffs.py (8) = 55.
// Development-only backend routes (receptionist.py, availability.py, the old
// /handoffs list), the Meta webhook and the n8n reminder endpoint are NOT listed.
export type Method = "GET" | "POST" | "PUT" | "DELETE";
type Route = readonly [Method, string, { enables?: true }?];

export const STAFF_ROUTES: readonly Route[] = [
  // staff.py
  ["GET", "/appointments/queue"],
  ["GET", "/appointments/availability"],
  ["GET", "/appointments"],
  ["GET", "/appointments/{id}"],
  ["POST", "/appointments"],
  ["POST", "/appointments/{id}/approve"],
  ["POST", "/appointments/{id}/reject"],
  ["POST", "/appointments/{id}/cancel"],
  ["POST", "/appointments/{id}/reschedule"],
  ["POST", "/appointments/{id}/attendance"],
  ["GET", "/patients"],
  ["GET", "/patients/{id}"],
  ["GET", "/doctors/{id}/schedules"],
  ["POST", "/doctors/{id}/schedules"],
  ["DELETE", "/schedules/{id}"],
  ["GET", "/doctors/{id}/unavailability"],
  ["POST", "/doctors/{id}/unavailability"],
  ["DELETE", "/unavailability/{id}"],
  ["GET", "/closures"],
  ["POST", "/closures"],
  ["DELETE", "/closures/{id}"],
  ["POST", "/doctors/{id}/sittings/cancel"],
  ["GET", "/booking-policies"],
  ["PUT", "/booking-policies"],
  // staff_whatsapp.py
  ["GET", "/whatsapp/wording"],
  ["POST", "/whatsapp/wording/approve"],
  ["POST", "/whatsapp/wording/revoke"],
  ["GET", "/whatsapp/readiness"],
  ["GET", "/whatsapp/skipped-replies"],
  ["GET", "/whatsapp/alerts"],
  ["POST", "/whatsapp/alerts/{id}/acknowledge"],
  ["GET", "/whatsapp/sending"],
  ["POST", "/whatsapp/sending/enable", { enables: true }],
  ["POST", "/whatsapp/sending/disable"],
  ["GET", "/whatsapp/unsent"],
  ["POST", "/whatsapp/unsent/{id}/acknowledge"],
  ["GET", "/whatsapp/templates"],
  ["POST", "/whatsapp/templates/register"],
  ["POST", "/whatsapp/templates/meta-status"],
  ["GET", "/whatsapp/reminders"],
  ["POST", "/whatsapp/reminders/enable", { enables: true }],
  ["POST", "/whatsapp/reminders/disable"],
  ["POST", "/whatsapp/reminders/english-fallback", { enables: true }],
  ["PUT", "/whatsapp/reminders/timing"],
  ["GET", "/whatsapp/conversations/{id}/contact"],
  ["POST", "/whatsapp/consent/link"],
  ["POST", "/whatsapp/consent/desk"],
  // staff_handoffs.py
  ["GET", "/whatsapp/handoffs"],
  ["GET", "/whatsapp/handoffs/{id}"],
  ["POST", "/whatsapp/handoffs/{id}/claim"],
  ["POST", "/whatsapp/handoffs/{id}/reply"],
  ["POST", "/whatsapp/handoffs/{id}/release"],
  ["POST", "/whatsapp/handoffs/{id}/close"],
  ["GET", "/whatsapp/handoff-settings"],
  ["PUT", "/whatsapp/handoff-settings"],
];

const UUID = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";
const COMPILED = STAFF_ROUTES.map(([m, p, o]) => ({
  method: m,
  template: p,
  enables: !!o?.enables,
  re: new RegExp("^" + p.replace(/\{id\}/g, UUID) + "$"),
}));

export type RouteMatch = { method: Method; template: string; enables: boolean };

export function matchRoute(method: string, path: string): RouteMatch | null {
  for (const r of COMPILED) if (r.method === method && r.re.test(path)) return r;
  return null;
}

// Each segment: letters, digits, dot, dash, underscore; no "." or ".." segments.
export function pathFromSegments(segments: readonly string[]): string | null {
  if (!segments.length || segments.length > 8) return null;
  for (const s of segments) {
    if (s === "." || s === ".." || !/^[A-Za-z0-9._-]{1,64}$/.test(s)) return null;
  }
  return "/" + segments.join("/");
}
