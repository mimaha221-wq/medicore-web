"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/ui/cn";

// Side panel (desktop) / full-height sheet (mobile), or a centred dialog.
// Esc and the backdrop close it; focus moves in on open and returns on close.
export function Sheet({ open, onClose, title, subtitle, children, footer, variant = "side", closeLabel, wide }: {
  open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode;
  variant?: "side" | "center"; closeLabel: string; wide?: boolean;
}) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); }
      if (e.key === "Tab" && panel.current) {
        const f = panel.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; before?.focus?.(); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-navy-900/45" onClick={onClose} aria-hidden />
      <div
        ref={panel}
        role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} tabIndex={-1}
        className={cn(
          "absolute flex flex-col bg-white shadow-pop outline-none",
          variant === "side"
            ? cn("inset-y-0 end-0 w-full", wide ? "sm:w-[640px]" : "sm:w-[480px]")
            : cn("inset-x-0 bottom-0 max-h-[92dvh] rounded-t-[20px] sm:inset-auto sm:start-1/2 sm:top-1/2 sm:-translate-y-1/2 sm:rounded-[20px] sm:max-h-[88dvh]",
                wide ? "sm:w-[720px]" : "sm:w-[520px]", "sm:-translate-x-1/2 rtl:sm:translate-x-1/2"),
        )}
      >
        <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <h2 id={`${id}-t`} className="title-font text-[18px] font-extrabold text-navy-900">{title}</h2>
            {subtitle && <div className="mt-0.5 text-[12.5px] text-muted">{subtitle}</div>}
          </div>
          <button type="button" onClick={onClose} aria-label={closeLabel}
            className="grid size-10 shrink-0 place-items-center rounded-[10px] text-muted hover:bg-ice hover:text-blue-600"><X className="size-5" /></button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <footer className="border-t border-line px-5 py-3.5 bg-[#FAFCFF]">{footer}</footer>}
      </div>
    </div>
  );
}
