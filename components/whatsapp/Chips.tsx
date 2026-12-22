"use client";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Lock } from "lucide-react";
import { StatusChip, type ChipTone } from "@/components/ui/StatusChip";
import { statusTone } from "@/lib/whatsapp/logic";

// Labels for backend codes. An unknown code is shown as the code itself
// (left-to-right), never hidden, so staff can still report it.
export function useWaLabels() {
  const t = useTranslations("whatsapp");
  const pick = (ns: string, code: string | null | undefined, fallback = "") => {
    if (!code) return fallback;
    const k = `${ns}.${code}`;
    return t.has(k) ? t(k) : code;
  };
  return {
    lang: (l: string) => pick("langs", l),
    reason: (r: string | null | undefined) => pick("unsent.reasons", r, "—"),
    purpose: (p: string | null | undefined) => (p ? pick("unsent.purposes", p) : t("unsent.ordinaryReply")),
    status: (s: string) => pick("unsent.statuses", s),
    kind: (k: string | null | undefined) => pick("unsent.kinds", k, "—"),
    alertReason: (r: string) => pick("alerts.reasons", r),
    tplPurpose: (p: string) => pick("templates.purposes", p),
    tplStatus: (s: string | null | undefined) => pick("templates.statuses", s, t("templates.notRegistered")),
    tplProblem: (p: string | null | undefined) => pick("templates.problems", p, "—"),
    pauseReason: (r: string | null | undefined) => pick("pause.reasons", r, "—"),
    contactType: (c: string) => pick("contact.types", c),
  };
}

export function UnsentStatus({ status }: { status: string }) {
  const L = useWaLabels();
  return <StatusChip tone={statusTone(status)}>{L.status(status)}</StatusChip>;
}

export function OnOff({ on, tone }: { on: boolean; tone?: ChipTone }) {
  const t = useTranslations("whatsapp");
  return <StatusChip tone={tone ?? (on ? "ok" : "done")}>{on ? t("on") : t("off")}</StatusChip>;
}

export function Code({ children, title }: { children: ReactNode; title?: string }) {
  return <bdi dir="ltr" title={title} className="font-mono text-[12.5px] text-ink-2 [overflow-wrap:anywhere]">{children}</bdi>;
}

export function LockedButton({ label }: { label: string }) {
  const t = useTranslations("whatsapp");
  return (
    <span className="inline-flex flex-col gap-1">
      <button type="button" disabled aria-disabled="true" title={t("lockedHint")} data-locked="true"
        className="inline-flex h-9 cursor-not-allowed items-center gap-1.5 rounded-[10px] border border-line bg-page px-3 text-[13px] font-semibold text-muted">
        <Lock className="size-3.5" aria-hidden />{label} · {t("locked")}
      </button>
    </span>
  );
}

export function Tag({ tone, children }: { tone: "red" | "amber" | "blue" | "green" | "grey"; children: ReactNode }) {
  const cls = {
    red: "bg-[#FDECEA] text-[#B42318]", amber: "bg-[#FFF1D6] text-[#8A5300]", blue: "bg-[#E8F1FD] text-[#1D5FC4]",
    green: "bg-[#E3F5EC] text-[#067647]", grey: "bg-[#EEF1F5] text-[#475467]",
  }[tone];
  return <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[12px] font-semibold ${cls}`}>{children}</span>;
}
