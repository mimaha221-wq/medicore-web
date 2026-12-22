"use client";
import { useLocale, useTranslations } from "next-intl";
import { STATUS_TONE } from "@/components/ui/StatusChip";
import { Skeleton } from "@/components/ui/Feedback";
import { dateLabel, pktDate, sortBySlot, timeLabel, type Appointment } from "@/lib/appointments/logic";
import { cn } from "@/lib/ui/cn";

const BAR: Record<string, string> = {
  confirmed: "border-s-[#1D63D6] bg-[#F2F7FF]", pending: "border-s-[#E0A100] bg-[#FFF8EB]", done: "border-s-[#98A2B3] bg-[#F6F8FB]",
  red: "border-s-[#D92D20] bg-[#FEF3F2]", ok: "border-s-[#12B76A] bg-[#F0FAF5]", ai: "border-s-[#0B6577] bg-[#EEF8FA]", walk: "border-s-[#1C3767] bg-[#F2F5FA]", emg: "border-s-[#C0362C] bg-[#FEF3F2]",
};

export function WeekCalendar({ days, data, loading, onOpen, onPickDay }: {
  days: string[]; data: (Appointment[] | undefined)[]; loading: boolean[]; onOpen: (id: string) => void; onPickDay: (d: string) => void;
}) {
  const locale = useLocale();
  const t = useTranslations("appt");
  const today = pktDate();
  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[980px] grid-cols-7 divide-x divide-line rtl:divide-x-reverse">
        {days.map((d, i) => {
          const rows = sortBySlot(data[i] ?? []);
          return (
            <section key={d} aria-label={dateLabel(d, locale, { weekday: "long", day: "numeric", month: "long" })} className="min-h-[420px]">
              <button type="button" onClick={() => onPickDay(d)}
                className={cn("flex w-full items-center justify-between gap-2 border-b border-line px-3 py-2.5 text-start hover:bg-ice", d === today && "bg-ice")}>
                <span className="leading-tight">
                  <span className="block text-[12px] font-semibold text-muted">{dateLabel(d, locale, { weekday: "short" })}</span>
                  <span className={cn("block text-[18px] font-extrabold ltr-text", d === today ? "text-blue-600" : "text-navy-900")}>
                    {dateLabel(d, "en", { day: "numeric" })}
                  </span>
                </span>
                {!loading[i] && <span className="rounded-full bg-white border border-line px-2 py-0.5 text-[12px] font-bold text-ink-2 ltr-text">{rows.length}</span>}
              </button>
              <ul className="flex flex-col gap-1.5 p-2">
                {loading[i] ? <><Skeleton className="h-14" /><Skeleton className="h-14" /></> : rows.map((a) => (
                  <li key={a.id}>
                    <button type="button" onClick={() => onOpen(a.id)}
                      className={cn("w-full rounded-[10px] border border-line border-s-4 px-2.5 py-2 text-start hover:shadow-card", BAR[STATUS_TONE[a.status]])}>
                      <span className="flex items-center justify-between gap-1 text-[12px] font-bold text-navy-900">
                        <span className="ltr-text tabular">{timeLabel(a.slot_start, locale)}</span>
                        {a.token_no != null && <span className="text-blue-600">#{a.token_no}</span>}
                      </span>
                      <span className="block truncate text-[12.5px] text-ink ltr-text">{a.patient?.name_masked ?? t("noPatient")}</span>
                      <span className="block truncate text-[11.5px] text-muted ltr-text">{a.doctor}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
