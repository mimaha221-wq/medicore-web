import { LayoutDashboard, CalendarDays, Users, Stethoscope, Headset, MessageCircle, BarChart3, ScrollText, Settings, Palette } from "lucide-react";
import type { NavKey } from "@/lib/ui/nav";

export const NAV_ICON: Record<NavKey, typeof LayoutDashboard> = {
  dashboard: LayoutDashboard, appointments: CalendarDays, patients: Users, doctors: Stethoscope,
  handovers: Headset, whatsapp: MessageCircle, reports: BarChart3, audit: ScrollText, settings: Settings, gallery: Palette,
};
