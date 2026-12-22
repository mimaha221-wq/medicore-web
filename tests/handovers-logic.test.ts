import { describe, it, expect } from "vitest";
import {
  allowedActions, applyFilters, createdDates, pkDate, pkDateTime, knownStaff, NO_FILTERS, paginate, reference, replyProblem, settingsProblem, sortTickets, summary, waitingParts,
  BLOCK_RULES, PRIORITIES, REASONS, TEXT_LIMIT, type Ticket,
} from "@/lib/handovers/logic";
import { errorInfo, errorKey } from "@/lib/api/errors";
import en from "@/messages/en.json";
import ur from "@/messages/ur.json";

const base: Ticket = {
  ticket_id: "6b28ce08-bdc0-4229-9149-063b472a18f1", conversation_id: "c", reason: "patient_requested", priority: "normal", status: "open",
  language: "en", channel: "whatsapp", claimed_by: null, claimed_at: null, created_at: "2026-12-17T07:44:00Z",
  waiting_minutes: 12, window_open: true, window_ends_at: "2026-12-18T07:00:00Z", timeout_message_queued: false,
};
const tk = (o: Partial<Ticket>): Ticket => ({ ...base, ...o });
const rows = [
  tk({ ticket_id: "aaaaaaaa-0000-4000-8000-000000000001", priority: "urgent", reason: "emergency", created_at: "2026-12-17T07:50:00Z", waiting_minutes: 2 }),
  tk({ ticket_id: "bbbbbbbb-0000-4000-8000-000000000002", priority: "high", reason: "complaint", status: "claimed", claimed_by: "dev-rec-1", created_at: "2026-12-16T10:00:00Z", waiting_minutes: 1300 }),
  tk({ ticket_id: "cccccccc-0000-4000-8000-000000000003", status: "claimed", claimed_by: "dev-sup-1", created_at: "2026-12-17T06:00:00Z", waiting_minutes: 100 }),
  tk({ ticket_id: "dddddddd-0000-4000-8000-000000000004", reason: "registration_issue", created_at: "2026-12-17T07:00:00Z", waiting_minutes: 50 }),
];

describe("hand-off actions by role and claim (mirrors medicore/services/handoff.py)", () => {
  it("open ticket: anyone can claim; only supervisors can release or close without claiming", () => {
    expect(allowedActions(base, ["receptionist"], "dev-rec-1")).toEqual({ claim: true, takeover: false, reply: false, release: false, close: false, mine: false });
    expect(allowedActions(base, ["supervisor"], "dev-sup-1")).toMatchObject({ claim: true, release: true, close: true, reply: false });
  });
  it("claimed by me: reply, release, close; no takeover", () => {
    expect(allowedActions(rows[1], ["receptionist"], "dev-rec-1")).toEqual({ claim: false, takeover: false, reply: true, release: true, close: true, mine: true });
  });
  it("claimed by someone else: receptionist can do nothing; supervisor can take over, release, close but not reply", () => {
    expect(allowedActions(rows[2], ["receptionist"], "dev-rec-1")).toEqual({ claim: false, takeover: false, reply: false, release: false, close: false, mine: false });
    expect(allowedActions(rows[1], ["supervisor"], "dev-sup-1")).toEqual({ claim: false, takeover: true, reply: false, release: true, close: true, mine: false });
    expect(allowedActions(rows[1], ["admin"], "dev-adm-1").takeover).toBe(true);
  });
  it("resolved: nothing", () => {
    expect(Object.values(allowedActions(tk({ status: "resolved" }), ["admin"], "x")).every((v) => v === false)).toBe(true);
  });
});

describe("filters, sorting, paging and counts on the loaded queue", () => {
  it("filters by status, priority, reason, assignment, created date and text", () => {
    expect(applyFilters(rows, { ...NO_FILTERS, status: "claimed" }, "dev-rec-1")).toHaveLength(2);
    expect(applyFilters(rows, { ...NO_FILTERS, priority: "urgent" }, "x")).toHaveLength(1);
    expect(applyFilters(rows, { ...NO_FILTERS, reason: "complaint" }, "x")).toHaveLength(1);
    expect(applyFilters(rows, { ...NO_FILTERS, assigned: "me" }, "dev-rec-1").map((t) => t.claimed_by)).toEqual(["dev-rec-1"]);
    expect(applyFilters(rows, { ...NO_FILTERS, assigned: "unassigned" }, "x")).toHaveLength(2);
    expect(applyFilters(rows, { ...NO_FILTERS, assigned: "dev-sup-1" }, "x")).toHaveLength(1);
    // created date is the Pakistan date: 2026-12-16T10:00Z is 16 Dec in PKT
    expect(applyFilters(rows, { ...NO_FILTERS, created: "2026-12-16" }, "x")).toHaveLength(1);
    expect(applyFilters(rows, { ...NO_FILTERS, q: "DDDDDDDD" }, "x")).toHaveLength(1);
    expect(applyFilters(rows, { ...NO_FILTERS, q: "Registration" }, "x", (r) => en.handover.reasons[r as keyof typeof en.handover.reasons])).toHaveLength(1);
  });
  it("keeps the backend order by default and sorts on request", () => {
    expect(sortTickets(rows, "queue", "asc")).toEqual(rows);
    expect(sortTickets(rows, "priority", "asc")[0].priority).toBe("urgent");
    expect(sortTickets(rows, "created", "desc")[0].ticket_id).toBe(rows[0].ticket_id);
    expect(sortTickets(rows, "waiting", "desc")[0].waiting_minutes).toBe(1300);
  });
  it("pages 10 at a time and clamps the page", () => {
    const many = Array.from({ length: 23 }, (_, i) => i);
    expect(paginate(many, 1)).toMatchObject({ page: 1, pages: 3, items: many.slice(0, 10) });
    expect(paginate(many, 9).page).toBe(3);
    expect(paginate([], 1)).toMatchObject({ page: 1, pages: 1, items: [] });
  });
  it("counts only what the queue returns (no completed count exists)", () => {
    expect(summary(rows, "dev-rec-1")).toEqual({ total: 4, waiting: 2, inProgress: 2, mine: 1, urgent: 1 });
    expect(knownStaff(rows)).toEqual(["dev-rec-1", "dev-sup-1"]);
    expect(reference(base.ticket_id)).toBe("6B28CE08");
    expect(waitingParts(1500)).toEqual({ d: 1, h: 1, m: 0 });
  });
});

describe("input checks match the backend's", () => {
  it("reply text", () => {
    expect(replyProblem("   ")).toBe("empty_text");
    expect(replyProblem("x".repeat(TEXT_LIMIT + 1))).toBe("text_too_long");
    expect(replyProblem("x".repeat(TEXT_LIMIT))).toBeNull();
    expect(replyProblem("a\tb")).toBe("bad_characters");
    expect(replyProblem("a\u202Eb")).toBe("bad_characters");
    expect(replyProblem("a\u200Bb")).toBe("bad_characters");
    expect(replyProblem("line one\r\nline two")).toBeNull();
    expect(replyProblem("می\u200Cں")).toBeNull(); // ZWNJ is allowed (Urdu)
  });
  it("settings", () => {
    expect(settingsProblem("4", "")).toBe("bad_timeout");
    expect(settingsProblem("61", "")).toBe("bad_timeout");
    expect(settingsProblem("1.5", "")).toBe("bad_timeout");
    expect(settingsProblem("15", "x".repeat(121))).toBe("bad_desk_hours");
    expect(settingsProblem("15", "a\nb")).toBe("bad_desk_hours");
    expect(settingsProblem("60", "Mon–Sat 9–5")).toBeNull();
  });
});

describe("hand-off error codes and details", () => {
  it("maps every hand-off refusal code to its own message in both languages", () => {
    const codes = ["already_claimed", "takeover_needs_supervisor", "ticket_closed", "not_claimed", "claimed_by_someone_else", "not_whatsapp",
      "empty_text", "text_too_long", "bad_characters", "staff_text_blocked", "opted_out", "window_closed", "window_open", "ticket_not_found",
      "follow_up_pending_reply", "conversation_missing", "bad_timeout", "bad_desk_hours", "bad_status"];
    for (const c of codes) {
      expect(errorKey(409, { detail: { code: c } })).toBe(c);
      expect(en.errors).toHaveProperty(c);
      expect(ur.errors).toHaveProperty(c);
    }
  });
  it("keeps only safe details: rule names and the claim holder", () => {
    expect(errorInfo({ detail: { code: "staff_text_blocked", rules: ["dosage", "prescribing", "<script>"], message: "x" } })).toEqual({ rules: ["dosage", "prescribing"] });
    expect(errorInfo({ detail: { code: "already_claimed", claimed_by: "dev-sup-1" } })).toEqual({ claimedBy: "dev-sup-1" });
    expect(errorInfo("nope")).toEqual({});
  });
  it("has a label for every backend reason, priority and blocking rule", () => {
    for (const r of REASONS) { expect(en.handover.reasons).toHaveProperty(r); expect(ur.handover.reasons).toHaveProperty(r); }
    for (const p of PRIORITIES) { expect(en.handover.priorities).toHaveProperty(p); expect(ur.handover.priorities).toHaveProperty(p); }
    for (const b of BLOCK_RULES) { expect(en.handover.rules).toHaveProperty(b); expect(ur.handover.rules).toHaveProperty(b); }
  });
});

describe("Pakistan date format", () => {
  it("shows DD/MM/YYYY in Pakistan time, and filter dates stay ISO", () => {
    expect(pkDate("2026-12-16T20:30:00Z")).toBe("17/12/2026"); // 01:30 on 17 Dec in Pakistan
    expect(pkDate("2026-12-21")).toBe("21/12/2026");
    expect(pkDateTime("2026-12-17T08:03:00Z", "en")).toBe("17/12/2026, 1:03 pm");
    expect(createdDates(rows)).toEqual([{ date: "2026-12-17", n: 3 }, { date: "2026-12-16", n: 1 }]);
    for (const { date, n } of createdDates(rows)) expect(applyFilters(rows, { ...NO_FILTERS, created: date }, "x")).toHaveLength(n);
  });
  it("the reply limit is exactly the backend's 1000", () => {
    expect(TEXT_LIMIT).toBe(1000);
    expect(en.errors.text_too_long).toContain("1,000");
    expect(en.handover.composer.label).toContain("{max}");
  });
});
