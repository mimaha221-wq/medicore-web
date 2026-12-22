"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "./Button";

// A small confirmation dialog for actions that change a record. Escape or
// "Cancel" closes it without doing anything; it can sit on top of a Sheet.
export function ConfirmDialog({ open, title, children, confirmLabel, cancelLabel, onConfirm, onCancel, danger, loading }: {
  open: boolean; title: ReactNode; children?: ReactNode; confirmLabel: string; cancelLabel: string;
  onConfirm: () => void; onCancel: () => void; danger?: boolean; loading?: boolean;
}) {
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    // Focus moves to "Cancel" (the safe choice) and goes back where it was when the dialog closes.
    const before = document.activeElement as HTMLElement | null;
    cancel.current?.focus();
    return () => { if (before?.isConnected) before.focus(); };
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center p-4"
      onKeyDown={(e) => {
        if (e.key === "Escape") { e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); if (!loading) onCancel(); }
        if (e.key === "Tab" && box.current) {
          e.stopPropagation(); e.nativeEvent.stopImmediatePropagation();
          const f = box.current.querySelectorAll<HTMLElement>("input:not([disabled]),select:not([disabled]),textarea:not([disabled]),button:not([disabled])");
          if (!f.length) return;
          const first = f[0], last = f[f.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      }}>
      <div className="absolute inset-0 bg-navy-900/40" onClick={() => !loading && onCancel()} aria-hidden />
      <div ref={box} role="alertdialog" aria-modal="true" aria-labelledby={`${id}-t`} aria-describedby={children ? `${id}-d` : undefined}
        className="relative w-full max-w-[440px] rounded-[18px] bg-white p-5 shadow-pop">
        <h3 id={`${id}-t`} className="title-font text-[17px] font-extrabold text-navy-900">{title}</h3>
        {children && <div id={`${id}-d`} className="mt-2 text-[14px] text-ink-2">{children}</div>}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button ref={cancel} variant="secondary" onClick={onCancel} disabled={loading}>{cancelLabel}</Button>
          <Button variant={danger ? "danger" : "primary"} onClick={onConfirm} loading={loading}>{confirmLabel}</Button>
        </div>
      </div>
    </div>
  );
}
