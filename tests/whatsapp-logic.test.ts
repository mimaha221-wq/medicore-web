import { describe, it, expect } from "vitest";
import {
  can, contactActions, filterWording, groupWording, inQuietHours, KNOWN_REASONS, missingItem, NO_UNSENT_FILTER, NO_WORDING_FILTER,
  PAUSE_REASONS, previewParts, REASON_RE, registerProblem, timingProblem, translatedNote, SAFETY_NOTE, unsentCounts, unsentQuery, visibleTabs, wordingCounts,
  type Contact, type Unsent, type Wording,
} from "@/lib/whatsapp/logic";
import { errorKey } from "@/lib/api/errors";
import en from "@/messages/en.json";
import ur from "@/messages/ur.json";

const V = "a".repeat(64);
const w = (o: Partial<Wording>): Wording => ({
  wording_key: "greeting", language: "en", current_version: V, needs_legal_review: false, safety_critical: false, note: "",
  approved: false, approved_by: null, approved_at: null, preview: ["responses.greeting=Hello"], ...o,
});
const u = (o: Partial<Unsent>): Unsent => ({
  id: "6b28ce08-bdc0-4229-9149-063b472a18f1", conversation_id: null, status: "skipped", reason: "window_closed", purpose: null,
  detail: null, kind: "reply", appointment_id: null, template_id: null, provider_error_code: null, wording_key: null, language: "en",
  attempts: 0, created_at: "2026-12-17T07:44:00Z", last_attempt_at: null, acknowledged: false, acknowledged_by: null, ...o,
});
const c = (o: Partial<Contact>): Contact => ({
  preference_id: "p", contact_type: "phone", linked_patient_id: null, reminders_opted_in: false, opted_out: false, last_event_at: null, ...o,
});

describe("roles (UI convenience; the backend decides)", () => {
  it("receptionists see only the Not sent tab; supervisors and admins see all six", () => {
    expect(visibleTabs(["receptionist"])).toEqual(["unsent"]);
    expect(visibleTabs(["supervisor"])).toEqual(["overview", "unsent", "wording", "templates", "reminders", "alerts"]);
    expect(visibleTabs(["admin"])).toHaveLength(6);
  });
  it("only admins approve wording, record Meta decisions and change timing; nobody can switch anything on", () => {
    const r = can(["receptionist"]), s = can(["supervisor"]), a = can(["admin"]);
    expect([r.acknowledge, r.pause, r.contact, r.link, r.desk]).toEqual([false, false, false, false, false]);
    expect([s.acknowledge, s.pause, s.contact, s.link, s.desk]).toEqual([true, true, true, true, true]);
    expect([s.approveWording, s.revokeWording, s.registerTemplate, s.metaStatus, s.timing]).toEqual([false, false, false, false, false]);
    expect([a.approveWording, a.revokeWording, a.registerTemplate, a.metaStatus, a.timing]).toEqual([true, true, true, true, true]);
    expect([r.enable, s.enable, a.enable]).toEqual([false, false, false]);
  });
});

describe("timing check mirrors outbox_gate.in_quiet_hours", () => {
  it("handles quiet hours over midnight", () => {
    expect(inQuietHours("22:00", "21:00", "08:00")).toBe(true);
    expect(inQuietHours("07:59", "21:00", "08:00")).toBe(true);
    expect(inQuietHours("08:00", "21:00", "08:00")).toBe(false);
    expect(inQuietHours("18:00", "21:00", "08:00")).toBe(false);
    expect(inQuietHours("13:00", "12:00", "14:00")).toBe(true);
  });
  it("flags bad times, equal quiet bounds, and an evening inside quiet hours", () => {
    expect(timingProblem({ evening_time: "18:00", quiet_start: "21:00", quiet_end: "08:00" })).toBeNull();
    expect(timingProblem({ evening_time: "6pm", quiet_start: "21:00", quiet_end: "08:00" })).toBe("bad_time");
    expect(timingProblem({ evening_time: "24:00", quiet_start: "21:00", quiet_end: "08:00" })).toBe("bad_time");
    expect(timingProblem({ evening_time: "18:00", quiet_start: "21:00", quiet_end: "21:00" })).toBe("same_quiet");
    expect(timingProblem({ evening_time: "22:30", quiet_start: "21:00", quiet_end: "08:00" })).toBe("evening_in_quiet_hours");
  });
});

describe("template registration check mirrors templates.register_approval", () => {
  const en_ = { language: "en" as const, allowed_language_codes: ["en", "en_GB", "en_US"] };
  const ru = { language: "ur-Latn" as const, allowed_language_codes: ["en", "ur"] };
  it("names use a-z, 0-9 and _ only; the code must be allowed for that version", () => {
    expect(registerProblem(en_, { meta_name: "appointment_confirmed", meta_language_code: "en_GB" })).toBeNull();
    expect(registerProblem(en_, { meta_name: "Appointment-Confirmed", meta_language_code: "en" })).toBe("bad_name");
    expect(registerProblem(en_, { meta_name: "x", meta_language_code: "ur" })).toBe("bad_language_pair");
  });
  it("Roman Urdu names must end in _ru, and only Roman Urdu names may", () => {
    expect(registerProblem(ru, { meta_name: "appointment_confirmed_ru", meta_language_code: "ur" })).toBeNull();
    expect(registerProblem(ru, { meta_name: "appointment_confirmed", meta_language_code: "ur" })).toBe("bad_language_pair");
    expect(registerProblem(en_, { meta_name: "appointment_confirmed_ru", meta_language_code: "en" })).toBe("bad_language_pair");
  });
});

describe("wording", () => {
  const rows = [
    w({}), w({ language: "ur" , approved: true }), w({ wording_key: "emergency", safety_critical: true }),
    w({ wording_key: "stop_confirmation", needs_legal_review: true, language: "ur-Latn" }),
  ];
  it("filters by status, type, language and key, and groups per key in backend order", () => {
    expect(filterWording(rows, { ...NO_WORDING_FILTER, status: "approved" })).toHaveLength(1);
    expect(filterWording(rows, { ...NO_WORDING_FILTER, kind: "safety" })[0].wording_key).toBe("emergency");
    expect(filterWording(rows, { ...NO_WORDING_FILTER, kind: "legal" })[0].wording_key).toBe("stop_confirmation");
    expect(filterWording(rows, { ...NO_WORDING_FILTER, lang: "ur-Latn" })).toHaveLength(1);
    expect(filterWording(rows, { ...NO_WORDING_FILTER, q: "EMERG".toLowerCase() })).toHaveLength(1);
    expect(groupWording(rows).map((g) => [g.key, g.rows.length])).toEqual([["greeting", 2], ["emergency", 1], ["stop_confirmation", 1]]);
  });
  it("counts come from the rows", () => {
    expect(wordingCounts(rows)).toEqual({ total: 4, approved: 1, safety: 1, safetyApproved: 0 });
  });
  it("splits a preview line into its part name and text", () => {
    expect(previewParts("responses.emergency=Call 1122 now")).toEqual({ part: "responses.emergency", text: "Call 1122 now" });
    expect(previewParts("no part here")).toEqual({ part: "", text: "no part here" });
  });
});

describe("not sent", () => {
  it("sends only values the backend accepts", () => {
    expect(unsentQuery(NO_UNSENT_FILTER)).toEqual({ include_acknowledged: false, limit: 500 });
    expect(unsentQuery({ status: "failed", reason: "window_closed", purpose: "decision", acknowledged: true }))
      .toEqual({ status: "failed", reason: "window_closed", purpose: "decision", include_acknowledged: true, limit: 500 });
    expect(unsentQuery({ status: "sent" as never, reason: "x; drop", purpose: "Bad Purpose", acknowledged: false }))
      .toEqual({ include_acknowledged: false, limit: 500 });
  });
  it("counts each status and the unacknowledged rows", () => {
    expect(unsentCounts([u({}), u({ status: "failed" }), u({ status: "uncertain", acknowledged: true })]))
      .toEqual({ total: 3, skipped: 1, failed: 1, uncertain: 1, open: 2 });
  });
  it("every known reason and every pause reason has a label in both languages; pause reasons pass the backend pattern", () => {
    for (const r of KNOWN_REASONS) { expect(en.whatsapp.unsent.reasons, r).toHaveProperty(r); expect(ur.whatsapp.unsent.reasons, r).toHaveProperty(r); }
    for (const r of PAUSE_REASONS) { expect(REASON_RE.test(r)).toBe(true); expect(en.whatsapp.pause.reasons).toHaveProperty(r); }
  });
});

describe("contact and consent", () => {
  it("an unlinked contact can only be linked; a linked one can get desk opt-in or opt-out", () => {
    expect(contactActions(c({}))).toEqual(["link"]);
    expect(contactActions(c({ linked_patient_id: "x" }))).toEqual(["opt_in", "opt_out"]);
    expect(contactActions(c({ linked_patient_id: "x", reminders_opted_in: true }))).toEqual(["opt_out"]);
    expect(contactActions(c({ linked_patient_id: "x", opted_out: true }))).toEqual(["opt_in"]);
  });
  it("reads reminder readiness items", () => {
    expect(missingItem("template:appointment_reminder")).toEqual({ kind: "template", key: "appointment_reminder" });
    expect(missingItem("optin_question")).toEqual({ kind: "wording", key: "optin_question" });
  });
});

describe("error codes from the WhatsApp routes have messages", () => {
  it("maps each code to its own message in both languages", () => {
    const codes = ["unknown_wording", "version_changed", "legal_review_required", "already_approved", "not_ready", "bad_reason", "sending_off",
      "fallback_not_allowed", "no_switch_row", "unknown_template", "text_mismatch", "bad_name", "bad_language_pair", "conflict", "nothing_to_record",
      "evening_in_quiet_hours", "no_policy", "refused", "contact_not_found", "patient_not_found", "linked_to_other_patient", "contact_not_linked", "language_required"];
    for (const code of codes) {
      expect(errorKey(409, { detail: { code } })).toBe(code);
      expect(en.errors).toHaveProperty(code);
      expect(ur.errors).toHaveProperty(code);
    }
  });
});

describe("safety note translation", () => {
  it("translates only the backend's exact safety-critical note; other notes stay as sent", () => {
    expect(translatedNote(w({ safety_critical: true, note: SAFETY_NOTE }))).toBe("safetyNote");
    expect(translatedNote(w({ safety_critical: true, note: "something else" }))).toBeNull();
    expect(translatedNote(w({ safety_critical: false, note: SAFETY_NOTE }))).toBeNull();
    expect(en.whatsapp.wording.safetyNote.toLowerCase()).toContain("approve before whatsapp is enabled");
    expect(ur.whatsapp.wording.safetyNote).toMatch(/[\u0600-\u06FF]/);
  });
});
