"use client";
import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Plane, Plus, Trash2 } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { TextArea } from "@/components/ui/Select";
import { Alert, EmptyState, ErrorState, Skeleton } from "@/components/ui/Feedback";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ConfirmDangerDialog } from "@/components/ui/ConfirmDangerDialog";
import { useDoctorActions, useLeave } from "@/lib/doctors/api";
import { canEdit, LIMITS, leaveBody, leaveProblems, type Affected, type Leave, type LeaveForm } from "@/lib/doctors/logic";
import { dateTimeLabel, pktDate } from "@/lib/appointments/logic";
import { ApiError } from "@/lib/api/errors";
import type { Role } from "@/lib/shared/roles";

const EMPTY: LeaveForm = { fromDate: "", fromTime: "09:00", toDate: "", toTime: "17:00", reason: "", cancel: false };

// Doctor leave. Read: everyone; add/remove: supervisor. Adding leave reports the active
// bookings inside it. "Also cancel affected bookings" cancels them in the same step and
// cannot be undone, so it is off by default and needs a typed confirmation.
export function LeaveCard({ doctorId, roles }: { doctorId: string; roles: Role[] }) {
  const t = useTranslations("doctors.leave");
  const tc = useTranslations("common");
  const te = useTranslations("errors");
  const locale = useLocale();
  const q = useLeave(doctorId);
  const { addLeave, deleteLeave } = useDoctorActions(doctorId);
  const sup = canEdit(roles, "leave");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<LeaveForm>(EMPTY);
  const [tried, setTried] = useState(false);
  const [danger, setDanger] = useState(false);
  const [removing, setRemoving] = useState<Leave | null>(null);
  const [result, setResult] = useState<{ affected: Affected | null | undefined; from: string } | null>(null);
  const [removed, setRemoved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const problems = leaveProblems(form);
  const err = (k: keyof LeaveForm) => (tried && problems[k] ? t(`problems.${problems[k]}`, { len: LIMITS.reason }) : undefined);
  const set = (p: Partial<LeaveForm>) => setForm({ ...form, ...p });

  async function send() {
    setError(null);
    try {
      const r = await addLeave.mutateAsync(leaveBody(form));
      setResult({ affected: r.affected, from: form.fromDate }); setAdding(false); setForm(EMPTY); setTried(false);
    } catch (e) { setError(te(e instanceof ApiError ? e.key : "generic")); }
    setDanger(false);
  }
  function submit() {
    setTried(true); setResult(null); setRemoved(false);
    if (Object.keys(problems).length) return;
    if (form.cancel) setDanger(true); else send();
  }
  async function remove() {
    if (!removing) return;
    setError(null);
    try { await deleteLeave.mutateAsync(removing.id); setRemoved(true); setResult(null); }
    catch (e) { setError(te(e instanceof ApiError ? e.key : "generic")); }
    setRemoving(null);
  }
  const today = pktDate();
  const rows = [...(q.data ?? [])].sort((a, b) => b.starts_at.localeCompare(a.starts_at));
  const range = (l: Leave) => `${dateTimeLabel(l.starts_at, locale)} – ${dateTimeLabel(l.ends_at, locale)}`;
  return (
    <Card>
      <CardHeader title={t("title")} subtitle={t("subtitle")} icon={<Plane className="size-[18px]" aria-hidden />}
        action={sup && !adding ? <Button size="sm" variant="secondary" icon={<Plus className="size-4" aria-hidden />} onClick={() => { setAdding(true); setResult(null); setRemoved(false); }}>{t("add")}</Button> : undefined} />
      <div className="flex flex-col gap-4 px-5 pb-5 pt-4" data-testid="leave-card">
        {result && (
          <Alert tone={result.affected?.cancelled ? "warn" : "info"}>
            <span data-testid="leave-result">{t("added", { count: result.affected?.count ?? 0, cancelled: result.affected?.cancelled ?? 0 })}</span>{" "}
            {(result.affected?.count ?? 0) > 0 && <Link className="font-semibold underline" href={`/${locale}/appointments?date=${result.from}`}>{t("openDay")}</Link>}
          </Alert>
        )}
        {removed && <Alert tone="info">{t("removed")}</Alert>}
        {error && <Alert tone="danger">{error}</Alert>}
        {q.isPending ? <Skeleton className="h-16" />
          : q.isError ? <ErrorState title={t("loadError")} text={te(q.error instanceof ApiError ? q.error.key : "generic")} action={<Button size="sm" variant="secondary" onClick={() => q.refetch()}>{te("retry")}</Button>} />
          : !rows.length ? <EmptyState title={t("empty")} text={t("emptyText")} />
          : (
            <ul className="divide-y divide-line rounded-[12px] border border-line" data-testid="leave-list">
              {rows.map((l) => (
                <li key={l.id} data-row={l.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-[13.5px]">
                  <span><bdi className="font-semibold text-navy-900">{range(l)}</bdi>{l.ends_at.slice(0, 10) < today && <span className="ms-2 text-[12px] text-muted">{t("past")}</span>}</span>
                  {sup && <Button size="sm" variant="ghost" icon={<Trash2 className="size-4" aria-hidden />} onClick={() => setRemoving(l)} aria-label={t("removeLabel", { range: range(l) })}>{t("remove")}</Button>}
                </li>
              ))}
            </ul>
          )}
        <p className="text-[12px] text-muted">{t("reasonHidden")}</p>

        {sup && adding && (
          <form className="grid gap-3 rounded-[14px] border border-blue-100 bg-[#FAFCFF] p-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); submit(); }} data-testid="leave-form" noValidate>
            <p className="text-[14px] font-bold text-navy-900 sm:col-span-2">{t("addTitle")}</p>
            <Field label={t("fromDate")} type="date" dir="ltr" value={form.fromDate} onChange={(e) => set({ fromDate: e.target.value })} error={err("fromDate")} />
            <Field label={t("fromTime")} type="time" dir="ltr" value={form.fromTime} onChange={(e) => set({ fromTime: e.target.value })} error={err("fromTime")} />
            <Field label={t("toDate")} type="date" dir="ltr" value={form.toDate} onChange={(e) => set({ toDate: e.target.value })} error={err("toDate")} />
            <Field label={t("toTime")} type="time" dir="ltr" value={form.toTime} onChange={(e) => set({ toTime: e.target.value })} error={err("toTime")} />
            <TextArea className="sm:col-span-2" label={t("reason")} hint={t("reasonHint")} maxLength={LIMITS.reason} value={form.reason} onChange={(e) => set({ reason: e.target.value })} />
            <p className="text-[12px] text-muted sm:col-span-2">{t("pkt")}</p>
            <label className="flex items-start gap-2 rounded-[10px] border border-[#F3B8B2] bg-[#FEF3F2] px-3 py-2.5 text-[13.5px] sm:col-span-2">
              <input type="checkbox" className="mt-0.5 size-4 accent-[#D92D20]" checked={form.cancel} onChange={(e) => set({ cancel: e.target.checked })} data-testid="leave-cancel-bookings" />
              <span><b className="text-[#B42318]">{t("cancelBookings")}</b><span className="block text-[12.5px] text-ink-2">{t("cancelBookingsHint")}</span></span>
            </label>
            <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
              <Button type="button" variant="secondary" onClick={() => { setAdding(false); setTried(false); setForm(EMPTY); }}>{tc("cancel")}</Button>
              <Button type="submit" variant={form.cancel ? "danger" : "primary"} loading={addLeave.isPending && !danger}>{form.cancel ? t("saveAndCancel") : t("save")}</Button>
            </div>
          </form>
        )}
        {!sup && <p className="text-[12.5px] text-muted">{t("supervisorOnly")}</p>}
      </div>
      <ConfirmDangerDialog open={danger} title={t("dangerTitle")} expected={form.fromDate} confirmLabel={t("saveAndCancel")} loading={addLeave.isPending}
        onCancel={() => setDanger(false)} onConfirm={send}>
        <p>{t("dangerText")}</p>
      </ConfirmDangerDialog>
      <ConfirmDialog open={!!removing} title={t("removeTitle")} confirmLabel={t("remove")} cancelLabel={tc("cancel")} danger loading={deleteLeave.isPending}
        onCancel={() => setRemoving(null)} onConfirm={remove}>
        {removing && <p>{t("removeText", { range: range(removing) })}</p>}
      </ConfirmDialog>
    </Card>
  );
}
