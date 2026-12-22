"use client";
import { useLocale, useTranslations } from "next-intl";
import { ChevronRight, Hash, Clock } from "lucide-react";
import { ApptSource, ApptStatus, ReasonChips } from "./Chips";
import { dateLabel, timeLabel, type Appointment } from "@/lib/appointments/logic";

function When({ a, showDate }: { a: Appointment; showDate?: boolean }) {
  const t = useTranslations("appt");
  const locale = useLocale();
  return (
    <span className="flex flex-col leading-tight">
      {showDate && <span className="text-[12px] text-muted">{dateLabel(a.slot_date, locale)}</span>}
      <span className="font-bold text-navy-900 ltr-text tabular">{timeLabel(a.slot_start, locale)}</span>
      {a.mode === "tokens" && a.token_no != null && <span className="text-[12px] font-semibold text-blue-600">{t("token", { n: a.token_no })}</span>}
    </span>
  );
}

function Patient({ a }: { a: Appointment }) {
  const t = useTranslations("appt");
  if (!a.patient) return <span className="text-muted">{t("noPatient")}</span>;
  return (
    <span className="flex flex-col leading-tight">
      <span className="font-semibold text-ink ltr-text">{a.patient.name_masked}</span>
      <span className="flex items-center gap-1.5 text-[12px] text-muted">
        {a.patient.mr_number && <span className="ltr-text">{a.patient.mr_number}</span>}
        {a.patient.is_provisional && <span className="rounded bg-[#FFF1D6] px-1.5 text-[11px] font-semibold text-[#8A5300]">{t("provisional")}</span>}
      </span>
    </span>
  );
}

export function AppointmentList({ rows, onOpen, showDate, showReasons }: {
  rows: Appointment[]; onOpen: (id: string) => void; showDate?: boolean; showReasons?: boolean;
}) {
  const t = useTranslations("appt");
  return (
    <>
      {/* Desktop / tablet table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-[14px]">
          <caption className="sr-only">{t("title")}</caption>
          <thead>
            <tr className="border-b border-line text-[12px] font-semibold uppercase tracking-[.4px] text-muted">
              <th scope="col" className="px-5 py-3 text-start">{t("cols.time")}</th>
              <th scope="col" className="px-3 py-3 text-start">{t("cols.patient")}</th>
              <th scope="col" className="px-3 py-3 text-start">{t("cols.doctor")}</th>
              <th scope="col" className="px-3 py-3 text-start hidden lg:table-cell">{t("cols.source")}</th>
              {showReasons && <th scope="col" className="px-3 py-3 text-start">{t("cols.reasons")}</th>}
              <th scope="col" className="px-3 py-3 text-start">{t("cols.status")}</th>
              <th scope="col" className="px-5 py-3"><span className="sr-only">{t("cols.actions")}</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((a) => (
              <tr key={a.id} className="group cursor-pointer hover:bg-blue-50/70" onClick={() => onOpen(a.id)}>
                <td className="px-5 py-3.5 align-middle"><When a={a} showDate={showDate} /></td>
                <td className="px-3 py-3.5"><Patient a={a} /></td>
                <td className="px-3 py-3.5">
                  <span className="flex flex-col leading-tight">
                    <span className="text-ink ltr-text">{a.doctor}</span>
                    <span className="text-[12px] text-muted">{t(`mode.${a.mode}`)}</span>
                  </span>
                </td>
                <td className="px-3 py-3.5 hidden lg:table-cell"><ApptSource source={a.source} /></td>
                {showReasons && <td className="px-3 py-3.5"><ReasonChips reasons={a.approval_reasons ?? []} /></td>}
                <td className="px-3 py-3.5"><ApptStatus status={a.status} /></td>
                <td className="px-5 py-3.5 text-end">
                  <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(a.id); }}
                    className="inline-flex h-9 items-center gap-1 rounded-[10px] px-3 text-[13px] font-semibold text-blue-600 hover:bg-ice">
                    {t("view")}<ChevronRight className="size-4 rtl:-scale-x-100" aria-hidden />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* Mobile cards */}
      <ul className="md:hidden divide-y divide-line">
        {rows.map((a) => (
          <li key={a.id}>
            <button type="button" onClick={() => onOpen(a.id)} className="flex w-full items-start gap-3 px-4 py-3.5 text-start hover:bg-blue-50/70">
              <span className="grid size-10 shrink-0 place-items-center rounded-[10px] bg-ice text-blue-600">
                {a.mode === "tokens" ? <Hash className="size-4" aria-hidden /> : <Clock className="size-4" aria-hidden />}
              </span>
              <span className="flex-1 min-w-0 flex flex-col gap-1.5">
                <span className="flex items-start justify-between gap-2"><When a={a} showDate={showDate} /><ApptStatus status={a.status} /></span>
                <Patient a={a} />
                <span className="text-[13px] text-ink-2 ltr-text">{a.doctor}</span>
                {showReasons && <ReasonChips reasons={a.approval_reasons ?? []} />}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
