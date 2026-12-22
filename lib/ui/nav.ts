import type { Role } from "@/lib/shared/roles";

export type NavKey = "dashboard" | "appointments" | "patients" | "doctors" | "handovers" | "whatsapp" | "reports" | "audit" | "settings" | "gallery";
export type NavItem = { key: NavKey; href: string; group: "frontDesk" | "messaging" | "oversight"; minRole?: Role };

export const NAV: NavItem[] = [
  { key: "dashboard", href: "/dashboard", group: "frontDesk" },
  { key: "appointments", href: "/appointments", group: "frontDesk" },
  { key: "patients", href: "/patients", group: "frontDesk" },
  { key: "doctors", href: "/doctors", group: "frontDesk" },
  { key: "handovers", href: "/handovers", group: "messaging" },
  { key: "whatsapp", href: "/whatsapp", group: "messaging" },
  { key: "reports", href: "/reports", group: "oversight" },
  { key: "audit", href: "/audit", group: "oversight" },
  { key: "settings", href: "/settings", group: "oversight" },
  { key: "gallery", href: "/gallery", group: "oversight" },
];
export const BOTTOM_TABS: NavKey[] = ["dashboard", "appointments", "handovers", "whatsapp"];

// Which roadmap step builds each section, and the existing backend routes it will use.
// Reports and audit logs have no backend route today (plan v2, gaps).
export const SECTION_INFO: Record<Exclude<NavKey, "dashboard" | "gallery" | "appointments" | "patients" | "doctors" | "handovers" | "whatsapp" | "settings">, { step: string | null; routes: string[] }> = {
  reports: { step: null, routes: [] },
  audit: { step: null, routes: [] },
};
