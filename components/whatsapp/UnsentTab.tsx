"use client";
import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CheckCheck, Link2, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Select } from "@/components/ui/Select";
import { EmptyState, Skeleton } from "@/components/ui/Feedback";
import { Table, Td } from "@/components/ui/Table";
import { DetailSheet } from "@/components/appointments/DetailSheet";
import { pkDateTime } from "@/lib/handovers/logic";
import {
  can, KNOWN_REASONS, NO_UNSENT_FILTER, PURPOSES, reasonOptions, shortId, unsentCounts, UNSENT_STATUSES,
  type Skipped, type Unsent, type UnsentFilter,
} from "@/lib/whatsapp/logic";
import { useSkipped, useUnsent, useWhatsAppActions } from "@/lib/whatsapp/api";
import type { Role } from "@/lib/shared/roles";
import { cn } from "@/lib/ui/cn";
import { Code, Tag, UnsentStatus, useWaLabels } from "./Chips";
import { ContactSheet } from "./ContactPanel";
import { BannerView, LoadError, RefreshBar, useErrorText, type Banner } from "./Shared";

type View = "unsent" | "skipped";

export function UnsentTab({ roles }: { roles: Role[] }) {
  const t = useTranslations("whatsapp");
  const [view, setView] = useState<View>("unsent");
  const [contactFor, setContactFor] = useState<string | null>(null);
  const [appt, setAppt] = useState<string | null>(null);
  const allow = can(roles);
  return (
    <div className="flex flex-col gap-4">
      <div role="radiogroup" aria-label={t("tabs.unsent")} className="inline-flex w-fit rounded-[12px] border border-line bg-white p-1">
        {(["unsent", "skipped"] as const).map((v) => (
          <button key={v} type="button" role="radio" aria-checked={view === v} onClick={() => setView(v)}
            className={cn("h-9 rounded-[9px] px-3.5 text-[13.5px] font-semibold", view === v ? "bg-navy-900 text-white" : "text-ink-2 hover:bg-ice")}>
            {v === "unsent" ? t("unsent.notSent") : t("unsent.skipped")}
          </button>
        ))}
      </div>
      {view === "unsent"
        ? <UnsentList roles={roles} onContact={allow.contact ? setContactFor : undefined} onAppointment={setAppt} />
        : <SkippedList onContact={allow.contact ? setContactFor : undefined} />}
      {allow.contact && <ContactSheet conversationId={contactFor} roles={roles} onClose={() => setContactFor(null)} />}
      <DetailSheet id={appt} roles={roles} doctors={[]} onClose={() => setAppt(null)} onSwitch={setAppt} />
    </div>
  );
}

function UnsentList({ roles, onContact, onAppointment }: { roles: Role[]; onContact?: (id: string) => void; onAppointment: (id: string) => void }) {
  const t = useTranslations("whatsapp");
  const locale = useLocale();
  const L = useWaLabels();
  const err = useErrorText();
  const tc = useTranslations("common");
  const allow = can(roles);
  const [f, setF] = useState<UnsentFilter>(NO_UNSENT_FILTER);
  const q = useUnsent(f);
  const act = useWhatsAppActions();
  const [ack, setAck] = useState<Unsent | null>(null);
  const [banner, setBanner] = useState<Banner>(null);
  const rows = useMemo(() => q.data ?? [], [q.data]);
  const c = unsentCounts(rows);
  const reasons = [...new Set([...reasonOptions(rows), ...(f.reason ? [f.reason] : []), ...KNOWN_REASONS])];

  async function doAck() {
    if (!ack) return;
    try { await act.ackUnsent.mutateAsync(ack.id); setBanner({ tone: "info", text: `#${shortId(ack.id)} · ${t("unsent.ackDone")}` }); }
    catch (e) { setBanner({ tone: "danger", text: err(e) }); }
    setAck(null);
  }

  const actions = (r: Unsent) => (
    <div className="flex flex-wrap gap-1.5">
      {allow.acknowledge && !r.acknowledged && (
        <Button size="sm" variant="secondary" icon={<CheckCheck className="size-3.5" aria-hidden />} onClick={() => setAck(r)}>{t("unsent.acknowledge")}</Button>
      )}
      {onContact && r.conversation_id && (
        <Button size="sm" variant="ghost" icon={<Link2 className="size-3.5" aria-hidden />} onClick={() => onContact(r.conversation_id!)}>{t("unsent.contact")}</Button>
      )}
      {r.appointment_id && (
        <Button size="sm" variant="ghost" icon={<CalendarDays className="size-3.5" aria-hidden />} onClick={() => onAppointment(r.appointment_id!)}>{t("unsent.openAppointment")}</Button>
      )}
    </div>
  );
  const acked = (r: Unsent) => r.acknowledged
    ? <span className="text-[13px]">{t("unsent.ackedBy", { id: "" })}<Code>{r.acknowledged_by ?? ""}</Code></span>
    : <span className="text-[13px] text-muted">{t("unsent.notAcked")}</span>;

  return (
    <Card>
      <div className="flex flex-col gap-3 p-4 sm:p-5">
        <p className="text-[13.5px] text-ink-2">{t("unsent.intro")}</p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Select label={t("unsent.status")} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as UnsentFilter["status"] })}>
            <option value="">{t("unsent.all")}</option>
            {UNSENT_STATUSES.map((s) => <option key={s} value={s}>{L.status(s)}</option>)}
          </Select>
          <Select label={t("unsent.reason")} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })}>
            <option value="">{t("unsent.all")}</option>
            {reasons.map((r) => <option key={r} value={r}>{L.reason(r)}</option>)}
          </Select>
          <Select label={t("unsent.purpose")} value={f.purpose} onChange={(e) => setF({ ...f, purpose: e.target.value })}>
            <option value="">{t("unsent.all")}</option>
            {PURPOSES.map((p) => <option key={p} value={p}>{L.purpose(p)}</option>)}
          </Select>
          <label className="flex items-end gap-2 pb-3 text-[13.5px] font-semibold text-navy-900">
            <input type="checkbox" className="size-4 accent-blue-600" checked={f.acknowledged} onChange={(e) => setF({ ...f, acknowledged: e.target.checked })} />
            {t("unsent.showAcknowledged")}
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13px] font-semibold text-ink-2" role="status" data-testid="unsent-counts">
            {q.data ? t("unsent.counts", { total: c.total, skipped: c.skipped, failed: c.failed, uncertain: c.uncertain }) : ""}
          </p>
          <RefreshBar updatedAt={q.dataUpdatedAt} onRefresh={() => q.refetch()} busy={q.isFetching} />
        </div>
        <BannerView banner={banner} />
      </div>

      {q.isError ? <LoadError error={q.error} onRetry={() => q.refetch()} />
        : q.isPending ? <div className="flex flex-col gap-2 px-5 pb-5"><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
        : !rows.length ? <EmptyState title={t("unsent.empty")} />
        : (
          <>
            <div className="hidden lg:block" data-testid="unsent-table">
              <Table label={t("unsent.notSent")} head={[t("unsent.status"), t("unsent.reason"), t("unsent.purpose"), t("unsent.language"), t("unsent.attempts"), t("unsent.created"), t("unsent.acknowledged"), t("unsent.actions")]}>
                {rows.map((r) => (
                  <tr key={r.id} data-row={r.id}>
                    <Td><div className="flex flex-col items-start gap-1"><UnsentStatus status={r.status} /><Code title={r.id}>#{shortId(r.id)}</Code></div></Td>
                    <Td><div className="flex flex-col"><span className="font-semibold text-ink" title={r.reason ?? undefined}>{L.reason(r.reason)}</span>{r.provider_error_code != null && <span className="text-[12px] text-muted">{t("unsent.metaCode")}: <Code>{r.provider_error_code}</Code></span>}</div></Td>
                    <Td><div className="flex flex-col"><span>{L.purpose(r.purpose)}</span><span className="text-[12px] text-muted" title={r.wording_key ?? undefined}>{L.kind(r.kind)}</span></div></Td>
                    <Td>{L.lang(r.language)}</Td>
                    <Td><span className="ltr-text tabular">{r.attempts}</span>{r.last_attempt_at && <span className="block text-[12px] text-muted ltr-text">{pkDateTime(r.last_attempt_at, locale)}</span>}</Td>
                    <Td><span className="ltr-text whitespace-nowrap">{pkDateTime(r.created_at, locale)}</span></Td>
                    <Td>{acked(r)}</Td>
                    <Td>{actions(r)}</Td>
                  </tr>
                ))}
              </Table>
            </div>
            <ul className="flex flex-col gap-3 px-4 pb-4 lg:hidden" data-testid="unsent-cards">
              {rows.map((r) => (
                <li key={r.id} data-row={r.id} className="rounded-[14px] border border-line p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <UnsentStatus status={r.status} />
                    <span className="text-[12px] text-muted ltr-text">{pkDateTime(r.created_at, locale)}</span>
                  </div>
                  <p className="mt-2 font-semibold text-ink">{L.reason(r.reason)}</p>
                  <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
                    <dt className="text-muted">{t("unsent.purpose")}</dt><dd>{L.purpose(r.purpose)} · {L.kind(r.kind)}</dd>
                    <dt className="text-muted">{t("unsent.language")}</dt><dd>{L.lang(r.language)}</dd>
                    <dt className="text-muted">{t("unsent.attempts")}</dt><dd><bdi dir="ltr" className="tabular">{r.attempts}</bdi></dd>
                    {r.provider_error_code != null && <><dt className="text-muted">{t("unsent.metaCode")}</dt><dd><Code>{r.provider_error_code}</Code></dd></>}
                    <dt className="text-muted">{t("unsent.acknowledged")}</dt><dd>{acked(r)}</dd>
                  </dl>
                  <div className="mt-2.5">{actions(r)}</div>
                </li>
              ))}
            </ul>
          </>
        )}

      <ConfirmDialog open={!!ack} title={t("unsent.ackTitle")} confirmLabel={t("unsent.acknowledge")} cancelLabel={tc("cancel")}
        loading={act.ackUnsent.isPending} onCancel={() => setAck(null)} onConfirm={doAck}>
        <p>{t("unsent.ackText")}</p>
        {ack && <p className="mt-2 text-[13px] text-muted"><Code>#{shortId(ack.id)}</Code> · {L.status(ack.status)} · {L.reason(ack.reason)}</p>}
      </ConfirmDialog>
    </Card>
  );
}

function SkippedList({ onContact }: { onContact?: (id: string) => void }) {
  const t = useTranslations("whatsapp");
  const locale = useLocale();
  const L = useWaLabels();
  const q = useSkipped();
  const rows: Skipped[] = q.data ?? [];
  return (
    <Card>
      <div className="flex flex-col gap-3 p-4 sm:p-5">
        <p className="text-[13.5px] text-ink-2">{t("unsent.skippedIntro")}</p>
        <RefreshBar updatedAt={q.dataUpdatedAt} onRefresh={() => q.refetch()} busy={q.isFetching} />
      </div>
      {q.isError ? <LoadError error={q.error} onRetry={() => q.refetch()} />
        : q.isPending ? <div className="px-5 pb-5"><Skeleton className="h-12" /></div>
        : !rows.length ? <EmptyState title={t("unsent.emptySkipped")} />
        : (
          <ul className="flex flex-col divide-y divide-line border-t border-line" data-testid="skipped-list">
            {rows.map((r) => (
              <li key={r.id} data-row={r.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
                <span className="flex min-w-0 flex-col">
                  <span className="font-semibold text-ink">{L.reason(r.reason)}</span>
                  <span className="text-[12.5px] text-muted">
                    <span className="ltr-text">{pkDateTime(r.created_at, locale)}</span> · {L.lang(r.language)}
                    {r.wording_key && <> · <Code>{r.wording_key}</Code></>}
                    {r.conversation_id && <> · {t("unsent.chat")} <Code>#{shortId(r.conversation_id)}</Code></>}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <Tag tone="grey">{L.status("skipped")}</Tag>
                  {onContact && r.conversation_id && (
                    <Button size="sm" variant="ghost" icon={<Link2 className="size-3.5" aria-hidden />} onClick={() => onContact(r.conversation_id!)}>{t("unsent.contact")}</Button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
    </Card>
  );
}
