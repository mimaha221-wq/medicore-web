"use client";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Search, Info } from "lucide-react";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { useAvailability, useKnownDepartmentCodes, useWeek } from "@/lib/appointments/api";
import { pktDate } from "@/lib/appointments/logic";
import { nextDays } from "@/lib/dashboard/logic";
import { doctorChoices } from "@/lib/doctors/logic";

// The backend has no doctor list. Doctors come only from what it already returns:
// bookings in the next 7 days (the dashboard's list calls, shared cache) and an
// availability lookup by department code (as in F1 booking). Both are list reads, not audited.
export function DoctorPicker({ value, onChange, onKnown }: {
  value: string | null; onChange: (id: string | null) => void; onKnown?: (d: { id: string; name: string }[]) => void;
}) {
  const t = useTranslations("doctors.picker");
  const locale = useLocale();
  const week = useWeek(nextDays(pktDate(), 7), {});
  const codes = useKnownDepartmentCodes();
  const [code, setCode] = useState("");
  const [lookup, setLookup] = useState<string | null>(null);
  const avail = useAvailability(lookup ? { departmentCode: lookup, date: pktDate(), days: 14, walkIn: false, language: locale === "ur" ? "ur" : "en" } : null);
  const lists = week.map((w) => w.data);
  const fresh = doctorChoices(...lists, avail.data?.slots);
  const sig = fresh.map((d) => `${d.id}:${d.name}`).join("|");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const choices = useMemo(() => fresh, [sig]);
  useEffect(() => { onKnown?.(choices); }, [choices, onKnown]);
  const loading = week.some((w) => w.isPending);
  function find(e: FormEvent) {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (/^[A-Z0-9_]{1,32}$/.test(c)) setLookup(c);
  }
  const selectedKnown = !value || choices.some((c) => c.id === value);
  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:items-end" data-testid="doctor-picker">
      <Select label={t("label")} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} disabled={loading && !choices.length}>
        <option value="">{loading ? t("loading") : choices.length ? t("choose") : t("none")}</option>
        {!selectedKnown && value && <option value={value}>{t("selected")}</option>}
        {choices.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
      </Select>
      <form onSubmit={find} className="flex flex-col gap-1.5">
        <label htmlFor="doc-dept" className="text-[13px] font-semibold text-navy-900">{t("byDept")}</label>
        <div className="flex gap-2">
          <input id="doc-dept" list="doc-dept-codes" value={code} onChange={(e) => setCode(e.target.value)} maxLength={32} dir="ltr" autoComplete="off"
            placeholder="GEN" className="h-11 min-w-0 flex-1 rounded-[10px] border border-line bg-white px-3 text-[14px] uppercase focus:outline-none focus:ring-4 focus:ring-blue-100 focus:border-blue-600" />
          <datalist id="doc-dept-codes">{(codes.data ?? []).map((c) => <option key={c} value={c} />)}</datalist>
          <Button type="submit" variant="secondary" loading={avail.isFetching} icon={<Search className="size-4" aria-hidden />}>{t("find")}</Button>
        </div>
      </form>
      <p className="flex items-start gap-1.5 text-[12px] text-muted md:col-span-2">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        {lookup && avail.data ? t("found", { n: doctorChoices(avail.data.slots).length, code: lookup }) : lookup && avail.isError ? t("lookupFailed", { code: lookup }) : t("note")}
      </p>
    </div>
  );
}
