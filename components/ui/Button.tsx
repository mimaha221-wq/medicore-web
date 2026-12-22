import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/ui/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "dangerGhost";
type Size = "md" | "sm";
const VARIANTS: Record<Variant, string> = {
  primary: "bg-blue-600 text-white hover:bg-blue-700 shadow-[0_1px_2px_rgba(29,99,214,.3)]",
  secondary: "bg-white text-navy-900 border border-line hover:bg-blue-50 hover:border-blue-100",
  ghost: "bg-transparent text-blue-600 hover:bg-ice",
  danger: "bg-[#B42318] text-white hover:bg-[#9A1D14]",
  dangerGhost: "bg-transparent text-[#B42318] hover:bg-[#FDECEA]",
};
const SIZES: Record<Size, string> = {
  md: "h-11 px-4 text-[14px] gap-2",
  sm: "h-9 px-3 text-[13px] gap-1.5",
};

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant; size?: Size; icon?: ReactNode; loading?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", icon, loading, className, children, disabled, ...rest }, ref,
) {
  return (
    <button
      ref={ref}
      type={rest.type ?? "button"}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex items-center justify-center rounded-[10px] font-semibold transition-colors",
        "disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap",
        VARIANTS[variant], SIZES[size], className,
      )}
      {...rest}
    >
      {loading ? <span className="size-4 rounded-full border-2 border-current border-e-transparent animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
});

export function IconButton({ label, children, className, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn("inline-flex size-11 items-center justify-center rounded-[10px] text-ink-2 hover:bg-ice hover:text-blue-600 transition-colors", className)}
      {...rest}
    >
      {children}
    </button>
  );
}
