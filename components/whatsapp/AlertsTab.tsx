"use client";
import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState, Skeleton } from "@/components/ui/Feedback";
import { pkDateTime } from "@/lib/handovers/logic";
import { can, type Alert } from "@/lib/whatsapp/logic";
import { useAlerts, useWhatsAppActions } from "@/lib/whatsapp/api";
import type { Role } from "@/lib/shared/roles";
import { Code, Tag, useWaLabels } from "./Chips";
import { BannerView, LoadError, RefreshBar, useErrorText, type Banner } from "./Shared";

export function AlertsTab({ roles }: { roles: Role[] }) {
  const t = useTranslations("whatsapp");
  const tc = useTranslations("common");
  const locale = useLocale();
  const L = useWaLabels();
  const err = useErrorText();
  const allow = can(roles);
  const [all, setAll] = useState(false);
  const q = useAlerts(all, true);
  const act = useWhatsAppActions();
  const [ack, setAck] = useState<Alert | null>(null);
  const [banner, setBanner] = useState<Banner>(null);
  const rows = useMemo(() => q.data ?? [], [q.data]);

  async function doAck() {
    if (!ack) return;
    try { await act.ackAlert.mutateAsync(ack.id); setBanner({ tone: "info", text: t("alerts.ackDone") }); }
    catch (e) { setBanner({ tone: "danger", text: err(e) }); }
    setAck(null);
  }

  return (
    <Card>
      <div className="flex flex-col gap-3 p-4 sm:p-5">
        <p className="text-[13.5px] text-ink-2">{t("alerts.intro")}</p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-[13.5px] font-semibold text-navy-900">
            <input type="checkbox" className="size-4 accent-blue-600" checked={all} onChange={(e) => setAll(e.target.checked)} />
            {t("alerts.showAcknowledged")}
          </label>
          <RefreshBar updatedAt={q.dataUpdatedAt} onRefresh={() => q.refetch()} busy={q.isFetching} />
        </div>
        <BannerView banner={banner} />
      </div>
      {q.isError ? <LoadError error={q.error} onRetry={() => q.refetch()} />
        : q.isPending ? <div className="px-5 pb-5"><Skeleton className="h-12" /></div>
        : !rows.length ? <EmptyState title={t("alerts.empty")} />
        : (
          <ul className="flex flex-col divide-y divide-line border-t border-line" data-testid="alerts-list">
            {rows.map((a) => (
              <li key={a.id} data-alert={a.id} className="flex flex-col gap-2 px-4 py-3.5 sm:px-5 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                    {L.alertReason(a.reason)}
                    {a.acknowledged ? <Tag tone="grey">{t("alerts.acked")}</Tag> : <Tag tone="red">{t("alerts.open")}</Tag>}
                  </p>
                  <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[12.5px] text-muted">
                    <dt>{t("alerts.number")}</dt><dd><Code>{a.phone_number_id}</Code></dd>
                    <dt>{t("alerts.occurrences")}</dt><dd><bdi dir="ltr" className="tabular">{a.occurrences}</bdi></dd>
                    <dt>{t("alerts.firstSeen")}</dt><dd><bdi dir="ltr">{pkDateTime(a.first_seen_at, locale)}</bdi></dd>
                    <dt>{t("alerts.lastSeen")}</dt><dd><bdi dir="ltr">{pkDateTime(a.last_seen_at, locale)}</bdi></dd>
                  </dl>
                </div>
                {allow.acknowledge && !a.acknowledged && (
                  <Button size="sm" variant="secondary" icon={<CheckCheck className="size-3.5" aria-hidden />} onClick={() => setAck(a)}>{t("alerts.acknowledge")}</Button>
                )}
              </li>
            ))}
          </ul>
        )}
      <ConfirmDialog open={!!ack} title={t("alerts.ackTitle")} confirmLabel={t("alerts.acknowledge")} cancelLabel={tc("cancel")}
        loading={act.ackAlert.isPending} onCancel={() => setAck(null)} onConfirm={doAck}>
        <p>{t("alerts.ackText")}</p>
        {ack && <p className="mt-2 text-[13px] text-muted">{L.alertReason(ack.reason)} · <Code>{ack.phone_number_id}</Code></p>}
      </ConfirmDialog>
    </Card>
  );
}
