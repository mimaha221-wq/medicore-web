"use client";
import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Plus, ChevronLeft, ChevronRight, CalendarDays, CalendarRange, CalendarFold, ListChecks, CircleSlash, Users, ArrowLeft, Filter, X, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { Card, PageHeader } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { Alert, EmptyState, ErrorState, Skeleton } from "@/components/ui/Feedback";
import { APPOINTMENT_STATUSES } from "@/components/ui/StatusChip";
import { AppointmentList } from "./AppointmentList";
import { WeekCalendar } from "./WeekCalendar";
import { MonthCalendar } from "./MonthCalendar";
import { DetailSheet } from "./DetailSheet";
import { BookingSheet } from "./BookingSheet";
import { PatientSearch } from "./PatientSearch";
import { useAppointments, useQueue, useWeek } from "@/lib/appointments/api";
import { addDays, countByStatus, dateLabel, isIsoDate, knownDoctors, pktDate, quickFilter, sortBySlot, weekDays, type PatientItem, type Status } from "@/lib/appointments/logic";
import { ApiError } from "@/lib/api/errors";
import { useClosures } from "@/lib/dashboard/api";
import { addMonths, daysInMonth } from "@/lib/dashboard/logic";
import type { Role } from "@/lib/shared/roles";
import { cn } from "@/lib/ui/cn";

type View = "day" | "week" | "month" | "queue" | "patient";
const VIEWS: View[] = ["day", "week", "month", "queue"];

export function AppointmentsScreen({ roles }: { roles: Role[] }) {
  const t = useTranslations("appt");
  const te = useTranslations("errors");
  const ts = useTranslations("status");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();

  const view: View = (["day", "week", "month", "queue"] as const).find((v) => v === sp.get("view")) ?? "day";
  const date = isIsoDate(sp.get("date")) ? sp.get("date")! : pktDate();
  const statusParam = sp.get("status");
  const status = (APPOINTMENT_STATUSES as readonly string[]).includes(statusParam ?? "") ? (statusParam as Status) : undefined;
  const doctorParam = sp.get("doctor");
  const doctorId = doctorParam && /^[0-9a-f-]{36}$/i.test(doctorParam) ? doctorParam : undefined;

  const [open, setOpen] = useState<string | null>(null);
  const [booking, setBooking] = useState(false);
  const [quick, setQuick] = useState("");
  const [patient, setPatient] = useState<PatientItem | null>(null);
  const [finding, setFinding] = useState(false);
  const [booked, setBooked] = useState(false);

  function setParams(p: Record<string, string | undefined>) {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(p)) v ? next.set(k, v) : next.delete(k);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  }

  const effectiveView: View = patient ? "patient" : view;
  const day = useAppointments({ date, status, doctorId }, effectiveView === "day");
  const days = weekDays(date);
  const week = useWeek(days, { status, doctorId }, effectiveView === "week");
  const monthDays = daysInMonth(date);
  const month = useWeek(monthDays, { status, doctorId }, effectiveView === "month", false);
  const closures = useClosures(effectiveView === "month");
  const queue = useQueue();
  const byPatient = useAppointments({ patientId: patient?.id }, !!patient);

  const doctors = useMemo(() => knownDoctors(day.data, queue.data, ...week.map((w) => w.data), ...month.map((m) => m.data)), [day.data, queue.data, week, month]);

  const listQuery = effectiveView === "queue" ? queue : effectiveView === "patient" ? byPatient : day;
  const rows = useMemo(() => {
    const base = listQuery.data ?? [];
    const sorted = effectiveView === "queue" ? base : effectiveView === "patient" ? [...base].sort((a, b) => b.slot_start.localeCompare(a.slot_start)) : sortBySlot(base);
    return quickFilter(sorted, quick);
  }, [listQuery.data, quick, effectiveView]);
  const counts = countByStatus(day.data ?? []);
  const queueCount = queue.data?.length;

  const step = effectiveView === "week" ? 7 : 1;
  const icons = { day: CalendarDays, week: CalendarRange, month: CalendarFold, queue: ListChecks };
  const filtered = !!(status || doctorId || quick);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("title")} subtitle={t("subtitle")}
        actions={<>
          <Button variant="secondary" icon={<Users className="size-4" aria-hidden />} onClick={() => setFinding(true)}>{t("findPatient.title")}</Button>
          <Button icon={<Plus className="size-4" aria-hidden />} onClick={() => setBooking(true)}>{t("newBooking")}</Button>
        </>} />

      {booked && <Alert tone="info">{t("actions.done.book")}</Alert>}

      {effectiveView === "day" && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {([["total", counts.total, "text-navy-900"], ["confirmed", counts.confirmed, "text-[#1D5FC4]"], ["pending", counts.pending, "text-[#8A5300]"], ["done", counts.done, "text-[#067647]"]] as const).map(([k, n, c]) => (
            <div key={k} className="rounded-[14px] border border-line bg-white px-4 py-3 shadow-card">
              <p className="text-[12.5px] font-semibold text-muted">{t(`summary.${k}`)}</p>
              {day.isPending ? <Skeleton className="mt-2 h-7 w-12" /> : <p className={cn("mt-1 text-[26px] font-extrabold tracking-[-0.5px] ltr-text tabular", c)}>{n}</p>}
            </div>
          ))}
        </div>
      )}

      <Card className="overflow-hidden">
        {/* View tabs + date navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          {patient ? (
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="ghost" size="sm" icon={<ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden />} onClick={() => setPatient(null)}>{t("findPatient.back")}</Button>
              <span className="text-[14px] text-ink-2">{t("findPatient.showing")}: <b className="ltr-text text-navy-900">{patient.name_masked}</b>{patient.mr_number && <span className="ltr-text text-muted"> · {patient.mr_number}</span>}</span>
            </div>
          ) : (
            <div role="tablist" aria-label={t("title")} className="flex max-w-full overflow-x-auto rounded-[12px] bg-page p-1">
              {VIEWS.map((v) => {
                const Icon = icons[v as keyof typeof icons];
                return (
                  <button key={v} role="tab" type="button" aria-selected={view === v} onClick={() => setParams({ view: v === "day" ? undefined : v })}
                    className={cn("flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[9px] px-2.5 text-[13px] font-semibold transition-colors sm:gap-2 sm:px-3 sm:text-[13.5px]",
                      view === v ? "bg-white text-navy-900 shadow-card" : "text-muted hover:text-navy-900")}>
                    <Icon className="size-4" aria-hidden />{v === "queue" ? <><span className="sm:hidden">{t("views.queueShort")}</span><span className="hidden sm:inline">{t("views.queue")}</span></> : t(`views.${v}`)}
                    {v === "queue" && queueCount !== undefined && queueCount > 0 && (
                      <span className="rounded-full bg-[#FFF1D6] px-1.5 text-[11.5px] font-bold text-[#8A5300] ltr-text">{queueCount}</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
          {(effectiveView === "day" || effectiveView === "week" || effectiveView === "month") && (
            <div className="flex items-center gap-1.5">
              <button type="button" aria-label={effectiveView === "month" ? t("month.prev") : t("prev")} onClick={() => setParams({ date: effectiveView === "month" ? addMonths(date, -1) : addDays(date, -step) })}
                className="grid size-10 place-items-center rounded-[10px] border border-line text-ink-2 hover:bg-ice"><ChevronLeft className="size-4 rtl:-scale-x-100" /></button>
              <Button variant="secondary" size="sm" className="h-10" onClick={() => setParams({ date: undefined })}>{effectiveView === "month" ? t("month.thisMonth") : t("today")}</Button>
              <button type="button" aria-label={effectiveView === "month" ? t("month.next") : t("next")} onClick={() => setParams({ date: effectiveView === "month" ? addMonths(date, 1) : addDays(date, step) })}
                className="grid size-10 place-items-center rounded-[10px] border border-line text-ink-2 hover:bg-ice"><ChevronRight className="size-4 rtl:-scale-x-100" /></button>
              <label className="sr-only" htmlFor="appt-date">{t("pickDate")}</label>
              <input id="appt-date" type="date" value={date} dir="ltr" onChange={(e) => isIsoDate(e.target.value) && setParams({ date: e.target.value })}
                className="h-10 rounded-[10px] border border-line bg-white px-2.5 text-[13.5px] font-semibold text-navy-900 focus:outline-none focus:ring-4 focus:ring-blue-100" />
            </div>
          )}
        </div>

        {/* Filters */}
        {effectiveView !== "queue" && (
          <div className="grid gap-3 border-b border-line bg-[#FAFCFF] px-4 py-3 sm:grid-cols-[1fr_1fr_1.3fr_auto] sm:items-end sm:px-5">
            {effectiveView !== "patient" ? (
              <>
                <Select label={t("filters.status")} value={status ?? ""} onChange={(e) => setParams({ status: e.target.value || undefined })}>
                  <option value="">{t("filters.allStatuses")}</option>
                  {APPOINTMENT_STATUSES.map((s) => <option key={s} value={s}>{ts(s)}</option>)}
                </Select>
                <Select label={t("filters.doctor")} value={doctorId ?? ""} onChange={(e) => setParams({ doctor: e.target.value || undefined })}>
                  <option value="">{t("filters.allDoctors")}</option>
                  {doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </Select>
              </>
            ) : <><span /><span /></>}
            {effectiveView !== "week" && effectiveView !== "month" ? (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="appt-quick" className="text-[13px] font-semibold text-navy-900">{t("filters.quick")}</label>
                <div className="relative">
                  <Filter className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
                  <input id="appt-quick" value={quick} onChange={(e) => setQuick(e.target.value)} maxLength={60} placeholder={t("filters.quickPlaceholder")}
                    className="h-11 w-full rounded-[10px] border border-line bg-white ps-10 pe-3 text-[14px] focus:outline-none focus:ring-4 focus:ring-blue-100 focus:border-blue-600" />
                </div>
              </div>
            ) : <span />}
            {filtered && effectiveView !== "patient" ? (
              <Button variant="ghost" icon={<X className="size-4" aria-hidden />} onClick={() => { setQuick(""); setParams({ status: undefined, doctor: undefined }); }}>{t("filters.clear")}</Button>
            ) : <span />}
          </div>
        )}

        {/* Body */}
        {effectiveView === "month" ? (
          month.some((m) => m.isError) && month.every((m) => !m.isPending) && month.every((m) => m.isError) ? (
            <ErrorState title={t("loadError")} text={te(month.find((m) => m.error)?.error instanceof ApiError ? (month.find((m) => m.error)!.error as ApiError).key : "generic")}
              action={<Button size="sm" variant="secondary" onClick={() => month.forEach((m) => m.refetch())}>{te("retry")}</Button>} />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-3">
                <p className="text-[14px] font-bold text-navy-900">
                  {dateLabel(monthDays[0], locale, { month: "long", year: "numeric" })}
                  {month.every((m) => m.data) && <span className="ms-2 text-[13px] font-semibold text-muted" data-testid="month-total">{t("month.total", { n: month.reduce((n, m) => n + (m.data?.length ?? 0), 0) })}</span>}
                </p>
                <Button size="sm" variant="ghost" icon={<RefreshCw className="size-4" aria-hidden />} disabled={month.some((m) => m.isFetching)}
                  onClick={() => { month.forEach((m) => m.refetch()); closures.refetch(); }}>{t("month.refresh")}</Button>
              </div>
              {month.some((m) => m.isError) && <p className="px-5 pt-2 text-[12.5px] font-semibold text-[#B42318]" role="alert">{t("month.someFailed")}</p>}
              {closures.isError && <p className="px-5 pt-2 text-[12.5px] text-muted">{t("month.closuresUnavailable")}</p>}
              <MonthCalendar month={monthDays[0]} closures={closures.data}
                data={Object.fromEntries(monthDays.map((d, i) => [d, month[i]?.data]))}
                loading={Object.fromEntries(monthDays.map((d, i) => [d, !!month[i]?.isPending]))}
                error={Object.fromEntries(monthDays.map((d, i) => [d, !!month[i]?.isError]))}
                onPickDay={(d) => setParams({ view: undefined, date: d })} />
              <p className="px-5 pb-4 text-[12px] text-muted">{t("month.note", { n: monthDays.length })}</p>
            </>
          )
        ) : effectiveView === "week" ? (
          week.some((w) => w.isError) ? (
            <ErrorState title={t("loadError")} text={te(week.find((w) => w.error)?.error instanceof ApiError ? (week.find((w) => w.error)!.error as ApiError).key : "generic")}
              action={<Button size="sm" variant="secondary" onClick={() => week.forEach((w) => w.refetch())}>{te("retry")}</Button>} />
          ) : (
            <>
              <p className="px-5 pt-3 text-[13px] font-semibold text-ink-2">{dateLabel(days[0], locale, { day: "numeric", month: "long" })} – {dateLabel(days[6], locale, { day: "numeric", month: "long", year: "numeric" })}</p>
              <WeekCalendar days={days} data={week.map((w) => w.data)} loading={week.map((w) => w.isPending)} onOpen={setOpen}
                onPickDay={(d) => setParams({ view: undefined, date: d })} />
            </>
          )
        ) : listQuery.isPending ? (
          <div className="flex flex-col gap-3 p-5" aria-busy="true">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : listQuery.isError ? (
          <ErrorState title={t("loadError")} text={te(listQuery.error instanceof ApiError ? listQuery.error.key : "generic")}
            action={<Button size="sm" variant="secondary" onClick={() => listQuery.refetch()}>{te("retry")}</Button>} />
        ) : rows.length === 0 ? (
          effectiveView === "queue" ? <EmptyState title={t("empty.queue")} text={t("empty.queueText")} />
            : effectiveView === "patient" ? <EmptyState title={t("empty.patient")} />
            : <EmptyState title={t("empty.day")} text={t("empty.dayText")} icon={<CalendarDays className="size-5" />} />
        ) : (
          <>
            {effectiveView === "queue" && <p className="px-5 pt-3 text-[12.5px] text-muted">{t("queueNote")}</p>}
            <AppointmentList rows={rows} onOpen={setOpen} showReasons={effectiveView === "queue"} showDate={effectiveView !== "day"} />
          </>
        )}
      </Card>

      <Card className="flex items-start gap-3 p-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[#EEF1F5] text-[#475467]"><CircleSlash className="size-4" aria-hidden /></span>
        <div className="text-[13px]">
          <p className="font-bold text-navy-900">{t("notAvailable.title")}</p>
          <p className="text-ink-2">{t("notAvailable.items")}</p>
          <p className="text-muted">{t("notAvailable.note")}</p>
        </div>
      </Card>

      <DetailSheet id={open} roles={roles} doctors={doctors} onClose={() => setOpen(null)} onSwitch={setOpen} />
      <BookingSheet open={booking} onClose={() => setBooking(false)} doctors={doctors}
        onBooked={(id) => { setBooking(false); setBooked(true); setOpen(id); }} />
      <FindPatientSheet open={finding} onClose={() => setFinding(false)} onPick={(p) => { setPatient(p); setFinding(false); setQuick(""); }} />
    </div>
  );
}

function FindPatientSheet({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (p: PatientItem) => void }) {
  const t = useTranslations("appt");
  return (
    <Sheet open={open} onClose={onClose} title={t("findPatient.title")} closeLabel={t("detail.close")}>
      <PatientSearch onPick={onPick} pickLabel={t("findPatient.showBookings")} />
    </Sheet>
  );
}
