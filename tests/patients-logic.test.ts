import { describe, it, expect } from "vitest";
import { ageOn, topBarQuery } from "@/lib/patients/logic";

describe("ageOn", () => {
  it("counts whole years, before and after the birthday", () => {
    expect(ageOn("1988-06-15", "2026-12-18")).toBe(38);
    expect(ageOn("1988-12-19", "2026-12-18")).toBe(37);
    expect(ageOn("1988-12-18", "2026-12-18")).toBe(38);
  });
  it("gives null for missing, malformed or future dates", () => {
    expect(ageOn(null, "2026-12-18")).toBeNull();
    expect(ageOn(undefined, "2026-12-18")).toBeNull();
    expect(ageOn("15/06/1988", "2026-12-18")).toBeNull();
    expect(ageOn("2030-01-01", "2026-12-18")).toBeNull();
  });
});

describe("topBarQuery", () => {
  it("trims and caps the text handed over from the top bar", () => {
    expect(topBarQuery("  MR-DEMO-1002 ")).toBe("MR-DEMO-1002");
    expect(topBarQuery(null)).toBe("");
    expect(topBarQuery("x".repeat(80))).toHaveLength(32);
  });
});
