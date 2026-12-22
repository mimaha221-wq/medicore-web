"use client";
import { useId, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "./ConfirmDialog";
import { Alert } from "./Feedback";

// Before a step that cannot be undone (F6: cancel a clinic sitting, "also cancel
// bookings"): a red notice, and the person must type the exact text shown (a date,
// which reads the same in English and Urdu) before the step is sent.
export function ConfirmDangerDialog({ open, title, children, expected, confirmLabel, loading, onCancel, onConfirm }: {
  open: boolean; title: ReactNode; children?: ReactNode; expected: string; confirmLabel: string;
  loading?: boolean; onCancel: () => void; onConfirm: () => void;
}) {
  const t = useTranslations("danger");
  const tc = useTranslations("common");
  const id = useId();
  const [typed, setTyped] = useState("");
  const [tried, setTried] = useState(false);
  const close = () => { setTyped(""); setTried(false); onCancel(); };
  const ok = typed.trim() === expected;
  return (
    <ConfirmDialog open={open} title={title} danger loading={loading} confirmLabel={confirmLabel} cancelLabel={tc("cancel")}
      onCancel={close}
      onConfirm={() => { if (!ok) { setTried(true); return; } setTyped(""); setTried(false); onConfirm(); }}>
      {children}
      <Alert tone="danger" className="mt-3">{t("cannotUndo")}</Alert>
      <label htmlFor={`${id}-typed`} className="mt-3 block text-[13px] font-semibold text-navy-900">
        {t("typeToConfirm")} <span dir="ltr" className="rounded bg-page px-1.5 py-0.5 font-mono text-[12.5px]">{expected}</span>
      </label>
      <input id={`${id}-typed`} value={typed} onChange={(e) => setTyped(e.target.value)} dir="ltr" autoComplete="off" maxLength={40}
        aria-invalid={tried && !ok ? true : undefined} data-testid="danger-typed"
        className="mt-1.5 h-11 w-full rounded-[10px] border border-line bg-white px-3 font-mono text-[14px] focus:outline-none focus:ring-4 focus:ring-blue-100 focus:border-blue-600" />
      {tried && !ok && <p role="alert" className="mt-1.5 text-[12.5px] font-medium text-[#B42318]">{t("mismatch")}</p>}
    </ConfirmDialog>
  );
}
