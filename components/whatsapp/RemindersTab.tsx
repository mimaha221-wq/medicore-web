"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { BellRing, Clock, PauseCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { LockedToggle } from "@/components/ui/LockedToggle";
import { Skeleton } from "@/components/ui/Feedback";
import { can, missingItem, timingProblem, type Reminders } from "@/lib/whatsapp/logic";
import { useReminders, useWhatsAppActions } from "@/lib/whatsapp/api";
import type { Role } from "@/lib/shared/roles";
import { Code, LockedButton, OnOff, Tag, useWaLabels } from "./Chips";
import { LastChange } from "./OverviewTab";
import { BannerView, LoadError, PauseDialog, RefreshBar, useErrorText, type Banner } from "./Shared";

function TimeField({ id, label, value, onChange, disabled }: { id: string; label: string; value: string; onChange: (v: string) => void; disabled: boolean }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-semibold text-navy-900">{label}</label>
      <input id={id} type="time" dir="ltr" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} step={60}
        className="h-11 w-full rounded-[10px] border border-line bg-white px-3 text-[14px] disabled:bg-page disabled:text-muted focus:outline-none focus:ring-4 focus:ring-blue-100 focus:border-blue-600" />
    </div>
  );
}

function TimingCard({ r, canEdit }: { r: Reminders; canEdit: boolean }) {
  const t = useTranslations("whatsapp");
  const tc = useTranslations("common");
  const err = useErrorText();
  const act = useWhatsAppActions();
  const [v, setV] = useState({ evening_time: r.evening_time, quiet_start: r.quiet_start, quiet_end: r.quiet_end });
  const [confirm, setConfirm] = useState(false);
  const [banner, setBanner] = useState<Banner>(null);
  useEffect(() => { setV({ evening_time: r.evening_time, quiet_start: r.quiet_start, quiet_end: r.quiet_end }); }, [r.evening_time, r.quiet_start, r.quiet_end]);
  const problem = timingProblem(v);
  const changed = v.evening_time !== r.evening_time || v.quiet_start !== r.quiet_start || v.quiet_end !== r.quiet_end;

  async function save() {
    setBanner(null);
    try { await act.timing.mutateAsync(v); setBanner({ tone: "info", text: t("reminders.timingDone") }); }
    catch (e) { setBanner({ tone: "danger", text: err(e) }); }
    setConfirm(false);
  }
  return (
    <Card>
      <CardHeader title={t("reminders.timing")} icon={<Clock className="size-4" aria-hidden />} />
      <div className="flex flex-col gap-3 p-5">
        <p className="text-[13px] text-muted">{t("reminders.timingNote")}</p>
        {!canEdit && <p className="text-[12.5px] text-muted">{t("reminders.adminOnly")}</p>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <TimeField id="evening" label={t("reminders.evening")} value={v.evening_time} disabled={!canEdit} onChange={(x) => setV({ ...v, evening_time: x })} />
          <TimeField id="quiet-start" label={t("reminders.quietStart")} value={v.quiet_start} disabled={!canEdit} onChange={(x) => setV({ ...v, quiet_start: x })} />
          <TimeField id="quiet-end" label={t("reminders.quietEnd")} value={v.quiet_end} disabled={!canEdit} onChange={(x) => setV({ ...v, quiet_end: x })} />
        </div>
        {canEdit && problem && <p role="alert" className="text-[12.5px] font-medium text-[#B42318]">{t(`reminders.problems.${problem}`)}</p>}
        <BannerView banner={banner} />
        {canEdit && (
          <div><Button size="sm" disabled={!changed || !!problem} onClick={() => setConfirm(true)}>{t("reminders.save")}</Button></div>
        )}
      </div>
      <ConfirmDialog open={confirm} title={t("reminders.timingTitle")} confirmLabel={t("reminders.save")} cancelLabel={tc("cancel")}
        loading={act.timing.isPending} onCancel={() => setConfirm(false)} onConfirm={save}>
        <p>{t("reminders.timingText", { evening: v.evening_time, start: v.quiet_start, end: v.quiet_end })}</p>
      </ConfirmDialog>
    </Card>
  );
}

export function RemindersTab({ roles }: { roles: Role[] }) {
  const t = useTranslations("whatsapp");
  const L = useWaLabels();
  const err = useErrorText();
  const allow = can(roles);
  const q = useReminders(true);
  const act = useWhatsAppActions();
  const [pausing, setPausing] = useState(false);
  const [banner, setBanner] = useState<Banner>(null);
  const r = q.data;

  async function pause(reason: string) {
    try { const d = await act.pauseReminders.mutateAsync(reason); setBanner({ tone: "info", text: t("pause.done", { reason: L.pauseReason(d.reason ?? reason) }) }); }
    catch (e) { setBanner({ tone: "danger", text: err(e) }); }
    setPausing(false);
  }

  if (q.isError) return <Card><LoadError error={q.error} onRetry={() => q.refetch()} /></Card>;
  if (!r) return <Skeleton className="h-60" />;
  return (
    <div className="flex flex-col gap-5">
      <BannerView banner={banner} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title={t("reminders.state")} icon={<BellRing className="size-4" aria-hidden />} subtitle={t("reminders.intro")} />
          <div className="flex flex-col gap-4 p-5">
            <LockedToggle label={t("reminders.state")} on={r.enabled} note={t("lockedHint")} onLabel={t("on")} offLabel={t("off")} />
            <LockedToggle label={t("reminders.fallback")} on={r.english_template_fallback} onLabel={t("on")} offLabel={t("off")}
              note={t("reminders.fallbackNote", { allowed: r.fallback_allowed ? t("yes") : t("no") })} />
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[13.5px]">
              <dt className="text-muted">{t("reminders.serverFlag")}</dt><dd><OnOff on={r.global_enabled} /></dd>
              <dt className="text-muted">{t("reminders.sending")}</dt><dd><OnOff on={r.sending_enabled} /></dd>
              <dt className="text-muted">{t("reminders.ready")}</dt><dd>{r.ready ? <Tag tone="green">{t("overview.ready")}</Tag> : <Tag tone="amber">{t("overview.notReady")}</Tag>}</dd>
              <dt className="text-muted">{t("reminders.lastChange")}</dt><dd><LastChange by={r.changed_by} at={r.changed_at} reason={r.reason} /></dd>
            </dl>
            <div className="flex flex-wrap gap-2">
              <LockedButton label={t("enable.reminders")} />
              <LockedButton label={t("enable.fallback")} />
              {allow.pause && <Button size="sm" variant="dangerGhost" icon={<PauseCircle className="size-4" aria-hidden />} onClick={() => setPausing(true)}>{t("pause.remindersButton")}</Button>}
            </div>
            <RefreshBar updatedAt={q.dataUpdatedAt} onRefresh={() => q.refetch()} busy={q.isFetching} />
          </div>
        </Card>
        <div className="flex flex-col gap-5">
          <TimingCard r={r} canEdit={allow.timing} />
          {!r.ready && (
            <Card>
              <CardHeader title={t("reminders.missingTitle")} />
              <ul className="flex flex-col gap-1.5 p-5 text-[13.5px]" data-testid="reminders-missing">
                {groupMissing(r.missing).map(({ item, langs }) => {
                  const m = missingItem(item);
                  return (
                    <li key={item} className="flex flex-wrap items-center gap-1.5">
                      <span>{m.kind === "template" ? t("reminders.missingTemplate", { key: "" }) : t("reminders.missingWording", { key: "" })}</span><Code>{m.key}</Code>
                      {langs.map((l) => <Tag key={l} tone="amber">{L.lang(l)}</Tag>)}
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </div>
      </div>
      <PauseDialog kind="reminders" open={pausing} alreadyOff={!r.enabled} loading={act.pauseReminders.isPending}
        onCancel={() => setPausing(false)} onConfirm={pause} />
    </div>
  );
}

function groupMissing(rows: { [k: string]: unknown }[]): { item: string; langs: string[] }[] {
  const m = new Map<string, string[]>();
  for (const r of rows) { const i = String(r.item); m.set(i, [...(m.get(i) ?? []), String(r.language)]); }
  return [...m.entries()].map(([item, langs]) => ({ item, langs }));
}
