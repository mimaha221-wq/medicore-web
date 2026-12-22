"use client";
import { useTranslations } from "next-intl";
import { Siren } from "lucide-react";
import { StatusChip, type ChipTone } from "@/components/ui/StatusChip";
import { waitingParts } from "@/lib/handovers/logic";

const STATUS_TONE: Record<string, ChipTone> = { open: "pending", claimed: "confirmed", resolved: "ok" };
const PRIORITY_TONE: Record<string, ChipTone> = { urgent: "emg", high: "red", normal: "done" };

export function HandoffStatus({ status }: { status: string }) {
  const t = useTranslations("handover.statuses");
  return <StatusChip tone={STATUS_TONE[status] ?? "done"}>{t.has(status) ? t(status) : status}</StatusChip>;
}

export function HandoffPriority({ priority }: { priority: string }) {
  const t = useTranslations("handover.priorities");
  return (
    <StatusChip tone={PRIORITY_TONE[priority] ?? "done"} dot={priority !== "urgent"}>
      {priority === "urgent" && <Siren className="size-3" aria-hidden />}
      {t.has(priority) ? t(priority) : priority}
    </StatusChip>
  );
}

export function ReasonLabel({ reason }: { reason: string }) {
  const t = useTranslations("handover.reasons");
  return <>{t.has(reason) ? t(reason) : reason}</>;
}

export function useLabels() {
  const t = useTranslations("handover");
  return {
    reason: (r: string) => (t.has(`reasons.${r}`) ? t(`reasons.${r}`) : r),
    language: (l: string) => {
      const k = l === "ur-Latn" ? "urLatn" : l;
      return t.has(`languages.${k}`) ? t(`languages.${k}`) : t("languages.other");
    },
    channel: (c: string) => (t.has(`channels.${c}`) ? t(`channels.${c}`) : t("channels.other")),
    waited: (min: number) => {
      const { d, h, m } = waitingParts(min);
      return d ? t("waitedD", { d, h }) : h ? t("waitedH", { h, m }) : t("waitedMin", { m });
    },
    outbox: (s: string) => (t.has(`outbox.${s}`) ? t(`outbox.${s}`) : s),
  };
}
