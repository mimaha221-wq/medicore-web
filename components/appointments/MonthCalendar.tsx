"use client";
import { useLocale, useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/Feedback";
import { countByStatus, dateLabel, pktDate, type Appointment } from "@/lib/appointments/logic";
import { closuresOn, monthGrid, type Closure } from "@/lib/dashboard/logic";
import { cn } from "@/lib/ui/cn";

// Month view: one list call per day of the month (the backend has no date-range route).
// Shows per-day counts by status and hospital closures. A day opens the Day view.
// Never opens a booking from here, so no audited detail read happens.
export function MonthCalendar({ month, data, loading, error, closures, onPickDay }: {
  month: string; data: Record<string, Appointment[] | undefined>; loading: Record<string, boolean>; error: Record<string, boolean>;
  closures: readonly Closure[] | undefined; onPickDay: (d: string) => void;
}) {
  const locale = useLocale();
  const t = useTranslations("appt.month");
  const today = pktDate();
  const weeks = monthGrid(month);
  // Weekday names from a known Monday (2026-01-05), in the page language.
  const names = Array.from({ length: 7 }, (_, i) => `2026-01-${String(5 + i).padStart(2, "0")}`);
  return (
    <div className="px-2 pb-3 pt-2 sm:px-4" data-testid="month-calendar" data-month={month.slice(0, 7)}>
      <div role="grid" aria-label={dateLabel(month, locale, { month: "long", year: "numeric" })} className="w-full">
        <div role="row" className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {names.map((d) => (
            <div role="columnheader" key={d} className="py-1.5 text-center text-[11.5px] font-semibold text-muted sm:text-[12px]">
              {/* Urdu has no narrow weekday names (the browser falls back to Latin letters), so Urdu keeps the short names. */}
              <span className="sm:hidden">{dateLabel(d, locale, { weekday: locale === "ur" ? "short" : "narrow" })}</span>
              <span className="hidden sm:inline">{dateLabel(d, locale, { weekday: "short" })}</span>
            </div>
          ))}
        </div>
        {weeks.map((w) => (
          <div role="row" key={w[0].date} className="grid grid-cols-7 gap-1 sm:gap-1.5 mt-1 sm:mt-1.5">
            {w.map(({ date, inMonth }) => {
              if (!inMonth) return <div role="gridcell" key={date} aria-hidden className="min-h-[52px] rounded-[10px] bg-page/50 sm:min-h-[104px]" />;
              const rows = data[date];
              const c = rows ? countByStatus(rows) : null;
              const closed = closuresOn(date, closures);
              const isToday = date === today;
              const name = closed.length ? (locale === "ur" && closed[0].name_ur ? closed[0].name_ur : closed[0].name_en) : null;
              const label = `${dateLabel(date, locale, { weekday: "long", day: "numeric", month: "long" })}: ${
                loading[date] ? t("loading") : error[date] ? t("error") : t("count", { n: c?.total ?? 0 })}${name ? ` · ${t("closed")}: ${name}` : ""}`;
              return (
                <div role="gridcell" key={date}>
                  <button type="button" onClick={() => onPickDay(date)} data-day={date} data-total={c?.total ?? ""}
                    className={cn("flex h-full min-h-[52px] w-full flex-col items-stretch gap-1 rounded-[10px] border p-1 text-start transition-colors hover:border-blue-600 hover:bg-ice focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 sm:min-h-[104px] sm:p-2",
                      isToday ? "border-blue-600 bg-ice" : "border-line bg-white", closed.length > 0 && !isToday && "border-[#F3B8B2] bg-[#FEF3F2]")}>
                    <span className="sr-only">{label}</span>
                    <span aria-hidden className="flex items-center justify-between gap-1">
                      <span className={cn("text-[13px] font-extrabold ltr-text sm:text-[14px]", isToday ? "text-blue-600" : "text-navy-900")}>{Number(date.slice(8))}</span>
                      {loading[date] ? <Skeleton className="h-4 w-5" />
                        : error[date] ? <span className="text-[11px] font-bold text-[#B42318]">!</span>
                        : c && c.total > 0 && <span className="rounded-full bg-navy-900 px-1.5 text-[11px] font-bold text-white ltr-text tabular" data-count>{c.total}</span>}
                    </span>
                    {c && c.total > 0 && (
                      <span aria-hidden className="hidden flex-col gap-0.5 text-[11.5px] leading-tight sm:flex">
                        {c.confirmed > 0 && <span className="flex items-center gap-1 text-[#1D5FC4]"><span className="size-1.5 shrink-0 rounded-full bg-[#1D63D6]" aria-hidden />{t("confirmed", { n: c.confirmed })}</span>}
                        {c.pending > 0 && <span className="flex items-center gap-1 text-[#8A5300]"><span className="size-1.5 shrink-0 rounded-full bg-[#E0A100]" aria-hidden />{t("pending", { n: c.pending })}</span>}
                        {c.done > 0 && <span className="flex items-center gap-1 text-[#067647]"><span className="size-1.5 shrink-0 rounded-full bg-[#12B76A]" aria-hidden />{t("done", { n: c.done })}</span>}
                        {c.cancelled > 0 && <span className="flex items-center gap-1 text-muted"><span className="size-1.5 shrink-0 rounded-full bg-[#98A2B3]" aria-hidden />{t("cancelled", { n: c.cancelled })}</span>}
                      </span>
                    )}
                    {c && c.total > 0 && (
                      <span className="flex gap-0.5 sm:hidden" aria-hidden>
                        {c.pending > 0 && <span className="size-1.5 rounded-full bg-[#E0A100]" />}
                        {c.confirmed > 0 && <span className="size-1.5 rounded-full bg-[#1D63D6]" />}
                      </span>
                    )}
                    {name && <span aria-hidden className="mt-auto text-[10.5px] font-bold leading-tight text-[#B42318] sm:truncate sm:text-[11.5px]" title={name}>
                      <span className="sm:hidden">{t("closedShort")}</span><span className="hidden sm:inline">{name}</span></span>}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
