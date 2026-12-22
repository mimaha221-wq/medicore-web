import { cn } from "@/lib/ui/cn";

// Colours from the approved design system. Keys are the backend's real enum values.
export type ChipTone = "confirmed" | "pending" | "done" | "red" | "ai" | "walk" | "ok" | "emg";
const TONES: Record<ChipTone, string> = {
  confirmed: "text-[#1D5FC4] bg-[#E8F1FD]",
  pending: "text-[#8A5300] bg-[#FFF1D6]",
  done: "text-[#475467] bg-[#EEF1F5]",
  red: "text-[#B42318] bg-[#FDECEA]",
  ai: "text-[#0B6577] bg-[#E1F3F7]",
  walk: "text-[#1C3767] bg-[#E4EAF5]",
  ok: "text-[#067647] bg-[#E3F5EC]",
  emg: "text-white bg-[#C0362C]",
};

export const APPOINTMENT_STATUSES = [
  "held", "pending_approval", "confirmed", "rejected", "cancelled_by_patient",
  "cancelled_by_hospital", "expired", "completed", "no_show",
] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];
export const STATUS_TONE: Record<AppointmentStatus, ChipTone> = {
  held: "pending", pending_approval: "pending", confirmed: "confirmed", rejected: "red",
  cancelled_by_patient: "red", cancelled_by_hospital: "red", expired: "done",
  completed: "ok", no_show: "done",
};
export const SOURCES = ["ai_agent", "staff", "walk_in"] as const;
export type Source = (typeof SOURCES)[number];
export const SOURCE_TONE: Record<Source, ChipTone> = { ai_agent: "ai", staff: "confirmed", walk_in: "walk" };

export function StatusChip({ tone, children, dot = true, className }:
  { tone: ChipTone; children: React.ReactNode; dot?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold leading-none whitespace-nowrap", TONES[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}
