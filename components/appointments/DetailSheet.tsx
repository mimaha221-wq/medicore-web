"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Check, X, CalendarClock, Ban, UserCheck, UserX, ShieldCheck, Info } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { Select, TextArea } from "@/components/ui/Select";
import { Alert, ErrorState, Skeleton } from "@/components/ui/Feedback";
import { ApptSource, ApptStatus, ReasonChips } from "./Chips";
import { SlotPicker } from "./SlotPicker";
import { keys, useAppointmentActions, useAppointmentDetail } from "@/lib/appointments/api";
import { allowedActions, CANCEL_REASONS, dateLabel, dateTimeLabel, NOTE_MAX, REJECT_REASONS, timeLabel, type Slot } from "@/lib/appointments/logic";
import { ApiError } from "@/lib/api/errors";
import type { Role } from "@/lib/shared/roles";

type Mode = "view" | "approve" | "reject" | "cancel" | "reschedule";

function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[130px_1fr] gap-3 py-2.5 text-[14px]">
      <dt className="text-muted text-[13px]">{label}</dt>
      <dd className="text-ink min-w-0 break-words">{children}</dd>
    </div>
  );
}

export function DetailSheet({ id, roles, doctors, onClose, onSwitch }: {
  id: string | null; roles: Role[]; doctors: { id: string; name: string }[]; onClose: () => void;
  onSwitch: (newId: string) => void; // a reschedule closes this booking and makes a new one
}) {
  const qc = useQueryClient();
  const keepMessage = useRef<string | null>(null);
  const t = useTranslations("appt");
  const te = useTranslations("errors");
  const locale = useLocale();
  const detail = useAppointmentDetail(id);
  const act = useAppointmentActions();
  const [mode, setMode] = useState<Mode>("view");
  const [note, setNote] = useState("");
  const [reason, setReason] = useState<string>("");
  const [by, setBy] = useState<"patient" | "hospital">("patient");
  const [slot, setSlot] = useState<Slot | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMode("view"); setNote(""); setReason(""); setBy("patient"); setSlot(null); setError(null);
    setDone(keepMessage.current); keepMessage.current = null;
  }, [id]);
  const go = (m: Mode) => { setMode(m); setNote(""); setReason(m === "reject" ? REJECT_REASONS[0] : m === "cancel" ? CANCEL_REASONS[0] : ""); setSlot(null); setError(null); setDone(null); };

  const a = detail.data;
  const can = a ? allowedActions(a, roles) : null;
  const busy = Object.values(act).some((m) => m.isPending);

  async function run(kind: keyof typeof act, fn: () => Promise<unknown>, doneKey: string) {
    setError(null);
    try {
      await fn();
      setDone(t(`actions.done.${doneKey}`));
      setMode("view");
    } catch (e) {
      setError(te(e instanceof ApiError ? e.key : "generic"));
    }
    void kind;
  }

  // Each footer gets its own key so React never reuses a button between modes
  // (reused buttons briefly animated from one colour to another).
  const footer = !a || !can ? null : mode === "view" ? (
    <div key="view" className="flex flex-wrap gap-2">
      {can.approve && <Button onClick={() => go("approve")} icon={<Check className="size-4" aria-hidden />}>{t("actions.approve")}</Button>}
      {can.reject && <Button variant="secondary" onClick={() => go("reject")} icon={<X className="size-4" aria-hidden />}>{t("actions.reject")}</Button>}
      {can.attendance !== "no" && (
        <>
          <Button disabled={can.attendance !== "yes" || busy} loading={act.attendance.isPending && act.attendance.variables?.outcome === "completed"}
            onClick={() => run("attendance", () => act.attendance.mutateAsync({ id: a.id, outcome: "completed" }), "attendance")}
            icon={<UserCheck className="size-4" aria-hidden />}>{t("actions.attended")}</Button>
          <Button variant="secondary" disabled={can.attendance !== "yes" || busy} loading={act.attendance.isPending && act.attendance.variables?.outcome === "no_show"}
            onClick={() => run("attendance", () => act.attendance.mutateAsync({ id: a.id, outcome: "no_show" }), "attendance")}
            icon={<UserX className="size-4" aria-hidden />}>{t("actions.noShow")}</Button>
        </>
      )}
      {can.reschedule && <Button variant="secondary" onClick={() => go("reschedule")} icon={<CalendarClock className="size-4" aria-hidden />}>{t("actions.reschedule")}</Button>}
      {can.cancelByPatient && <Button variant="dangerGhost" onClick={() => go("cancel")} icon={<Ban className="size-4" aria-hidden />}>{t("actions.cancel")}</Button>}
      {can.attendance === "too_early" && <p className="w-full text-[12.5px] text-muted">{t("actions.attendanceTooEarly")}</p>}
    </div>
  ) : (
    <div key={mode} className="flex flex-wrap justify-end gap-2">
      <Button variant="secondary" onClick={() => go("view")} disabled={busy}>{t("actions.back")}</Button>
      {mode === "approve" && <Button loading={act.approve.isPending} onClick={() => run("approve", () => act.approve.mutateAsync({ id: a.id, note }), "approve")}>{t("actions.confirmApprove")}</Button>}
      {mode === "reject" && <Button variant="danger" loading={act.reject.isPending} disabled={!reason} onClick={() => run("reject", () => act.reject.mutateAsync({ id: a.id, reason, note }), "reject")}>{t("actions.confirmReject")}</Button>}
      {mode === "cancel" && <Button variant="danger" loading={act.cancel.isPending} onClick={() => run("cancel", () => act.cancel.mutateAsync({ id: a.id, by, reason, note }), "cancel")}>{t("actions.confirmCancel")}</Button>}
      {mode === "reschedule" && <Button loading={act.reschedule.isPending} disabled={!slot}
        onClick={() => slot && run("reschedule", async () => {
          const d = await act.reschedule.mutateAsync({ id: a.id, start: slot.start, doctorId: slot.doctor_id !== a.doctor_id ? slot.doctor_id : undefined });
          // The old booking is now closed; forget its cached copy and show the new booking.
          qc.removeQueries({ queryKey: keys.detail(a.id) });
          keepMessage.current = t("actions.done.reschedule");
          onSwitch(d.id);
        }, "reschedule")}>{t("actions.confirmReschedule")}</Button>}
    </div>
  );

  return (
    <Sheet open={!!id} onClose={onClose} title={t("detail.title")} closeLabel={t("detail.close")} footer={footer} wide={mode === "reschedule"}
      subtitle={<span className="inline-flex items-center gap-1.5"><ShieldCheck className="size-3.5" aria-hidden />{t("detail.audited")}</span>}>
      {detail.isPending ? (
        <div className="flex flex-col gap-3"><Skeleton className="h-6 w-1/2" /><Skeleton className="h-20" /><Skeleton className="h-40" /></div>
      ) : detail.isError ? (
        <ErrorState title={te("title")} text={te(detail.error instanceof ApiError ? detail.error.key : "generic")} />
      ) : a && can ? (
        <div className="flex flex-col gap-4">
          {done && <Alert tone="info">{done}</Alert>}
          {error && <Alert tone="danger">{error}</Alert>}
          <div className="rounded-[14px] border border-line bg-gradient-to-br from-[#F7FAFF] to-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <ApptStatus status={a.status} />
              <ApptSource source={a.source} />
            </div>
            <p className="mt-3 text-[20px] font-extrabold text-navy-900 ltr-text">{a.patient_name ?? t("noPatient")}</p>
            <p className="mt-0.5 text-[14px] text-ink-2">
              {dateLabel(a.slot_date, locale, { weekday: "long", day: "numeric", month: "long" })} · <span className="ltr-text tabular">{timeLabel(a.slot_start, locale)}–{timeLabel(a.slot_end, locale)}</span>
              {a.token_no != null && <> · <b className="text-blue-600">{t("token", { n: a.token_no })}</b></>}
            </p>
          </div>

          {mode === "view" && (
            <>
              {a.status === "held" && <Alert tone="info">{t("actions.heldNote")}</Alert>}
              {!can.approve && !can.reschedule && can.attendance === "no" && a.status !== "held" && <Alert tone="info">{t("actions.closedNote")}</Alert>}
              {a.approval_reasons && a.approval_reasons.length > 0 && (
                <div><p className="mb-1.5 text-[13px] font-semibold text-navy-900">{a.status === "pending_approval" ? t("detail.reasons") : t("detail.reasonsPast")}</p><ReasonChips reasons={a.approval_reasons} /></div>
              )}
              <dl className="divide-y divide-line">
                <Row label={t("detail.phone")}><span className="ltr-text">{a.patient_phone ?? t("detail.none")}</span></Row>
                <Row label={t("detail.mr")}><span className="ltr-text">{a.patient?.mr_number ?? t("detail.none")}</span>{a.patient?.is_provisional && <span className="ms-2 rounded bg-[#FFF1D6] px-1.5 text-[11px] font-semibold text-[#8A5300]">{t("provisional")}</span>}</Row>
                <Row label={t("detail.doctor")}><span className="ltr-text">{a.doctor}</span></Row>
                <Row label={t("detail.type")}>{t(`mode.${a.mode}`)}</Row>
                <Row label={t("detail.department")}><span className="text-muted">{t("detail.departmentNA")}</span></Row>
                <Row label={t("detail.statedReason")}>{a.patient_stated_reason || t("detail.none")}</Row>
                <Row label={t("detail.staffNote")}>{a.staff_note || t("detail.none")}</Row>
                <Row label={t("detail.created")}><span className="ltr-text">{dateTimeLabel(a.created_at, locale)}</span></Row>
                {a.hold_expires_at && a.status === "held" && <Row label={t("detail.holdExpires")}><span className="ltr-text">{dateTimeLabel(a.hold_expires_at, locale)}</span></Row>}
                {a.decided_by && <Row label={t("detail.decidedBy")}><span className="ltr-text">{a.decided_by}</span></Row>}
                {a.decided_at && <Row label={t("detail.decidedAt")}><span className="ltr-text">{dateTimeLabel(a.decided_at, locale)}</span></Row>}
                {a.replaces_id && <Row label={<Info className="size-4" aria-hidden />}>{t("detail.replaces")}</Row>}
              </dl>
            </>
          )}

          {mode === "approve" && <TextArea label={t("actions.note")} placeholder={t("actions.notePlaceholder")} maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} />}
          {mode === "reject" && (
            <div className="flex flex-col gap-3">
              <Select label={t("actions.reason")} value={reason} onChange={(e) => setReason(e.target.value)}>
                {REJECT_REASONS.map((r) => <option key={r} value={r}>{t(`reasons.${r}`)}</option>)}
              </Select>
              <TextArea label={t("actions.note")} placeholder={t("actions.notePlaceholder")} maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          )}
          {mode === "cancel" && (
            <div className="flex flex-col gap-3">
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-1.5 text-[13px] font-semibold text-navy-900">{t("actions.by")}</legend>
                {(["patient", "hospital"] as const).map((v) => {
                  const disabled = v === "hospital" && !can.cancelByHospital;
                  return (
                    <label key={v} className={`flex items-center gap-2.5 rounded-[10px] border px-3 py-2.5 text-[14px] ${by === v ? "border-blue-600 bg-ice" : "border-line"} ${disabled ? "opacity-50" : ""}`}>
                      <input type="radio" name="by" value={v} checked={by === v} disabled={disabled} onChange={() => setBy(v)} className="accent-[#1D63D6]" />
                      {v === "patient" ? t("actions.byPatient") : t("actions.byHospital")}
                    </label>
                  );
                })}
                {!can.cancelByHospital && <p className="text-[12.5px] text-muted">{t("actions.byHospitalNeedsSupervisor")}</p>}
              </fieldset>
              <Select label={t("actions.reason")} value={reason} onChange={(e) => setReason(e.target.value)}>
                {CANCEL_REASONS.map((r) => <option key={r} value={r}>{t(`reasons.${r}`)}</option>)}
              </Select>
              <TextArea label={t("actions.note")} placeholder={t("actions.notePlaceholder")} maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
          )}
          {mode === "reschedule" && (
            <SlotPicker doctors={doctors.some((d) => d.id === a.doctor_id) ? doctors : [{ id: a.doctor_id, name: a.doctor }, ...doctors]}
              initialDoctorId={a.doctor_id} selected={slot} onPick={setSlot} />
          )}
          {mode !== "view" && <p className="text-[12px] text-muted">{t("actions.patientTold")}</p>}
        </div>
      ) : null}
    </Sheet>
  );
}
