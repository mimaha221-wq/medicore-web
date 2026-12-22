"use client";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, Info } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { TextArea } from "@/components/ui/Select";
import { Alert } from "@/components/ui/Feedback";
import { PatientSearch } from "./PatientSearch";
import { SlotPicker } from "./SlotPicker";
import { useAppointmentActions } from "@/lib/appointments/api";
import { dateLabel, NOTE_MAX, newIdempotencyKey, timeLabel, type PatientItem, type Slot } from "@/lib/appointments/logic";
import { ApiError } from "@/lib/api/errors";
import { cn } from "@/lib/ui/cn";

// Phone or walk-in booking by staff (POST /appointments). The backend confirms
// it at once. A new idempotency key per form means a double click books once.
// `patient` (F6): optional patient already chosen on the Patients screen; the flow starts at step 2.
export function BookingSheet({ open, onClose, doctors, onBooked, patient: chosen }: {
  open: boolean; onClose: () => void; doctors: { id: string; name: string }[]; onBooked: (id: string, date?: string) => void; patient?: PatientItem | null;
}) {
  const t = useTranslations("appt");
  const te = useTranslations("errors");
  const locale = useLocale();
  const { book } = useAppointmentActions();
  const [step, setStep] = useState(1);
  const [patient, setPatient] = useState<PatientItem | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [source, setSource] = useState<"staff" | "walk_in">("staff");
  const [reason, setReason] = useState("");
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) { setStep(chosen ? 2 : 1); setPatient(chosen ?? null); setSlot(null); setSource("staff"); setReason(""); setError(null); setKey(newIdempotencyKey()); }
  }, [open, chosen]);

  async function confirm() {
    if (!patient || !slot) return;
    setError(null);
    try {
      const d = await book.mutateAsync({ doctorId: slot.doctor_id, patientId: patient.id, start: slot.start, source, reason: reason.trim(), key });
      onBooked(d.id, d.slot_date);
    } catch (e) {
      setError(te(e instanceof ApiError ? e.key : "generic"));
      if (e instanceof ApiError && (e.code === "slot_taken" || e.code === "slot_unavailable")) { setSlot(null); setStep(2); setKey(newIdempotencyKey()); }
    }
  }

  const steps = [t("book.step1"), t("book.step2"), t("book.step3")];
  return (
    <Sheet open={open} onClose={onClose} title={t("book.title")} closeLabel={t("detail.close")} wide variant="side"
      subtitle={
        <ol className="mt-2 flex items-center gap-2" aria-label={t("book.title")}>
          {steps.map((s, i) => (
            <li key={s} aria-current={step === i + 1 ? "step" : undefined} className="flex items-center gap-2">
              <span className={cn("grid size-6 place-items-center rounded-full text-[12px] font-bold",
                step > i + 1 ? "bg-[#E3F5EC] text-[#067647]" : step === i + 1 ? "bg-blue-600 text-white" : "bg-page text-muted")}>{i + 1}</span>
              <span className={cn("text-[13px] font-semibold", step === i + 1 ? "text-navy-900" : "text-muted")}>{s}</span>
              {i < 2 && <span className="h-px w-6 bg-line" aria-hidden />}
            </li>
          ))}
        </ol>
      }
      footer={
        <div className="flex justify-between gap-2">
          <Button variant="secondary" onClick={() => (step === 1 ? onClose() : setStep(step - 1))} disabled={book.isPending}>{step === 1 ? t("detail.close") : t("book.back")}</Button>
          {step < 3
            ? <Button onClick={() => setStep(step + 1)} disabled={step === 1 ? !patient : !slot}>{t("book.next")}</Button>
            : <Button onClick={confirm} loading={book.isPending} icon={<CheckCircle2 className="size-4" aria-hidden />}>{t("book.confirm")}</Button>}
        </div>
      }>
      <div className="flex flex-col gap-4">
        {error && <Alert tone="danger">{error}</Alert>}
        {step === 1 && (
          <>
            <PatientSearch onPick={setPatient} pickLabel={t("findPatient.choose")} selectedId={patient?.id} />
            <p className="flex items-start gap-2 rounded-[10px] bg-page px-3 py-2 text-[12px] text-muted"><Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />{t("book.newPatientNA")}</p>
          </>
        )}
        {step === 2 && <SlotPicker doctors={doctors} selected={slot} onPick={setSlot} />}
        {step === 3 && patient && slot && (
          <div className="flex flex-col gap-4">
            <p className="text-[13px] font-semibold text-navy-900">{t("book.summary")}</p>
            <dl className="rounded-[14px] border border-line divide-y divide-line text-[14px]">
              <div className="grid grid-cols-[120px_1fr] gap-3 px-4 py-3"><dt className="text-muted text-[13px]">{t("detail.patient")}</dt>
                <dd><span className="font-semibold ltr-text">{patient.name_masked}</span> {patient.mr_number && <span className="text-muted ltr-text">· {patient.mr_number}</span>}</dd></div>
              <div className="grid grid-cols-[120px_1fr] gap-3 px-4 py-3"><dt className="text-muted text-[13px]">{t("detail.doctor")}</dt><dd className="ltr-text">{slot.doctor}</dd></div>
              <div className="grid grid-cols-[120px_1fr] gap-3 px-4 py-3"><dt className="text-muted text-[13px]">{t("detail.when")}</dt>
                <dd>{dateLabel(slot.date, locale, { weekday: "long", day: "numeric", month: "long" })} · <span className="ltr-text tabular">{timeLabel(slot.start, locale)}</span> · {t(`mode.${slot.mode}`)}</dd></div>
            </dl>
            <fieldset className="flex flex-wrap gap-2">
              <legend className="mb-1.5 text-[13px] font-semibold text-navy-900">{t("book.source")}</legend>
              {(["staff", "walk_in"] as const).map((v) => (
                <label key={v} className={cn("flex items-center gap-2 rounded-[10px] border px-3 py-2.5 text-[14px]", source === v ? "border-blue-600 bg-ice" : "border-line")}>
                  <input type="radio" name="source" checked={source === v} onChange={() => setSource(v)} className="accent-[#1D63D6]" />
                  {v === "staff" ? t("book.sourceStaff") : t("book.sourceWalkIn")}
                </label>
              ))}
            </fieldset>
            <TextArea label={t("book.statedReason")} hint={t("book.statedReasonHint")} maxLength={NOTE_MAX} value={reason} onChange={(e) => setReason(e.target.value)} />
            <Alert tone="info">{t("book.confirmedAtOnce")}</Alert>
          </div>
        )}
      </div>
    </Sheet>
  );
}
