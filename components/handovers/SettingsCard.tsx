"use client";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Settings2, Pencil } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Alert, Skeleton } from "@/components/ui/Feedback";
import { useHandoffSettings, useSaveHandoffSettings } from "@/lib/handovers/api";
import { DESK_HOURS_MAX, pkDateTime, settingsProblem, TIMEOUT_MAX, TIMEOUT_MIN } from "@/lib/handovers/logic";
import { ApiError } from "@/lib/api/errors";
import { hasRole, type Role } from "@/lib/shared/roles";

// Supervisors see the settings; only admins can change them (the backend enforces both).
export function SettingsCard({ roles }: { roles: Role[] }) {
  const t = useTranslations("handover.settings");
  const te = useTranslations("errors");
  const locale = useLocale();
  const sup = hasRole(roles, "supervisor");
  const admin = hasRole(roles, "admin");
  const q = useHandoffSettings(sup);
  const save = useSaveHandoffSettings();
  const [editing, setEditing] = useState(false);
  const [timeout, setTimeoutValue] = useState("");
  const [desk, setDesk] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [msg, setMsg] = useState<{ tone: "info" | "danger"; text: string } | null>(null);

  if (!sup) {
    return (
      <Card className="p-4">
        <p className="flex items-center gap-2 text-[13px] text-muted"><Settings2 className="size-4" aria-hidden />{t("supervisorOnly")}</p>
      </Card>
    );
  }

  const problem = editing ? settingsProblem(timeout, desk) : null;
  const s = q.data;

  async function submit() {
    setMsg(null);
    try {
      await save.mutateAsync({ timeout_minutes: Number(timeout), desk_hours: desk.trim() || null });
      setEditing(false);
      setMsg({ tone: "info", text: t("saved") });
    } catch (e) {
      setMsg({ tone: "danger", text: te(e instanceof ApiError ? e.key : "generic") });
    } finally {
      setConfirm(false);
    }
  }

  return (
    <Card>
      <CardHeader title={t("title")} subtitle={t("subtitle")} icon={<Settings2 className="size-4" aria-hidden />}
        action={admin && s && !editing ? (
          <Button size="sm" variant="secondary" icon={<Pencil className="size-3.5" aria-hidden />}
            onClick={() => { setTimeoutValue(String(s.timeout_minutes)); setDesk(s.desk_hours ?? ""); setEditing(true); setMsg(null); }}>{t("edit")}</Button>
        ) : undefined} />
      <div className="px-5 pb-5 pt-4">
        {msg && <Alert tone={msg.tone} className="mb-3">{msg.text}</Alert>}
        {q.isPending ? <Skeleton className="h-16" /> : q.isError ? (
          <Alert tone="danger">{te(q.error instanceof ApiError ? q.error.key : "generic")}</Alert>
        ) : s && !editing ? (
          <dl className="grid gap-4 sm:grid-cols-3">
            <div><dt className="text-[12.5px] text-muted">{t("timeout")}</dt><dd className="mt-1 text-[20px] font-extrabold text-navy-900 ltr-text tabular">{s.timeout_minutes}</dd></div>
            <div><dt className="text-[12.5px] text-muted">{t("deskHours")}</dt><dd className="mt-1 text-[14px] font-semibold text-ink" dir="auto">{s.desk_hours ?? <span className="font-normal text-muted">{t("deskHoursNone")}</span>}</dd></div>
            <div><dt className="text-[12.5px] text-muted">{t("changedBy")}</dt><dd className="mt-1 text-[13.5px] text-ink-2">{s.changed_by ? <span className="ltr-text">{s.changed_by}{s.changed_at && ` · ${pkDateTime(s.changed_at, locale)}`}</span> : t("never")}</dd></div>
            {!admin && <p className="sm:col-span-3 text-[12.5px] text-muted">{t("adminOnly")}</p>}
          </dl>
        ) : s && editing ? (
          <form className="grid gap-4 sm:grid-cols-[200px_1fr]" onSubmit={(e) => { e.preventDefault(); if (!problem) setConfirm(true); }}>
            <Field label={t("timeout")} hint={t("timeoutHint")} inputMode="numeric" type="number" min={TIMEOUT_MIN} max={TIMEOUT_MAX} dir="ltr"
              value={timeout} onChange={(e) => { setTimeoutValue(e.target.value); setMsg(null); }} error={problem === "bad_timeout" ? te("bad_timeout") : undefined} />
            <Field label={t("deskHours")} hint={t("deskHoursHint")} maxLength={DESK_HOURS_MAX} dir="auto"
              value={desk} onChange={(e) => { setDesk(e.target.value); setMsg(null); }} error={problem === "bad_desk_hours" ? te("bad_desk_hours") : undefined} />
            <p className="sm:col-span-2 text-[12.5px] text-[#8A5300]">{t("wordingNote")}</p>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => { setEditing(false); setMsg(null); }}>{t("cancel")}</Button>
              <Button type="submit" disabled={!!problem}>{t("save")}</Button>
            </div>
          </form>
        ) : null}
      </div>
      <ConfirmDialog open={confirm} title={t("confirm")} confirmLabel={t("save")} cancelLabel={t("cancel")} loading={save.isPending}
        onCancel={() => setConfirm(false)} onConfirm={submit}>
        <p>{t("confirmText")}</p>
      </ConfirmDialog>
    </Card>
  );
}
