import type { ReactNode } from "react";
import { AlertTriangle, Info, OctagonAlert, Inbox, WifiOff } from "lucide-react";
import { cn } from "@/lib/ui/cn";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton h-4", className)} aria-hidden />;
}

type AlertTone = "info" | "warn" | "danger";
const ALERT: Record<AlertTone, { cls: string; icon: ReactNode }> = {
  info: { cls: "bg-ice text-[#1D5FC4] border-blue-100", icon: <Info className="size-4" /> },
  warn: { cls: "bg-[#FFF8EB] text-[#8A5300] border-[#F7DFAE]", icon: <AlertTriangle className="size-4" /> },
  danger: { cls: "bg-[#FDECEA] text-[#B42318] border-[#F6C9C4]", icon: <OctagonAlert className="size-4" /> },
};
export function Alert({ tone = "info", children, className }: { tone?: AlertTone; children: ReactNode; className?: string }) {
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cn("flex items-start gap-2.5 rounded-[12px] border px-3.5 py-3 text-[13.5px] font-medium", ALERT[tone].cls, className)}>
      <span className="mt-0.5 shrink-0">{ALERT[tone].icon}</span>
      <div>{children}</div>
    </div>
  );
}

export function EmptyState({ title, text, icon, action }: { title: ReactNode; text?: ReactNode; icon?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center gap-2 px-6 py-10">
      <span className="grid size-12 place-items-center rounded-full bg-ice text-blue-600">{icon ?? <Inbox className="size-5" />}</span>
      <p className="font-bold text-navy-900">{title}</p>
      {text && <p className="text-[13.5px] text-muted max-w-sm">{text}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ title, text, action }: { title: ReactNode; text?: ReactNode; action?: ReactNode }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center text-center gap-2 px-6 py-10">
      <span className="grid size-12 place-items-center rounded-full bg-[#FDECEA] text-[#B42318]"><WifiOff className="size-5" /></span>
      <p className="font-bold text-navy-900">{title}</p>
      {text && <p className="text-[13.5px] text-muted max-w-sm">{text}</p>}
      {action}
    </div>
  );
}
