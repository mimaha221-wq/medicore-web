import { describe, it, expect } from "vitest";
import { hasRole, isRole, rankOf, topRole } from "@/lib/shared/roles";

describe("roles (mirror of backend core/auth.py)", () => {
  it("ranks receptionist < supervisor < admin", () => {
    expect(hasRole(["admin"], "supervisor")).toBe(true);
    expect(hasRole(["supervisor"], "admin")).toBe(false);
    expect(hasRole(["receptionist"], "receptionist")).toBe(true);
    expect(hasRole([], "receptionist")).toBe(false);
    expect(rankOf(["receptionist", "supervisor"])).toBe(2);
  });
  it("picks the highest role and recognises only known roles", () => {
    expect(topRole(["receptionist", "admin"])).toBe("admin");
    expect(isRole("admin")).toBe(true);
    expect(isRole("root")).toBe(false);
  });
});
