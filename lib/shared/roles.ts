// Mirrors medicore/core/auth.py:37-57 so the UI can hide what a role cannot do.
// This is a convenience only: the backend checks the role on every call.
export const ROLES = ["receptionist", "supervisor", "admin"] as const;
export type Role = (typeof ROLES)[number];
const RANK: Record<Role, number> = { receptionist: 1, supervisor: 2, admin: 3 };

export function isRole(v: unknown): v is Role {
  return typeof v === "string" && (ROLES as readonly string[]).includes(v);
}
export function rankOf(roles: readonly Role[]): number {
  return roles.reduce((m, r) => Math.max(m, RANK[r]), 0);
}
export function hasRole(roles: readonly Role[], minimum: Role): boolean {
  return rankOf(roles) >= RANK[minimum];
}
export function topRole(roles: readonly Role[]): Role {
  return [...roles].sort((a, b) => RANK[b] - RANK[a])[0] ?? "receptionist";
}
