"use client";
import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { CalendarX2 } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { Alert } from "@/components/ui/Feedback";
import { ConfirmDangerDialog } from "@/components/ui/ConfirmDangerDialog";
import { useDoctorActions, useSchedules } from "@/lib/doctors/api";
import { canEdit, hhmm, sittingStarts } from "@/lib/doctors/logic";
import { dateLabel } from "@/lib/appointments/logic";
import type { components } from "@/lib/api/schema";
import { ApiError } from "@/lib/api/errors";
import type { Role } from "@/lib/shared/roles";

// Cancel one dated clinic sitting (supervisor). The backend has no route to undo this,
// so it always goes through the typed "cannot be undone" confirmation. Start times come
// from the doctor's weekly timetable for that weekday (what the route accepts).
export function SittingCancelCard({ doctorId, roles }: { doctorId: string; roles: Role[] }) {
  const t = useTranslations("doctors.sitting");
  const te = useTranslations("errors");
  const locale = useLocale();
  const sup = canEdit(roles, "sitting");
  const sched = useSchedules(doctorId);
  const { cancelSitting } = useDoctorActions(doctorId);
  const [date, setDate] = useState("");
  const [start, setStart] = useState("");
  const [also, setAlso] = useState(false);
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<components["schemas"]["SittingOut"] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const starts = sittingStarts(sched.data ?? [], date);
  const chosen = starts.includes(start) ? start : starts[0] ?? "";

  if (!sup) return null;
  async function send() {
    setError(null);
    try {
      const r = await cancelSitting.mutateAsync({ date, start_time: chosen, cancel_bookings: also });
      setResult(r); setAlso(false);
    } catch (e) { setError(te(e instanceof ApiError ? e.key : "generic")); }
    setOpen(false);
  }
  return (
    <Card>
      <CardHeader title={t("title")} subtitle={t("subtitle")} icon={<CalendarX2 className="size-[18px]" aria-hidden />} />
      <form className="grid gap-3 px-5 pb-5 pt-4 sm:grid-cols-2" data-testid="sitting-card" noValidate
        onSubmit={(e) => { e.preventDefault(); setResult(null); if (date && chosen) setOpen(true); }}>
        {result && (
          <Alert tone="warn" className="sm:col-span-2">
            <span data-testid="sitting-result">{t("done", { date: dateLabel(result.session_date, locale, { weekday: "long", day: "numeric", month: "long" }), time: hhmm(result.start_time), count: result.affected.count, cancelled: result.affected.cancelled })}</span>{" "}
            <Link className="font-semibold underline" href={`/${locale}/appointments?date=${result.session_date}`}>{t("openDay")}</Link>
          </Alert>
        )}
        {error && <Alert tone="danger" className="sm:col-span-2">{error}</Alert>}
        <Field label={t("date")} type="date" dir="ltr" value={date} onChange={(e) => { setDate(e.target.value); setStart(""); }} />
        <Select label={t("start")} value={chosen} onChange={(e) => setStart(e.target.value)} disabled={!starts.length}>
          {!starts.length ? <option value="">{date ? t("noClinic") : t("pickDate")}</option>
            : starts.map((s) => <option key={s} value={s}>{hhmm(s)}</option>)}
        </Select>
        <label className="flex items-start gap-2 rounded-[10px] border border-[#F3B8B2] bg-[#FEF3F2] px-3 py-2.5 text-[13.5px] sm:col-span-2">
          <input type="checkbox" className="mt-0.5 size-4 accent-[#D92D20]" checked={also} onChange={(e) => setAlso(e.target.checked)} data-testid="sitting-cancel-bookings" />
          <span><b className="text-[#B42318]">{t("cancelBookings")}</b><span className="block text-[12.5px] text-ink-2">{t("cancelBookingsHint")}</span></span>
        </label>
        <div className="flex justify-end sm:col-span-2">
          <Button type="submit" variant="danger" disabled={!date || !chosen}>{t("submit")}</Button>
        </div>
      </form>
      <ConfirmDangerDialog open={open} title={t("dangerTitle")} expected={date} confirmLabel={t("submit")} loading={cancelSitting.isPending}
        onCancel={() => setOpen(false)} onConfirm={send}>
        <p>{t(also ? "dangerTextAlso" : "dangerText", { date: date ? dateLabel(date, locale, { weekday: "long", day: "numeric", month: "long" }) : "", time: hhmm(chosen) })}</p>
      </ConfirmDangerDialog>
    </Card>
  );
}
