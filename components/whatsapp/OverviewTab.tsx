"use client";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ShieldCheck, ShieldAlert, Send, BellRing, MailWarning, Siren, PauseCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { LockedToggle } from "@/components/ui/LockedToggle";
import { Skeleton } from "@/components/ui/Feedback";
import { pkDateTime } from "@/lib/handovers/logic";
import { can, NO_UNSENT_FILTER, openAlerts, unsentCounts, type Sending } from "@/lib/whatsapp/logic";
import { useAlerts, useReadiness, useReminders, useSending, useUnsent, useWhatsAppActions } from "@/lib/whatsapp/api";
import type { Role } from "@/lib/shared/roles";
import { cn } from "@/lib/ui/cn";
import { Code, LockedButton, OnOff, Tag, useWaLabels } from "./Chips";
import { BannerView, LoadError, PauseDialog, useErrorText, type Banner } from "./Shared";

function Kpi({ label, icon, tint, loading, children, note }: {
  label: string; icon: React.ReactNode; tint: string; loading?: boolean; children?: React.ReactNode; note?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col rounded-[16px] border border-line bg-white p-4 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-muted">{label}</span>
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-[10px]", tint)}>{icon}</span>
      </div>
      {loading ? <Skeleton className="mt-3 h-7 w-16" /> : <div className="mt-2 text-[22px] font-extrabold tracking-[-0.5px] text-navy-900">{children}</div>}
      {note && <p className="mt-0.5 text-[12px] text-muted">{note}</p>}
    </div>
  );
}

export function LastChange({ by, at, reason }: { by?: string | null; at?: string | null; reason?: string | null }) {
  const t = useTranslations("whatsapp");
  const locale = useLocale();
  const L = useWaLabels();
  if (!by && !at) return <span className="text-muted">{t("overview.noChange")}</span>;
  return (
    <span className="flex flex-wrap items-center gap-x-1.5">
      {at && <span className="ltr-text">{pkDateTime(at, locale)}</span>}
      {by && <span className="text-muted">· {t("by", { id: "" })}<Code>{by}</Code></span>}
      {reason && <span className="text-muted">· {L.pauseReason(reason)}</span>}
    </span>
  );
}

export function MissingList({ items }: { items: { key: string; language: string }[] }) {
  const L = useWaLabels();
  const byKey = new Map<string, string[]>();
  for (const m of items) byKey.set(m.key, [...(byKey.get(m.key) ?? []), m.language]);
  return (
    <ul className="flex flex-col gap-1.5">
      {[...byKey.entries()].map(([k, langs]) => (
        <li key={k} className="flex flex-wrap items-center gap-1.5 text-[13.5px]">
          <Code>{k}</Code>
          {langs.map((l) => <Tag key={l} tone="amber">{L.lang(l)}</Tag>)}
        </li>
      ))}
    </ul>
  );
}

export function OverviewTab({ roles }: { roles: Role[] }) {
  const t = useTranslations("whatsapp");
  const L = useWaLabels();
  const err = useErrorText();
  const allow = can(roles);
  const sending = useSending(true);
  const readiness = useReadiness(true);
  const reminders = useReminders(true);
  const unsent = useUnsent(NO_UNSENT_FILTER);
  const alerts = useAlerts(false, true);
  const act = useWhatsAppActions();
  const [pausing, setPausing] = useState(false);
  const [banner, setBanner] = useState<Banner>(null);

  async function pause(reason: string) {
    try {
      const d: Sending = await act.pauseSending.mutateAsync(reason);
      setBanner({ tone: "info", text: t("pause.done", { reason: L.pauseReason(d.reason ?? reason) }) });
    } catch (e) { setBanner({ tone: "danger", text: err(e) }); }
    setPausing(false);
  }

  const s = sending.data, r = readiness.data;
  const missing = (r?.missing ?? []).map((m) => ({ key: String(m.wording_key), language: String(m.language) }));
  return (
    <div className="flex flex-col gap-5">
      <BannerView banner={banner} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        <Kpi label={t("overview.sending")} icon={<Send className="size-4" aria-hidden />} tint="bg-ice text-blue-600" loading={sending.isPending}>
          {s && <OnOff on={s.enabled} />}
        </Kpi>
        <Kpi label={t("overview.readiness")} icon={r?.ready ? <ShieldCheck className="size-4" aria-hidden /> : <ShieldAlert className="size-4" aria-hidden />}
          tint={r?.ready ? "bg-[#E3F5EC] text-[#067647]" : "bg-[#FFF1D6] text-[#8A5300]"} loading={readiness.isPending}
          note={r && !r.ready ? t("overview.missingN", { n: r.missing.length }) : undefined}>
          {r && (r.ready ? t("overview.ready") : t("overview.notReady"))}
        </Kpi>
        <Kpi label={t("overview.reminders")} icon={<BellRing className="size-4" aria-hidden />} tint="bg-ice text-blue-600" loading={reminders.isPending}>
          {reminders.data && <OnOff on={reminders.data.enabled} />}
        </Kpi>
        <Kpi label={t("overview.notSent")} icon={<MailWarning className="size-4" aria-hidden />} tint="bg-[#FDECEA] text-[#B42318]" loading={unsent.isPending}>
          {unsent.data && <span className="ltr-text tabular" data-testid="kpi-unsent">{unsentCounts(unsent.data).open}</span>}
        </Kpi>
        <Kpi label={t("overview.alerts")} icon={<Siren className="size-4" aria-hidden />} tint="bg-[#FFF1D6] text-[#8A5300]" loading={alerts.isPending}>
          {alerts.data && <span className="ltr-text tabular" data-testid="kpi-alerts">{openAlerts(alerts.data)}</span>}
        </Kpi>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title={t("overview.sending")} icon={<Send className="size-4" aria-hidden />} />
          <div className="flex flex-col gap-4 p-5">
            {sending.isError ? <LoadError error={sending.error} onRetry={() => sending.refetch()} /> : !s ? <Skeleton className="h-24" /> : (
              <>
                <LockedToggle label={t("overview.sending")} on={s.enabled} note={t("lockedHint")} onLabel={t("on")} offLabel={t("off")} />
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13.5px]">
                  <dt className="text-muted">{t("overview.serverFlag")}</dt><dd><OnOff on={s.global_enabled} /></dd>
                  <dt className="text-muted">{t("overview.readiness")}</dt><dd>{s.ready ? <Tag tone="green">{t("overview.ready")}</Tag> : <Tag tone="amber">{t("overview.notReady")}</Tag>}</dd>
                  <dt className="text-muted">{t("overview.lastChange")}</dt><dd><LastChange by={s.changed_by} at={s.changed_at} reason={s.reason} /></dd>
                </dl>
                <p className="text-[12.5px] text-muted">{t("overview.sendingNote")}</p>
                <div className="flex flex-wrap gap-2">
                  <LockedButton label={t("enable.sending")} />
                  {allow.pause && (
                    <Button size="sm" variant="dangerGhost" icon={<PauseCircle className="size-4" aria-hidden />} onClick={() => setPausing(true)}>{t("pause.sendingButton")}</Button>
                  )}
                </div>
              </>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title={t("overview.readiness")} icon={<ShieldCheck className="size-4" aria-hidden />} />
          <div className="flex flex-col gap-3 p-5 text-[13.5px]">
            {readiness.isError ? <LoadError error={readiness.error} onRetry={() => readiness.refetch()} /> : !r ? <Skeleton className="h-24" /> : (
              <>
                <p><span className="font-semibold text-navy-900">{t("overview.rule")}: </span><span className="text-ink-2">{r.rule}</span></p>
                {r.ready ? <p className="font-semibold text-[#067647]">{t("overview.allApproved")}</p> : (
                  <>
                    <p className="font-semibold text-navy-900">{t("overview.missingTitle")}</p>
                    <MissingList items={missing} />
                  </>
                )}
              </>
            )}
          </div>
        </Card>
      </div>

      <PauseDialog kind="sending" open={pausing} alreadyOff={!s?.enabled} loading={act.pauseSending.isPending}
        onCancel={() => setPausing(false)} onConfirm={pause} />
    </div>
  );
}
