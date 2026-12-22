"use client";
import { useId, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarSearch, Info } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { Alert, ErrorState, Skeleton } from "@/components/ui/Feedback";
import { useAvailability, useKnownDepartmentCodes, type AvailabilityQuery } from "@/lib/appointments/api";
import { dateLabel, groupSlots, pktDate, timeLabel, type Slot } from "@/lib/appointments/logic";
import { ApiError } from "@/lib/api/errors";
import { cn } from "@/lib/ui/cn";

export function SlotPicker({ doctors, initialDoctorId, selected, onPick }: {
  doctors: { id: string; name: string }[]; initialDoctorId?: string; selected: Slot | null; onPick: (s: Slot) => void;
}) {
  const t = useTranslations("appt.slots");
  const te = useTranslations("errors");
  const locale = useLocale() as "en" | "ur";
  const id = useId();
  const codes = useKnownDepartmentCodes();
  const [dept, setDept] = useState("");
  const [doctorId, setDoctorId] = useState(initialDoctorId ?? "");
  const [from, setFrom] = useState(pktDate());
  const [days, setDays] = useState(7);
  const [walkIn, setWalkIn] = useState(false);
  const [query, setQuery] = useState<AvailabilityQuery | null>(null);
  const [need, setNeed] = useState(false);
  const avail = useAvailability(query);

  function submit(e: FormEvent) {
    e.preventDefault();
    const code = dept.trim().toUpperCase().slice(0, 32);
    if (!code && !doctorId) { setNeed(true); return; }
    setNeed(false);
    setQuery({ departmentCode: code || undefined, doctorId: doctorId || undefined, date: from, days, walkIn, language: locale });
  }
  const groups = avail.data ? groupSlots(avail.data.slots) : [];
  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-d`} className="text-[13px] font-semibold text-navy-900">{t("department")}</label>
          <input id={`${id}-d`} list={`${id}-codes`} value={dept} onChange={(e) => setDept(e.target.value)} maxLength={32} dir="ltr"
            placeholder={t("departmentPlaceholder")} autoComplete="off"
            className="h-11 rounded-[10px] border border-line bg-white px-3 text-[14px] uppercase focus:outline-none focus:ring-4 focus:ring-blue-100 focus:border-blue-600" />
          <datalist id={`${id}-codes`}>{(codes.data ?? []).map((c) => <option key={c} value={c} />)}</datalist>
        </div>
        <Select label={t("doctor")} value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
          <option value="">{t("anyDoctor")}</option>
          {doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </Select>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-f`} className="text-[13px] font-semibold text-navy-900">{t("from")}</label>
          <input id={`${id}-f`} type="date" value={from} min={pktDate()} onChange={(e) => e.target.value && setFrom(e.target.value)} dir="ltr"
            className="h-11 rounded-[10px] border border-line bg-white px-3 text-[14px] focus:outline-none focus:ring-4 focus:ring-blue-100 focus:border-blue-600" />
        </div>
        <Select label={t("days")} value={days} onChange={(e) => setDays(Number(e.target.value))}>
          {[1, 3, 7, 14, 31].map((n) => <option key={n} value={n}>{n}</option>)}
        </Select>
        <label className="sm:col-span-2 flex items-center gap-2.5 text-[13.5px] text-ink-2">
          <input type="checkbox" checked={walkIn} onChange={(e) => setWalkIn(e.target.checked)} className="size-4 accent-[#1D63D6]" />
          {t("walkIn")}
        </label>
        <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
          <Button type="submit" variant="secondary" icon={<CalendarSearch className="size-4" aria-hidden />}>{t("search")}</Button>
          {need && <span className="text-[13px] font-medium text-[#B42318]" role="alert">{t("needOne")}</span>}
        </div>
      </form>
      <p className="flex items-start gap-2 rounded-[10px] bg-page px-3 py-2 text-[12px] text-muted"><Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />{t("listNote")}</p>

      {query && (avail.isPending ? (
        <div className="grid gap-2"><Skeleton className="h-10" /><Skeleton className="h-10" /><Skeleton className="h-10" /></div>
      ) : avail.isError ? (
        <ErrorState title={te("title")} text={avail.error instanceof ApiError && avail.error.status === 422 ? t("needOne") : te(avail.error instanceof ApiError ? avail.error.key : "generic")} />
      ) : groups.length === 0 ? (
        <Alert tone="info">{t("none")}</Alert>
      ) : (
        <div className="flex flex-col gap-4" role="listbox" aria-label={t("title")}>
          {groups.map((g) => (
            <div key={g.date}>
              <p className="mb-2 text-[13px] font-bold text-navy-900">{dateLabel(g.date, locale, { weekday: "long", day: "numeric", month: "long" })}</p>
              {g.doctors.map((doc) => (
                <div key={doc.id} className="mb-3">
                  <p className="mb-1.5 text-[12.5px] font-semibold text-muted ltr-text">{doc.doctor}</p>
                  <div className="flex flex-wrap gap-2">
                    {doc.slots.map((s) => {
                      const on = selected?.start === s.start && selected?.doctor_id === s.doctor_id;
                      return (
                        <button key={s.start} type="button" role="option" aria-selected={on} onClick={() => onPick(s)} title={s.label}
                          className={cn("rounded-[10px] border px-3 py-2 text-[13px] font-semibold transition-colors",
                            on ? "border-blue-600 bg-blue-600 text-white" : "border-line bg-white text-navy-900 hover:border-blue-600 hover:bg-ice")}>
                          <span className="ltr-text tabular">{timeLabel(s.start, locale)}{s.mode === "tokens" && <>–{timeLabel(s.end, locale)}</>}</span>
                          {s.mode === "tokens" && s.tokens_left != null && (
                            <span className={cn("block text-[11px] font-medium", on ? "text-white/85" : "text-muted")}>{t("tokensLeft", { left: s.tokens_left, total: s.tokens_total ?? s.tokens_left })}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
