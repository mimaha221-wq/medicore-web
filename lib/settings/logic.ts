import type { components } from "@/lib/api/schema";
import { hasRole, type Role } from "@/lib/shared/roles";

// Booking rules as the backend returns them (medicore/api/staff.py PolicyOut).
export type Policy = components["schemas"]["PolicyOut"];
export type PolicyBody = components["schemas"]["PolicyIn"];

// The editable numbers and their limits, copied from PolicyIn (Field ge/le) and the
// booking_policies check constraints. The backend checks them again.
export const POLICY_NUMBERS = [
  { key: "hold_minutes", min: 2, max: 60 },
  { key: "min_notice_minutes", min: 0, max: 10080 },
  { key: "horizon_days", min: 1, max: 180 },
  { key: "max_active_per_phone_per_day", min: 1, max: 20 },
  { key: "offer_count", min: 1, max: 10 },
] as const;
export type NumberKey = (typeof POLICY_NUMBERS)[number]["key"];
export type PolicyForm = Record<NumberKey, string>;

// Pilot rule (6 Dec 2026): staff approve every AI booking. These two are shown
// read only and always saved with the value the backend already has.
export const LOCKED_FLAGS = ["approval_required", "auto_confirm_enabled"] as const;

export const DEPT_CODE_MAX = 32; // departments.code is VARCHAR(32)

export function policyLabel(p: Pick<Policy, "department_code">): string | null {
  return p.department_code ?? null; // null = hospital-wide rules
}

/** Hospital-wide rules first, then departments by code. */
export function sortPolicies(rows: readonly Policy[]): Policy[] {
  return [...rows].sort((a, b) => {
    if (!a.department_code) return -1;
    if (!b.department_code) return 1;
    return a.department_code.localeCompare(b.department_code);
  });
}

export function formFrom(p: Policy): PolicyForm {
  return Object.fromEntries(POLICY_NUMBERS.map(({ key }) => [key, String(p[key])])) as PolicyForm;
}

/** Field name -> "range" problem, or an empty object when the form is valid. */
export function formProblems(f: PolicyForm): Partial<Record<NumberKey, "range">> {
  const out: Partial<Record<NumberKey, "range">> = {};
  for (const { key, min, max } of POLICY_NUMBERS) {
    const v = f[key].trim();
    const n = Number(v);
    if (!/^\d+$/.test(v) || n < min || n > max) out[key] = "range";
  }
  return out;
}

export function deptCodeProblem(code: string, existing: readonly Policy[]): "empty" | "too_long" | "exists" | null {
  const c = code.trim();
  if (!c) return "empty";
  if (c.length > DEPT_CODE_MAX) return "too_long";
  if (existing.some((p) => p.department_code?.toUpperCase() === c.toUpperCase())) return "exists";
  return null;
}

/** The full body the PUT route needs: it replaces every rule, so locked flags are copied unchanged. */
export function bodyFor(base: Pick<Policy, "approval_required" | "auto_confirm_enabled">, f: PolicyForm, departmentCode: string | null): PolicyBody {
  const nums = Object.fromEntries(POLICY_NUMBERS.map(({ key }) => [key, Number(f[key].trim())])) as Record<NumberKey, number>;
  return {
    department_code: departmentCode ? departmentCode.trim().toUpperCase() : null,
    approval_required: base.approval_required,
    auto_confirm_enabled: base.auto_confirm_enabled,
    ...nums,
  };
}

/** What changes, for the confirmation dialog. */
export function changes(before: Policy | null, body: PolicyBody): { key: NumberKey; from: number | null; to: number }[] {
  return POLICY_NUMBERS.map(({ key }) => ({ key, from: before ? before[key] : null, to: body[key] }))
    .filter((c) => c.from !== c.to);
}

export function canEditRules(roles: readonly Role[]): boolean {
  return hasRole(roles, "admin");
}

// Settings sections and who may see them (the backend decides what each role may read or change).
export const SECTIONS = [
  { key: "booking", min: "receptionist" },
  { key: "handovers", min: "supervisor" },
  { key: "whatsapp", min: "supervisor" },
  { key: "access", min: "receptionist" },
  { key: "region", min: "receptionist" },
  { key: "system", min: "receptionist" },
  { key: "notAvailable", min: "receptionist" },
] as const satisfies readonly { key: string; min: Role }[];
export type SectionKey = (typeof SECTIONS)[number]["key"];

export function visibleSections(roles: readonly Role[]): SectionKey[] {
  return SECTIONS.filter((s) => hasRole(roles, s.min)).map((s) => s.key);
}

// What each role may do, from the backend's own route rules
// (medicore/api/staff.py, staff_whatsapp.py, staff_handoffs.py). Shown as information only.
export const ROLE_MATRIX: { key: string; min: Role }[] = [
  { key: "bookings", min: "receptionist" },
  { key: "patients", min: "receptionist" },
  { key: "handovers", min: "receptionist" },
  { key: "notSent", min: "receptionist" },
  { key: "leave", min: "supervisor" },
  { key: "takeover", min: "supervisor" },
  { key: "waStatus", min: "supervisor" },
  { key: "consent", min: "supervisor" },
  { key: "schedules", min: "admin" },
  { key: "rules", min: "admin" },
  { key: "wording", min: "admin" },
  { key: "handoffSettings", min: "admin" },
];

/** Minutes until the session (staff token) ends; 0 when already over. */
export function minutesLeft(expiresAt: number, now = Date.now()): number {
  return Math.max(0, Math.floor((expiresAt * 1000 - now) / 60_000));
}
