import { describe, it, expect } from "vitest";
import {
  bodyFor, canEditRules, changes, deptCodeProblem, formFrom, formProblems, LOCKED_FLAGS, minutesLeft, POLICY_NUMBERS,
  ROLE_MATRIX, SECTIONS, sortPolicies, visibleSections, type Policy,
} from "@/lib/settings/logic";
import { STAFF_ROUTES } from "@/lib/server/routes";
import en from "@/messages/en.json";
import ur from "@/messages/ur.json";

const p = (o: Partial<Policy> = {}): Policy => ({
  department_id: null, department_code: null, approval_required: true, auto_confirm_enabled: false,
  hold_minutes: 10, min_notice_minutes: 120, horizon_days: 30, max_active_per_phone_per_day: 3, offer_count: 3, ...o,
});

describe("booking rule limits mirror the backend (PolicyIn and the table's check constraints)", () => {
  it("has exactly the five editable numbers with the backend ranges", () => {
    expect(POLICY_NUMBERS.map((n) => [n.key, n.min, n.max])).toEqual([
      ["hold_minutes", 2, 60], ["min_notice_minutes", 0, 10080], ["horizon_days", 1, 180],
      ["max_active_per_phone_per_day", 1, 20], ["offer_count", 1, 10],
    ]);
  });
  it("accepts the edges and refuses outside, blanks, decimals and signs", () => {
    const ok = formFrom(p());
    expect(formProblems(ok)).toEqual({});
    expect(formProblems({ ...ok, hold_minutes: "2", min_notice_minutes: "0", horizon_days: "180", max_active_per_phone_per_day: "20", offer_count: "10" })).toEqual({});
    expect(formProblems({ ...ok, hold_minutes: "61" })).toEqual({ hold_minutes: "range" });
    expect(formProblems({ ...ok, hold_minutes: "1" })).toEqual({ hold_minutes: "range" });
    expect(formProblems({ ...ok, min_notice_minutes: "10081" })).toEqual({ min_notice_minutes: "range" });
    expect(formProblems({ ...ok, horizon_days: "" })).toEqual({ horizon_days: "range" });
    expect(formProblems({ ...ok, offer_count: "2.5" })).toEqual({ offer_count: "range" });
    expect(formProblems({ ...ok, max_active_per_phone_per_day: "-1" })).toEqual({ max_active_per_phone_per_day: "range" });
  });
});

describe("saving keeps the pilot locks", () => {
  it("copies approval_required and auto_confirm_enabled from the backend's current values", () => {
    const f = { ...formFrom(p()), hold_minutes: "12" };
    expect(bodyFor(p(), f, null)).toEqual({ department_code: null, approval_required: true, auto_confirm_enabled: false,
      hold_minutes: 12, min_notice_minutes: 120, horizon_days: 30, max_active_per_phone_per_day: 3, offer_count: 3 });
    // whatever the backend has is sent back unchanged (the screen never flips them)
    const odd = bodyFor(p({ approval_required: false, auto_confirm_enabled: true }), f, null);
    expect([odd.approval_required, odd.auto_confirm_enabled]).toEqual([false, true]);
    expect(LOCKED_FLAGS).toEqual(["approval_required", "auto_confirm_enabled"]);
  });
  it("upper-cases and trims a new department code", () => {
    expect(bodyFor(p(), formFrom(p()), "  gen ").department_code).toBe("GEN");
  });
  it("lists only the numbers that change", () => {
    const b = bodyFor(p(), { ...formFrom(p()), horizon_days: "14" }, null);
    expect(changes(p(), b)).toEqual([{ key: "horizon_days", from: 30, to: 14 }]);
    expect(changes(p(), bodyFor(p(), formFrom(p()), null))).toEqual([]);
    expect(changes(null, b)).toHaveLength(5);
  });
});

describe("department codes and order", () => {
  it("checks empty, length 32 and duplicates (any case)", () => {
    const rows = [p(), p({ department_code: "CARD", department_id: "x" })];
    expect(deptCodeProblem(" ", rows)).toBe("empty");
    expect(deptCodeProblem("A".repeat(33), rows)).toBe("too_long");
    expect(deptCodeProblem("card", rows)).toBe("exists");
    expect(deptCodeProblem("GEN", rows)).toBeNull();
  });
  it("puts the hospital-wide rules first, then departments by code", () => {
    const rows = [p({ department_code: "PED", department_id: "2" }), p(), p({ department_code: "CARD", department_id: "1" })];
    expect(sortPolicies(rows).map((r) => r.department_code)).toEqual([null, "CARD", "PED"]);
  });
});

describe("roles", () => {
  it("only admins may change booking rules", () => {
    expect(canEditRules(["receptionist"])).toBe(false);
    expect(canEditRules(["supervisor"])).toBe(false);
    expect(canEditRules(["admin"])).toBe(true);
  });
  it("receptionists do not see the supervisor-only sections", () => {
    expect(visibleSections(["receptionist"])).toEqual(["booking", "access", "region", "system", "notAvailable"]);
    expect(visibleSections(["supervisor"])).toEqual(SECTIONS.map((s) => s.key));
    expect(visibleSections(["admin"])).toEqual(SECTIONS.map((s) => s.key));
  });
  it("the settings screen uses only routes already in the BFF allowlist, and adds none", () => {
    const listed = new Set(STAFF_ROUTES.map(([m, path]) => `${m} ${path}`));
    for (const r of ["GET /booking-policies", "PUT /booking-policies", "GET /whatsapp/handoff-settings", "PUT /whatsapp/handoff-settings",
      "GET /whatsapp/sending", "GET /whatsapp/reminders"]) expect(listed.has(r), r).toBe(true);
    expect(STAFF_ROUTES).toHaveLength(55);
  });
  it("the role table has a label in both languages for every row", () => {
    for (const m of ROLE_MATRIX) {
      expect((en.settings.access.matrix as Record<string, string>)[m.key], m.key).toBeTruthy();
      expect((ur.settings.access.matrix as Record<string, string>)[m.key], m.key).toBeTruthy();
    }
  });
});

describe("session time", () => {
  it("counts whole minutes left and never goes below zero", () => {
    const now = Date.UTC(2026, 11, 17, 10, 0, 0);
    expect(minutesLeft(now / 1000 + 3600, now)).toBe(60);
    expect(minutesLeft(now / 1000 + 59, now)).toBe(0);
    expect(minutesLeft(now / 1000 - 10, now)).toBe(0);
  });
});
