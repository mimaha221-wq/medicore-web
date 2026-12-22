import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/ui/cn";

export function Card({ className, ...rest }: HTMLAttributes<HTMLElement>) {
  return <section className={cn("rounded-[16px] bg-white border border-line shadow-card", className)} {...rest} />;
}

export function CardHeader({ title, icon, action, subtitle }:
  { title: ReactNode; icon?: ReactNode; action?: ReactNode; subtitle?: ReactNode }) {
  return (
    <header className="flex items-start justify-between gap-3 px-5 pt-5">
      <div className="flex items-start gap-3 min-w-0">
        {icon && <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-ice text-blue-600">{icon}</span>}
        <div className="min-w-0">
          <h2 className="text-[15px] font-bold text-navy-900">{title}</h2>
          {subtitle && <p className="text-[13px] text-muted mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {action}
    </header>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div>
        <h1 className="title-font text-[26px] font-extrabold tracking-[-0.5px] text-navy-900">{title}</h1>
        {subtitle && <p className="mt-1 text-[14px] text-muted max-w-2xl">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
