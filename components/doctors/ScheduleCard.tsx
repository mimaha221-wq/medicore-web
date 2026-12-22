"use client";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarClock, Plus, Trash2 } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { Alert, EmptyState, ErrorState, Skeleton } from "@/components/ui/Feedback";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useDoctorActions, useSchedules } from "@/lib/doctors/api";
import { canEdit, EMPTY_SCHEDULE, hhmm, LIMITS, scheduleBody, scheduleProblems, sortSchedules, WEEKDAYS, weekdayDate, type Schedule, type ScheduleForm } from "@/lib/doctors/logic";
import { dateLabel } from "@/lib/appointments/logic";
import { ApiError } from "@/lib/api/errors";
import type { Role } from "@/lib/shared/roles";

// Weekly timetable. Everyone signed in can read it; only an admin can add or remove a row
// (backend: admin). Removing a row keeps existing bookings; new ones are no longer offered.
export function ScheduleCard({ doctorId, roles }: { doctorId: string; roles: Role[] }) {
  const t = useTranslations("doctors.schedule");
  const tc = useTranslations("common");
  const te = useTranslations("errors");
  const locale = useLocale();
  const q = useSchedules(doctorId);
  const { addSchedule, deleteSchedule } = useDoctorActions(doctorId);
  const admin = canEdit(roles, "schedule");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<ScheduleForm>(EMPTY_SCHEDULE);
  const [tried, setTried] = useState(false);
  const [removing, setRemoving] = useState<Schedule | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const problems = scheduleProblems(form);
  const err = (k: keyof ScheduleForm) => (tried && problems[k] ? t(`problems.${problems[k]}`, { min: LIMITS.slotMin, max: LIMITS.slotMax, cmin: LIMITS.capacityMin, cmax: LIMITS.capacityMax, len: LIMITS.location }) : undefined);
  const day = (wd: number, style: "long" | "short" = "long") => dateLabel(weekdayDate(wd), locale, { weekday: style });
  const set = (p: Partial<ScheduleForm>) => setForm({ ...form, ...p });

  async function save() {
    setTried(true); setError(null);
    if (Object.keys(problems).length) return;
    try {
      await addSchedule.mutateAsync(scheduleBody(form));
      setDone(t("added")); setAdding(false); setForm(EMPTY_SCHEDULE); setTried(false);
    } catch (e) { setError(te(e instanceof ApiError ? e.key : "generic")); }
  }
  async function remove() {
    if (!removing) return;
    setError(null);
    try { await deleteSchedule.mutateAsync(removing.id); setDone(t("removed")); }
    catch (e) { setError(te(e instanceof ApiError ? e.key : "generic")); }
    setRemoving(null);
  }

  const rows = sortSchedules(q.data ?? []);
  return (
    <Card>
      <CardHeader title={t("title")} subtitle={admin ? t("subtitleAdmin") : t("subtitleRead")} icon={<CalendarClock className="size-[18px]" aria-hidden />}
        action={admin && !adding ? <Button size="sm" variant="secondary" icon={<Plus className="size-4" aria-hidden />} onClick={() => { setAdding(true); setDone(null); }}>{t("add")}</Button> : undefined} />
      <div className="flex flex-col gap-4 px-5 pb-5 pt-4" data-testid="schedule-card">
        {done && <Alert tone="info">{done}</Alert>}
        {error && <Alert tone="danger">{error}</Alert>}
        {q.isPending ? <Skeleton className="h-24" />
          : q.isError ? <ErrorState title={t("loadError")} text={te(q.error instanceof ApiError ? q.error.key : "generic")} action={<Button size="sm" variant="secondary" onClick={() => q.refetch()}>{te("retry")}</Button>} />
          : !rows.length ? <EmptyState title={t("empty")} text={t("emptyText")} />
          : (
            <ScrollRegion label={t("title")} className="relative rounded-[12px] border border-line">
              <table className="w-full min-w-[560px] text-[13.5px]" data-testid="schedule-table">
                <thead className="bg-page text-start text-[12px] font-semibold text-muted">
                  <tr>
                    <th className="px-3 py-2 text-start">{t("cols.day")}</th>
                    <th className="px-3 py-2 text-start">{t("cols.time")}</th>
                    <th className="px-3 py-2 text-start">{t("cols.mode")}</th>
                    <th className="px-3 py-2 text-start">{t("cols.location")}</th>
                    {admin && <th className="px-3 py-2"><span className="sr-only">{t("cols.actions")}</span></th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((r) => (
                    <tr key={r.id} data-row={r.id}>
                      <td className="px-3 py-2.5 font-semibold text-navy-900">{day(r.weekday)}</td>
                      <td className="px-3 py-2.5"><span className="ltr-text tabular">{hhmm(r.start_time)}–{hhmm(r.end_time)}</span></td>
                      <td className="px-3 py-2.5 text-ink-2">{r.booking_mode === "tokens" ? t("tokens", { n: r.session_capacity ?? 0 }) : t("timed", { n: r.slot_minutes ?? 15 })}</td>
                      <td className="px-3 py-2.5 text-ink-2"><bdi>{r.location ?? "—"}</bdi></td>
                      {admin && <td className="px-3 py-2.5 text-end">
                        <Button size="sm" variant="ghost" icon={<Trash2 className="size-4" aria-hidden />} onClick={() => { setRemoving(r); setDone(null); }}
                          aria-label={t("removeLabel", { day: day(r.weekday), time: `${hhmm(r.start_time)}–${hhmm(r.end_time)}` })}>{t("remove")}</Button>
                      </td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollRegion>
          )}

        {admin && adding && (
          <form className="grid gap-3 rounded-[14px] border border-blue-100 bg-[#FAFCFF] p-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save(); }} data-testid="schedule-form" noValidate>
            <p className="text-[14px] font-bold text-navy-900 sm:col-span-2">{t("addTitle")}</p>
            <Select label={t("cols.day")} value={form.weekday} onChange={(e) => set({ weekday: e.target.value })}>
              {WEEKDAYS.map((w) => <option key={w} value={String(w)}>{day(w)}</option>)}
            </Select>
            <Select label={t("cols.mode")} value={form.mode} onChange={(e) => set({ mode: e.target.value as ScheduleForm["mode"] })}>
              <option value="timed">{t("modeTimed")}</option>
              <option value="tokens">{t("modeTokens")}</option>
            </Select>
            <Field label={t("start")} type="time" dir="ltr" value={form.start} onChange={(e) => set({ start: e.target.value })} error={err("start")} />
            <Field label={t("end")} type="time" dir="ltr" value={form.end} onChange={(e) => set({ end: e.target.value })} error={err("end")} />
            <Field label={t("slot")} inputMode="numeric" dir="ltr" value={form.slot} onChange={(e) => set({ slot: e.target.value })} error={err("slot")} hint={t("slotHint", { min: LIMITS.slotMin, max: LIMITS.slotMax })} />
            <Field label={t("capacity")} inputMode="numeric" dir="ltr" value={form.capacity} onChange={(e) => set({ capacity: e.target.value })} error={err("capacity")}
              hint={form.mode === "tokens" ? t("capacityTokens", { min: LIMITS.capacityMin, max: LIMITS.capacityMax }) : t("capacityTimed")} />
            <Field className="sm:col-span-2" label={t("location")} maxLength={LIMITS.location} value={form.location} onChange={(e) => set({ location: e.target.value })} error={err("location")} />
            <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
              <Button type="button" variant="secondary" onClick={() => { setAdding(false); setTried(false); setForm(EMPTY_SCHEDULE); }}>{tc("cancel")}</Button>
              <Button type="submit" loading={addSchedule.isPending}>{t("save")}</Button>
            </div>
          </form>
        )}
        {!admin && <p className="text-[12.5px] text-muted">{t("adminOnly")}</p>}
      </div>
      <ConfirmDialog open={!!removing} title={t("removeTitle")} confirmLabel={t("remove")} cancelLabel={tc("cancel")} danger loading={deleteSchedule.isPending}
        onCancel={() => setRemoving(null)} onConfirm={remove}>
        {removing && <p>{t("removeText", { day: day(removing.weekday), time: `${hhmm(removing.start_time)}–${hhmm(removing.end_time)}` })}</p>}
      </ConfirmDialog>
    </Card>
  );
}
