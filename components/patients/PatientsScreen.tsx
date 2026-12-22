"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { CalendarPlus, CircleSlash, ShieldCheck } from "lucide-react";
import { Card, CardHeader, PageHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Feedback";
import { PatientSearch } from "@/components/appointments/PatientSearch";
import { BookingSheet } from "@/components/appointments/BookingSheet";
import { PatientRecord } from "./PatientRecord";
import type { PatientItem } from "@/lib/appointments/logic";
import { topBarQuery } from "@/lib/patients/logic";
import type { Role } from "@/lib/shared/roles";

// Patients (F6). Search by mobile or MR number only (the backend has no name search).
// Each search writes a "patient.search" audit row, so it runs only on submit.
// The record (full details) is read only when a person opens it ("patient.view").
export function PatientsScreen({ roles }: { roles: Role[] }) {
  const t = useTranslations("patients");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  // Text handed over by the top-bar search. Read once, then removed from the address
  // so a reload or the back button never repeats an audited search.
  const [initial] = useState(() => topBarQuery(sp.get("q")));
  useEffect(() => { if (sp.get("q") !== null) router.replace(pathname, { scroll: false }); }, [sp, router, pathname]);

  const [open, setOpen] = useState<PatientItem | null>(null);
  const [bookFor, setBookFor] = useState<PatientItem | null>(null);
  const [doctors, setDoctors] = useState<{ id: string; name: string }[]>([]);
  const [booked, setBooked] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      {booked !== null && (
        <Alert tone="info">
          {t("booked")} <Link className="font-semibold text-blue-600 underline" href={booked ? `/${locale}/appointments?date=${booked}` : `/${locale}/appointments`}>{t("openDay")}</Link>
        </Alert>
      )}
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader title={t("searchTitle")} subtitle={t("searchSubtitle")} />
          <div className="px-5 pb-5 pt-4" data-testid="patient-search">
            <PatientSearch onPick={(p) => { setBooked(null); setOpen(p); }} pickLabel={t("openRecord")} selectedId={open?.id} initial={initial || undefined} />
          </div>
        </Card>
        <div className="flex flex-col gap-5">
          <Card className="p-5">
            <p className="flex items-center gap-2 text-[14px] font-bold text-navy-900"><ShieldCheck className="size-4 text-blue-600" aria-hidden />{t("privacyTitle")}</p>
            <ul className="mt-2 list-disc space-y-1 ps-5 text-[13px] text-ink-2">
              <li>{t("privacy.search")}</li>
              <li>{t("privacy.record")}</li>
              <li>{t("privacy.masked")}</li>
            </ul>
          </Card>
          <Card className="flex items-start gap-3 p-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[#EEF1F5] text-[#475467]"><CircleSlash className="size-4" aria-hidden /></span>
            <div className="text-[13px]" data-testid="patients-not-available">
              <p className="font-bold text-navy-900">{t("notAvailable.title")}</p>
              <p className="text-ink-2">{t("notAvailable.items")}</p>
              <p className="text-muted">{t("notAvailable.note")}</p>
            </div>
          </Card>
        </div>
      </div>

      <PatientRecord patient={open} roles={roles} onClose={() => setOpen(null)}
        onDoctors={setDoctors}
        bookAction={open && (
          <Button icon={<CalendarPlus className="size-4" aria-hidden />} onClick={() => { setBookFor(open); setOpen(null); }}>{t("book")}</Button>
        )} />
      <BookingSheet open={!!bookFor} patient={bookFor} onClose={() => setBookFor(null)} doctors={doctors}
        onBooked={(_id, date) => { setBookFor(null); setBooked(date ?? ""); }} />
    </div>
  );
}
