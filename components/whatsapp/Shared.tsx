"use client";
import { useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Select } from "@/components/ui/Select";
import { Alert, ErrorState } from "@/components/ui/Feedback";
import { ApiError } from "@/lib/api/errors";
import { timeLabel } from "@/lib/appointments/logic";
import { PAUSE_REASONS } from "@/lib/whatsapp/logic";
import { useWaLabels } from "./Chips";

export type Banner = { tone: "info" | "danger" | "warn"; text: string } | null;

export function useErrorText() {
  const te = useTranslations("errors");
  return (e: unknown) => te(e instanceof ApiError ? e.key : "generic");
}

export function BannerView({ banner }: { banner: Banner }) {
  if (!banner) return null;
  return <Alert tone={banner.tone} className="mb-4">{banner.text}</Alert>;
}

export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const t = useTranslations("whatsapp");
  const err = useErrorText();
  return <ErrorState title={t("loadError")} text={err(error)} action={<Button size="sm" variant="secondary" onClick={onRetry}>{t("retry")}</Button>} />;
}

export function RefreshBar({ updatedAt, onRefresh, busy, auto = true }: { updatedAt: number; onRefresh: () => void; busy?: boolean; auto?: boolean }) {
  const t = useTranslations("whatsapp");
  const locale = useLocale();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted">
      {updatedAt > 0 && <span>{t("updated", { time: timeLabel(new Date(updatedAt).toISOString(), locale) })}</span>}
      {auto && <span>· {t("autoRefresh")}</span>}
      <Button size="sm" variant="ghost" icon={<RefreshCw className="size-3.5" aria-hidden />} onClick={onRefresh} loading={busy}>{t("refresh")}</Button>
    </div>
  );
}

/** "Pause" with a reason picked from a fixed list. Turning back on is locked elsewhere. */
export function PauseDialog({ kind, open, alreadyOff, loading, onCancel, onConfirm }: {
  kind: "sending" | "reminders"; open: boolean; alreadyOff: boolean; loading: boolean;
  onCancel: () => void; onConfirm: (reason: string) => void;
}) {
  const t = useTranslations("whatsapp");
  const tc = useTranslations("common");
  const L = useWaLabels();
  const [reason, setReason] = useState<string>(PAUSE_REASONS[0]);
  return (
    <ConfirmDialog open={open} title={kind === "sending" ? t("pause.titleSending") : t("pause.titleReminders")}
      confirmLabel={t("pause.confirm")} cancelLabel={tc("cancel")} danger loading={loading}
      onCancel={onCancel} onConfirm={() => onConfirm(reason)}>
      <p>{kind === "sending" ? t("pause.textSending") : t("pause.textReminders")}</p>
      {alreadyOff && <p className="mt-2 text-[13px] text-muted">{t("pause.alreadyOff")}</p>}
      <Select className="mt-3" label={t("pause.reasonLabel")} value={reason} onChange={(e) => setReason(e.target.value)}>
        {PAUSE_REASONS.map((r) => <option key={r} value={r}>{L.pauseReason(r)}</option>)}
      </Select>
    </ConfirmDialog>
  );
}
/** A confirm dialog with one required "I confirm" box (used before irreversible steps). */
export function CheckedConfirm({ open, title, children, box, needed, confirmLabel, loading, onCancel, onConfirm, danger, warning }: {
  open: boolean; title: ReactNode; children?: ReactNode; box?: string; needed?: string; confirmLabel: string;
  loading?: boolean; onCancel: () => void; onConfirm: () => void; danger?: boolean; warning?: ReactNode;
}) {
  const tc = useTranslations("common");
  const [checked, setChecked] = useState(false);
  const [tried, setTried] = useState(false);
  const close = () => { setChecked(false); setTried(false); onCancel(); };
  return (
    <ConfirmDialog open={open} title={title} confirmLabel={confirmLabel} cancelLabel={tc("cancel")} danger={danger} loading={loading}
      onCancel={close}
      onConfirm={() => { if (box && !checked) { setTried(true); return; } setChecked(false); setTried(false); onConfirm(); }}>
      {children}
      {warning && <Alert tone="warn" className="mt-3">{warning}</Alert>}
      {box && (
        <label className="mt-3 flex items-start gap-2 text-[13.5px] font-semibold text-navy-900">
          <input type="checkbox" className="mt-0.5 size-4 accent-blue-600" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
          <span>{box}</span>
        </label>
      )}
      {tried && !checked && needed && <p role="alert" className="mt-1.5 text-[12.5px] font-medium text-[#B42318]">{needed}</p>}
    </ConfirmDialog>
  );
}
