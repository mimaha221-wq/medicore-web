"use client";
import { useEffect, useMemo, type ReactNode } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { ShieldCheck } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { Skeleton } from "@/components/ui/Feedback";
import { StatusChip, STATUS_TONE } from "@/components/ui/StatusChip";
import { ErrorState } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { useAppointments } from "@/lib/appointments/api";
import { dateLabel, knownDoctors, pktDate, timeLabel, type PatientItem, type Status } from "@/lib/appointments/logic";
import { usePatientRecord } from "@/lib/patients/api";
import { ageOn } from "@/lib/patients/logic";
import { ApiError } from "@/lib/api/errors";
import type { Role } from "@/lib/shared/roles";

// The record panel. Opening it is the one audited read ("patient.view"); the bookings
// list below it is an ordinary list call (not audited). Bookings link to their day in
// Appointments, so no booking detail is opened from here.
export function PatientRecord({ patient, onClose, bookAction, onDoctors }: {
  patient: PatientItem | null; roles: Role[]; onClose: () => void; bookAction?: ReactNode;
  onDoctors: (d: { id: string; name: string }[]) => void;
}) {
  const t = useTranslations("patients");
  const te = useTranslations("errors");
  const ts = useTranslations("status");
  const tl = useTranslations("patients.languages");
  const locale = useLocale();
  const rec = usePatientRecord(patient?.id ?? null);
  const bookings = useAppointments({ patientId: patient?.id }, !!patient);
  const rows = useMemo(() => [...(bookings.data ?? [])].sort((a, b) => b.slot_start.localeCompare(a.slot_start)), [bookings.data]);
  useEffect(() => { onDoctors(knownDoctors(bookings.data)); }, [bookings.data, onDoctors]);
  const r = rec.data;
  const age = ageOn(r?.date_of_birth, pktDate());
  const row = (label: string, value: ReactNode, ltr = false) => (
    <div className="grid grid-cols-[minmax(110px,40%)_1fr] gap-3 px-4 py-2.5">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className={ltr ? "ltr-text text-[14px] text-ink" : "text-[14px] text-ink"}>{value}</dd>
    </div>
  );
  return (
    <Sheet open={!!patient} onClose={onClose} title={t("record.title")} closeLabel={t("record.close")} wide
      subtitle={<span className="flex items-center gap-1.5 text-[12.5px] text-muted"><ShieldCheck className="size-3.5" aria-hidden />{t("record.audited")}</span>}
      footer={<div className="flex flex-wrap justify-between gap-2"><Button variant="secondary" onClick={onClose}>{t("record.close")}</Button>{bookAction}</div>}>
      <div className="flex flex-col gap-5" data-testid="patient-record">
        {rec.isPending ? <div className="space-y-2">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-9" />)}</div>
          : rec.isError ? <ErrorState title={t("record.loadError")} text={te(rec.error instanceof ApiError ? rec.error.key : "generic")} />
          : r && (
            <dl className="divide-y divide-line rounded-[14px] border border-line">
              {row(t("record.name"), <bdi>{r.full_name}</bdi>)}
              {row(t("record.mr"), r.mr_number ?? t("record.none"), true)}
              {row(t("record.phone"), <span dir="ltr">{r.phone}</span>)}
              {row(t("record.cnic"), r.cnic_masked ? <span dir="ltr">{r.cnic_masked}</span> : t("record.none"))}
              {row(t("record.dob"), r.date_of_birth ? <>{dateLabel(r.date_of_birth, locale, { day: "numeric", month: "long", year: "numeric" })}{age !== null && <> · {t("record.age", { n: age })}</>}</> : t("record.none"))}
              {row(t("record.guardian"), r.guardian_name ? <bdi>{r.guardian_name}</bdi> : t("record.none"))}
              {row(t("record.language"), tl.has(r.preferred_language) ? tl(r.preferred_language) : r.preferred_language)}
              {row(t("record.provisional"), r.is_provisional ? t("record.provisionalYes") : t("record.provisionalNo"))}
            </dl>
          )}

        <section aria-labelledby="pt-bookings">
          <h3 id="pt-bookings" className="mb-2 text-[14px] font-bold text-navy-900">{t("record.bookings")}</h3>
          {bookings.isPending ? <Skeleton className="h-16" />
            : bookings.isError ? <p className="text-[13px] text-[#B42318]">{te(bookings.error instanceof ApiError ? bookings.error.key : "generic")}</p>
            : !rows.length ? <p className="text-[13px] text-muted">{t("record.noBookings")}</p>
            : (
              <ul className="divide-y divide-line rounded-[12px] border border-line" data-testid="patient-bookings">
                {rows.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                    <span className="min-w-0">
                      <span className="block text-[13.5px] font-semibold text-ink">
                        {dateLabel(a.slot_date, locale, { weekday: "short", day: "numeric", month: "short", year: "numeric" })} · <span className="ltr-text tabular">{timeLabel(a.slot_start, locale)}</span>
                      </span>
                      <span className="block truncate text-[12.5px] text-muted ltr-text">{a.doctor}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <StatusChip tone={STATUS_TONE[a.status as Status]}>{ts(a.status)}</StatusChip>
                      <Link className="text-[12.5px] font-semibold text-blue-600 hover:underline" href={`/${locale}/appointments?date=${a.slot_date}`}>{t("record.openDay")}</Link>
                    </span>
                  </li>
                ))}
              </ul>
            )}
        </section>
      </div>
    </Sheet>
  );
}
