"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Search, ShieldCheck, UserRound } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Feedback";
import { usePatientSearch } from "@/lib/appointments/api";
import { patientQuery, type PatientItem } from "@/lib/appointments/logic";
import { ApiError } from "@/lib/api/errors";

// Search by mobile or MR number. The backend audits each search and returns masked names.
// `initial` (F6): text handed over by the top-bar search; it runs once, as that search was a deliberate submit.
export function PatientSearch({ onPick, pickLabel, selectedId, initial }: { onPick: (p: PatientItem) => void; pickLabel: string; selectedId?: string; initial?: string }) {
  const t = useTranslations("appt.findPatient");
  const te = useTranslations("errors");
  const search = usePatientSearch();
  const [value, setValue] = useState("");
  const [invalid, setInvalid] = useState(false);
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current || !initial) return;
    ran.current = true;
    setValue(initial);
    const q = patientQuery(initial);
    setInvalid(!q);
    if (q) search.mutate(q);
  }, [initial, search]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const q = patientQuery(value);
    setInvalid(!q);
    if (q) search.mutate(q);
  }
  const err = search.error instanceof ApiError ? search.error : null;
  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={submit} className="flex flex-col gap-1.5" role="search">
        <label htmlFor="patient-q" className="text-[13px] font-semibold text-navy-900">{t("label")}</label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <input id="patient-q" value={value} onChange={(e) => setValue(e.target.value)} maxLength={32} dir="ltr" autoComplete="off"
              placeholder={t("placeholder")} aria-invalid={invalid || undefined}
              className="h-11 w-full rounded-[10px] border border-line bg-white ps-10 pe-3 text-[14px] focus:outline-none focus:ring-4 focus:ring-blue-100 focus:border-blue-600" />
          </div>
          <Button type="submit" loading={search.isPending}>{t("submit")}</Button>
        </div>
        <p className="flex items-center gap-1.5 text-[12px] text-muted"><ShieldCheck className="size-3.5" aria-hidden />{t("audited")}</p>
      </form>
      {invalid && <Alert tone="warn">{t("invalid")}</Alert>}
      {err && <Alert tone="danger">{err.status === 422 ? t("invalid") : te(err.key)}</Alert>}
      {search.data && (
        <div>
          <p className="mb-2 text-[13px] font-semibold text-ink-2" role="status">{t("results", { count: search.data.length })}</p>
          <ul className="flex flex-col gap-2">
            {search.data.map((p) => (
              <li key={p.id} className={`flex items-center justify-between gap-3 rounded-[12px] border px-3.5 py-3 ${selectedId === p.id ? "border-blue-600 bg-ice" : "border-line"}`}>
                <span className="flex items-center gap-3 min-w-0">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ice text-blue-600"><UserRound className="size-4" aria-hidden /></span>
                  <span className="min-w-0 leading-tight">
                    <span className="block font-semibold text-ink ltr-text">{p.name_masked}</span>
                    <span className="block text-[12px] text-muted">
                      {p.mr_number && <span className="ltr-text">{p.mr_number}</span>}
                      {p.birth_year && <> · {t("born", { year: p.birth_year })}</>}
                      {p.has_guardian && <> · {t("guardian")}</>}
                    </span>
                  </span>
                </span>
                <Button size="sm" variant={selectedId === p.id ? "primary" : "secondary"} onClick={() => onPick(p)}>{pickLabel}</Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
