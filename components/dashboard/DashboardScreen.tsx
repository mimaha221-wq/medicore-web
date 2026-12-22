"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { CalendarCheck, ListChecks, Headset, MessageSquareWarning, Clock, CalendarRange, Activity as ActivityIcon, PieChart, ArrowUpRight, ShieldCheck, Lock } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/Feedback";
import { StatusChip, STATUS_TONE, SOURCE_TONE } from "@/components/ui/StatusChip";
import { useAppointments, useQueue, useWeek } from "@/lib/appointments/api";
import { useHandoffQueue } from "@/lib/handovers/api";
import { useAlerts, useReminders, useSending, useUnsent } from "@/lib/whatsapp/api";
import { NO_UNSENT_FILTER } from "@/lib/whatsapp/logic";
import { useClosures } from "@/lib/dashboard/api";
import { usePolicies } from "@/lib/settings/api";
import {
  activityHref, buildActivity, byDoctor, closuresOn, filterActivity, nextDays, openHandoverCounts, sourceCounts, todaySchedule,
  type ActivityKind,
} from "@/lib/dashboard/logic";
import { countByStatus, dateLabel, dateTimeLabel, pktDate, timeLabel, type Status } from "@/lib/appointments/logic";
import { ApiError } from "@/lib/api/errors";
import { hasRole, type Role } from "@/lib/shared/roles";
import { cn } from "@/lib/ui/cn";

const linkCls = "inline-flex items-center gap-1 text-[13px] font-semibold text-blue-600 hover:underline";

function Kpi({ label, value, note, href, icon, tone, loading, testId }: {
  label: string; value: number | undefined; note?: string; href: string; icon: React.ReactNode; tone: "blue" | "amber" | "teal" | "red"; loading: boolean; testId: string;
}) {
  const tint = { blue: "bg-ice text-blue-600", amber: "bg-[#FFF1D6] text-[#8A5300]", teal: "bg-[#E1F3F7] text-[#0B6577]", red: "bg-[#FDECEA] text-[#B42318]" }[tone];
  return (
    <Link href={href} data-testid={testId} className="group rounded-[16px] border border-line bg-white p-4 sm:p-5 shadow-card transition-colors hover:border-blue-100 hover:bg-[#FAFCFF] focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-100">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12.5px] font-semibold text-muted sm:text-[13px]">{label}</span>
        <span className={`grid size-9 place-items-center rounded-[10px] ${tint}`}>{icon}</span>
      </div>
      {loading ? <Skeleton className="mt-3 h-8 w-16" /> : (
        <p className="mt-3 text-[30px] font-extrabold tracking-[-1px] text-navy-900 ltr-text tabular inline-block" data-value>{value ?? "—"}</p>
      )}
      {note && <p className="mt-1 text-[12px] text-muted">{note}</p>}
    </Link>
  );
}

export function DashboardScreen({ roles }: { roles: Role[] }) {
  const t = useTranslations("home");
  const te = useTranslations("errors");
  const ts = useTranslations("status");
  const tsrc = useTranslations("source");
  const locale = useLocale();
  const sup = hasRole(roles, "supervisor");
  const today = pktDate();
  const week = nextDays(today, 7);

  const todayQ = useAppointments({ date: today });
  const days = useWeek(week.slice(1), {});
  const queue = useQueue();
  const handovers = useHandoffQueue();
  const unsent = useUnsent(NO_UNSENT_FILTER);
  const alerts = useAlerts(false, sup);
  const sending = useSending(sup);
  const reminders = useReminders(sup);
  const closures = useClosures();
  const policies = usePolicies();

  const counts = todayQ.data ? countByStatus(todayQ.data) : null;
  const schedule = todaySchedule(todayQ.data);
  const ho = openHandoverCounts(handovers.data);
  const unsentOpen = unsent.data?.filter((u) => !u.acknowledged).length;
  const sameDayQueue = queue.data?.filter((a) => a.slot_date === today).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4" data-testid="kpis">
        <Kpi testId="kpi-today" label={t("kpi.today")} value={counts?.total} loading={todayQ.isPending} href={`/${locale}/appointments`}
          note={counts ? t("kpi.todayNote", { confirmed: counts.confirmed, pending: counts.pending, done: counts.done }) : undefined}
          icon={<CalendarCheck className="size-[18px]" aria-hidden />} tone="blue" />
        <Kpi testId="kpi-queue" label={t("kpi.queue")} value={queue.data?.length} loading={queue.isPending} href={`/${locale}/appointments?view=queue`}
          note={sameDayQueue !== undefined ? t("kpi.queueNote", { n: sameDayQueue }) : undefined}
          icon={<ListChecks className="size-[18px]" aria-hidden />} tone="amber" />
        <Kpi testId="kpi-handovers" label={t("kpi.handovers")} value={handovers.data ? ho.total : undefined} loading={handovers.isPending} href={`/${locale}/handovers`}
          note={handovers.data ? t("kpi.handoversNote", { urgent: ho.urgent, waiting: ho.waiting }) : undefined}
          icon={<Headset className="size-[18px]" aria-hidden />} tone="teal" />
        <Kpi testId="kpi-unsent" label={t("kpi.unsent")} value={unsentOpen} loading={unsent.isPending} href={`/${locale}/whatsapp?tab=unsent`}
          note={t("kpi.unsentNote")} icon={<MessageSquareWarning className="size-[18px]" aria-hidden />} tone="red" />
      </div>
      {[todayQ, queue, handovers, unsent].some((q) => q.isError) && (
        <ErrorState title={t("partialError")} text={te((([todayQ, queue, handovers, unsent].find((q) => q.isError)?.error) instanceof ApiError
          ? ([todayQ, queue, handovers, unsent].find((q) => q.isError)!.error as ApiError).key : "generic"))}
          action={<Button size="sm" variant="secondary" onClick={() => [todayQ, queue, handovers, unsent].forEach((q) => q.refetch())}>{te("retry")}</Button>} />
      )}

      <div className="grid gap-6 xl:grid-cols-[1.55fr_1fr]">
        {/* Today's schedule */}
        <Card aria-busy={todayQ.isPending}>
          <CardHeader title={t("schedule.title")} subtitle={dateLabel(today, locale, { weekday: "long", day: "numeric", month: "long" })}
            icon={<Clock className="size-[18px]" aria-hidden />}
            action={<Link className={linkCls} href={`/${locale}/appointments`}>{t("viewAll")}<ArrowUpRight className="size-3.5 rtl:-scale-x-100" aria-hidden /></Link>} />
          <div className="px-5 pb-5 pt-4">
            {todayQ.isPending ? <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}</div>
              : todayQ.isError ? <p className="text-[13px] text-[#B42318]">{te(todayQ.error instanceof ApiError ? todayQ.error.key : "generic")}</p>
              : !schedule.active.length ? <EmptyState title={t("schedule.empty")} text={t("schedule.emptyText")} icon={<CalendarCheck className="size-5" />} />
              : (
                <ol className="divide-y divide-line rounded-[12px] border border-line" data-testid="today-schedule">
                  {schedule.active.slice(0, 8).map((a) => (
                    <li key={a.id} data-row={a.id} className={cn("grid grid-cols-[72px_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5 sm:px-4", schedule.next?.id === a.id && "bg-ice/60")}>
                      <span className="text-[13.5px] font-bold text-navy-900 ltr-text tabular">{a.mode === "tokens" && a.token_no ? `#${a.token_no}` : timeLabel(a.slot_start, locale)}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-[14px] font-semibold text-ink ltr-text">{a.patient?.name_masked ?? t("schedule.noPatient")}</span>
                        <span className="block truncate text-[12.5px] text-muted">{a.doctor} · {tsrc(a.source)}</span>
                      </span>
                      <span className="flex flex-col items-end gap-1">
                        <StatusChip tone={STATUS_TONE[a.status as Status]}>{ts(a.status)}</StatusChip>
                        {schedule.next?.id === a.id && <span className="text-[11.5px] font-bold text-blue-600">{t("schedule.next")}</span>}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            {schedule.active.length > 8 && <p className="mt-2 text-[12.5px] text-muted">{t("schedule.more", { n: schedule.active.length - 8 })}</p>}
            <p className="mt-3 text-[12px] text-muted">{t("schedule.note")}</p>
          </div>
        </Card>

        <div className="flex flex-col gap-6">
          {/* Next 7 days */}
          <Card>
            <CardHeader title={t("week.title")} subtitle={t("week.subtitle")} icon={<CalendarRange className="size-[18px]" aria-hidden />}
              action={<Link className={linkCls} href={`/${locale}/appointments?view=month`}>{t("week.month")}<ArrowUpRight className="size-3.5 rtl:-scale-x-100" aria-hidden /></Link>} />
            <ul className="grid grid-cols-7 gap-1.5 px-5 pb-5 pt-4" data-testid="next-days">
              {week.map((d, i) => {
                const q = i === 0 ? todayQ : days[i - 1];
                const c = q.data ? countByStatus(q.data) : null;
                const closed = closuresOn(d, closures.data);
                return (
                  <li key={d}>
                    <Link href={`/${locale}/appointments?date=${d}`} data-day={d}
                      className={cn("flex h-full flex-col items-center gap-1 rounded-[12px] border px-1 py-2 text-center hover:bg-ice",
                        i === 0 ? "border-blue-600 bg-ice" : "border-line bg-white", closed.length > 0 && "border-[#F3B8B2] bg-[#FEF3F2]")}>
                      {/* Screen readers hear the full sentence; the short visible parts are hidden from them. */}
                      <span className="sr-only">{`${dateLabel(d, locale, { weekday: "long", day: "numeric", month: "long" })}: ${c ? t("week.count", { n: c.total }) : t("loading")}${closed.length ? ` · ${t("week.closed")}` : ""}`}</span>
                      <span aria-hidden className="text-[11px] font-semibold text-muted">{dateLabel(d, locale, { weekday: "short" })}</span>
                      <span aria-hidden className={cn("text-[15px] font-extrabold ltr-text", i === 0 ? "text-blue-600" : "text-navy-900")}>{Number(d.slice(8))}</span>
                      {q.isPending ? <Skeleton className="h-4 w-5" /> : q.isError ? <span aria-hidden className="text-[11px] text-[#B42318]">!</span>
                        : <span aria-hidden className="rounded-full bg-navy-900/5 px-1.5 text-[12px] font-bold text-ink-2 ltr-text tabular" data-count>{c?.total ?? 0}</span>}
                      {closed.length > 0 && <span aria-hidden className="text-[11px] font-bold text-[#B42318]">{t("week.closedShort")}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>

          {/* Today at a glance */}
          <Glance rows={todayQ.data} loading={todayQ.isPending} />
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.55fr_1fr]">
        <ActivityCard roles={roles} sources={{
          appointments: [todayQ.data, ...days.map((d) => d.data)], queue: queue.data, handovers: handovers.data,
          unsent: unsent.data, alerts: sup ? alerts.data : undefined, sending: sup ? sending.data : undefined, reminders: sup ? reminders.data : undefined,
        }} loading={todayQ.isPending || queue.isPending || handovers.isPending || unsent.isPending} />
        <Card>
          <CardHeader title={t("system.title")} icon={<ShieldCheck className="size-[18px]" aria-hidden />}
            action={<Link className={linkCls} href={`/${locale}/settings#system`}>{t("system.settings")}<ArrowUpRight className="size-3.5 rtl:-scale-x-100" aria-hidden /></Link>} />
          <div className="mx-5 mb-5 mt-4 divide-y divide-line rounded-[12px] border border-line px-4 text-[13.5px]" data-testid="system-summary">
            <dl className="divide-y divide-line">
            <div className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <dt className="text-muted">{t("system.backend")}</dt>
              <dd>{policies.isPending ? <Skeleton className="h-4 w-20" /> : policies.isError
                ? <StatusChip tone="red">{te(policies.error instanceof ApiError ? policies.error.key : "generic")}</StatusChip>
                : <StatusChip tone="ok">{t("system.connected")}</StatusChip>}</dd>
            </div>
            {sup ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 py-2.5"><dt className="text-muted">{t("system.sending")}</dt>
                  <dd>{sending.data ? <StatusChip tone={sending.data.enabled ? "red" : "done"}>{sending.data.enabled ? t("on") : t("off")}</StatusChip> : <Skeleton className="h-4 w-10" />}</dd></div>
                <div className="flex flex-wrap items-center justify-between gap-2 py-2.5"><dt className="text-muted">{t("system.reminders")}</dt>
                  <dd>{reminders.data ? <StatusChip tone={reminders.data.enabled ? "red" : "done"}>{reminders.data.enabled ? t("on") : t("off")}</StatusChip> : <Skeleton className="h-4 w-10" />}</dd></div>
                <div className="flex flex-wrap items-center justify-between gap-2 py-2.5"><dt className="text-muted">{t("system.alerts")}</dt>
                  <dd className="font-bold ltr-text tabular">{alerts.data ? alerts.data.filter((a) => !a.acknowledged).length : <Skeleton className="h-4 w-6" />}</dd></div>
              </>
            ) : null}
            </dl>
            {!sup && <p className="py-2.5 text-[12.5px] text-muted">{t("system.supervisorOnly")}</p>}
            <div className="flex items-start gap-1.5 py-2.5 text-[12.5px] text-muted"><Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />{t("system.locked")}</div>
          </div>
        </Card>
      </div>
    </div>
  );
}

function Glance({ rows, loading }: { rows: import("@/lib/appointments/logic").Appointment[] | undefined; loading: boolean }) {
  const t = useTranslations("home");
  const tsrc = useTranslations("source");
  const src = rows ? sourceCounts(rows) : null;
  const docs = rows ? byDoctor(rows) : [];
  const max = Math.max(1, ...docs.map((d) => d.count));
  return (
    <Card>
      <CardHeader title={t("glance.title")} subtitle={t("glance.subtitle")} icon={<PieChart className="size-[18px]" aria-hidden />} />
      <div className="px-5 pb-5 pt-4">
        {loading ? <Skeleton className="h-24" /> : !rows?.length ? <p className="text-[13px] text-muted">{t("glance.empty")}</p> : (
          <>
            <p className="mb-2 text-[12.5px] font-semibold text-muted">{t("glance.bySource")}</p>
            <div className="flex flex-wrap gap-2" data-testid="glance-source">
              {(["ai_agent", "staff", "walk_in"] as const).map((k) => (
                <StatusChip key={k} tone={SOURCE_TONE[k]}>{tsrc(k)} · <span className="ltr-text tabular">{src![k]}</span></StatusChip>
              ))}
            </div>
            <p className="mb-2 mt-4 text-[12.5px] font-semibold text-muted">{t("glance.byDoctor")}</p>
            <ul className="space-y-2" data-testid="glance-doctors">
              {docs.slice(0, 6).map((d) => (
                <li key={d.doctor} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-[13px]">
                  <span className="truncate text-ink-2">{d.doctor}</span>
                  <span className="font-bold text-navy-900 ltr-text tabular">{d.count}</span>
                  <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-page" aria-hidden>
                    <span className="block h-full rounded-full bg-blue-600" style={{ width: `${(d.count / max) * 100}%` }} />
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[12px] text-muted">{t("glance.note")}</p>
          </>
        )}
      </div>
    </Card>
  );
}

const KINDS: (ActivityKind | "all")[] = ["all", "booking", "handover", "message"];

function ActivityCard({ roles, sources, loading }: { roles: Role[]; sources: Parameters<typeof buildActivity>[0]; loading: boolean }) {
  const t = useTranslations("home");
  const ts = useTranslations("status");
  const th = useTranslations("handover");
  const tw = useTranslations("whatsapp");
  const locale = useLocale();
  const [kind, setKind] = useState<ActivityKind | "all">("all");
  const [limit, setLimit] = useState(12);
  const all = useMemo(() => buildActivity(sources), [sources]);
  const items = filterActivity(all, kind);
  const label = (a: (typeof all)[number]) => {
    if (a.kind === "booking") return t("activity.booking", { status: ts(a.event) });
    if (a.event === "handover_opened") return t("activity.handoverOpened", { reason: th.has(`reasons.${a.detail?.reason}`) ? th(`reasons.${a.detail?.reason}`) : a.detail?.reason ?? "" });
    if (a.event === "handover_claimed") return t("activity.handoverClaimed", { staff: a.detail?.staff ?? "" });
    if (a.kind === "message") {
      const r = a.detail?.reason ?? "";
      return t("activity.message", { reason: tw.has(`unsent.reasons.${r}`) ? tw(`unsent.reasons.${r}`) : r });
    }
    if (a.kind === "alert") return t("activity.alert", { reason: tw.has(`alerts.reasons.${a.detail?.reason}`) ? tw(`alerts.reasons.${a.detail?.reason}`) : a.detail?.reason ?? "" });
    return t(`activity.${a.event}`);
  };
  const dot = { booking: "bg-blue-600", handover: "bg-[#0B6577]", message: "bg-[#D92D20]", alert: "bg-[#D92D20]", switch: "bg-[#475467]" };
  return (
    <Card aria-busy={loading}>
      <CardHeader title={t("activity.title")} subtitle={t("activity.subtitle")} icon={<ActivityIcon className="size-[18px]" aria-hidden />} />
      <div className="px-5 pb-5 pt-4">
        <div role="radiogroup" aria-label={t("activity.filter")} className="mb-3 flex flex-wrap gap-1.5">
          {KINDS.map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => { setKind(k); setLimit(12); }}
              className={cn("h-8 rounded-full border px-3 text-[12.5px] font-semibold", kind === k ? "border-blue-600 bg-blue-600 text-white" : "border-line bg-white text-ink-2 hover:bg-ice")}>
              {t(`activity.kinds.${k}`)}
            </button>
          ))}
        </div>
        {loading ? <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10" />)}</div>
          : !items.length ? <EmptyState title={t("activity.empty")} text={t("activity.emptyText")} />
          : (
            <ol className="relative space-y-0.5" data-testid="activity">
              {items.slice(0, limit).map((a) => (
                <li key={a.key} data-kind={a.kind} data-event={a.event}>
                  <Link href={activityHref(locale, a)} className="grid grid-cols-[12px_minmax(0,1fr)_auto] items-start gap-3 rounded-[10px] px-2 py-2 hover:bg-ice">
                    <span className={cn("mt-1.5 size-2.5 rounded-full", dot[a.kind])} aria-hidden />
                    <span className="min-w-0">
                      <span className="block text-[13.5px] font-semibold text-ink">{label(a)}</span>
                      {(a.detail?.patient || a.detail?.doctor) && (
                        <span className="block truncate text-[12.5px] text-muted">
                          {a.detail?.patient && <span className="ltr-text">{a.detail.patient}</span>}{a.detail?.patient && a.detail?.doctor && " · "}{a.detail?.doctor}
                          {a.detail?.slot && <> · <bdi>{dateTimeLabel(a.detail.slot, locale)}</bdi></>}
                        </span>
                      )}
                      {a.kind === "switch" && a.detail?.staff && <span className="block text-[12.5px] text-muted ltr-text">{a.detail.staff}</span>}
                    </span>
                    <time dateTime={a.at} className="whitespace-nowrap text-[12px] text-muted">{relative(a.at, locale, t)}</time>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        {items.length > limit && <Button className="mt-2" size="sm" variant="ghost" onClick={() => setLimit(limit + 12)}>{t("activity.more", { n: items.length - limit })}</Button>}
        <p className="mt-3 text-[12px] text-muted">{hasRole(roles, "supervisor") ? t("activity.noteSup") : t("activity.noteRec")}</p>
      </div>
    </Card>
  );
}

function relative(iso: string, locale: string, t: ReturnType<typeof useTranslations>): string {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (min < 1) return t("ago.now");
  if (min < 60) return t("ago.min", { n: min });
  if (min < 24 * 60) return t("ago.hour", { n: Math.floor(min / 60) });
  return dateLabel(pktDate(new Date(iso)), locale, { day: "numeric", month: "short" });
}
