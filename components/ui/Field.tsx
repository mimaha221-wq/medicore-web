import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/ui/cn";

export function Field({ label, hint, error, icon, className, ...rest }:
  InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; hint?: ReactNode; error?: ReactNode; icon?: ReactNode }) {
  const id = useId();
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-[13px] font-semibold text-navy-900">{label}</label>
      <div className="relative">
        {icon && <span className="pointer-events-none absolute inset-y-0 start-3 grid place-items-center text-muted">{icon}</span>}
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            "h-11 w-full rounded-[10px] border bg-white px-3 text-[14px] text-ink placeholder:text-[#8A96AB]",
            "focus:outline-none focus:ring-4 focus:ring-blue-100 focus:border-blue-600",
            icon ? "ps-10" : null,
            error ? "border-[#E8A29B]" : "border-line",
          )}
          {...rest}
        />
      </div>
      {error ? <p id={`${id}-err`} className="text-[12.5px] font-medium text-[#B42318]">{error}</p>
        : hint ? <p id={`${id}-hint`} className="text-[12.5px] text-muted">{hint}</p> : null}
    </div>
  );
}
