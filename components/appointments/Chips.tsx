"use client";
import { useTranslations } from "next-intl";
import { StatusChip, STATUS_TONE, SOURCE_TONE } from "@/components/ui/StatusChip";
import type { Appointment } from "@/lib/appointments/logic";

export function ApptStatus({ status }: { status: Appointment["status"] }) {
  const t = useTranslations("status");
  return <StatusChip tone={STATUS_TONE[status]}>{t(status)}</StatusChip>;
}
export function ApptSource({ source }: { source: Appointment["source"] }) {
  const t = useTranslations("source");
  return <StatusChip tone={SOURCE_TONE[source]} dot={false}>{t(source)}</StatusChip>;
}
export function ReasonChips({ reasons }: { reasons: string[] }) {
  const t = useTranslations("appt.approvalReasons");
  if (!reasons.length) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {reasons.map((r) => (
        <span key={r} className="rounded-md bg-[#FFF8EB] px-1.5 py-0.5 text-[11.5px] font-semibold text-[#8A5300]">
          {t.has(r) ? t(r) : r}
        </span>
      ))}
    </span>
  );
}
