import { useId, type ReactNode, type SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/ui/cn";

export function Select({ label, children, className, hideLabel, ...rest }:
  SelectHTMLAttributes<HTMLSelectElement> & { label: ReactNode; hideLabel?: boolean }) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className={cn("text-[13px] font-semibold text-navy-900", hideLabel && "sr-only")}>{label}</label>
      <div className="relative">
        <select id={id} {...rest}
          className="h-11 w-full appearance-none rounded-[10px] border border-line bg-white ps-3 pe-9 text-[14px] text-ink focus:outline-none focus:ring-4 focus:ring-blue-100 focus:border-blue-600">
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
      </div>
    </div>
  );
}

export function TextArea({ label, hint, className, maxLength, value, ...rest }:
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: ReactNode; hint?: ReactNode }) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-[13px] font-semibold text-navy-900">{label}</label>
      <textarea id={id} rows={3} maxLength={maxLength} value={value} aria-describedby={hint ? `${id}-h` : undefined} {...rest}
        className="w-full rounded-[10px] border border-line bg-white px-3 py-2.5 text-[14px] text-ink focus:outline-none focus:ring-4 focus:ring-blue-100 focus:border-blue-600" />
      <div className="flex justify-between gap-2 text-[12px] text-muted">
        <span id={`${id}-h`}>{hint}</span>
        {maxLength && typeof value === "string" && <span className="ltr-text tabular">{value.length}/{maxLength}</span>}
      </div>
    </div>
  );
}
