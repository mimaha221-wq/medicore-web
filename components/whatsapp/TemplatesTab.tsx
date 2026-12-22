"use client";
import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Scale } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { EmptyState, Skeleton } from "@/components/ui/Feedback";
import { pkDateTime } from "@/lib/handovers/logic";
import { can, META_EVENTS, registerProblem, type Template } from "@/lib/whatsapp/logic";
import { useTemplates, useWhatsAppActions } from "@/lib/whatsapp/api";
import { ApiError } from "@/lib/api/errors";
import type { Role } from "@/lib/shared/roles";
import { Code, Tag, useWaLabels } from "./Chips";
import { BannerView, CheckedConfirm, LoadError, RefreshBar, useErrorText, type Banner } from "./Shared";

const META_CHOICES = [...META_EVENTS, "MARKETING"] as const;

function TemplateRow({ tp, allow, onRegister, onStatus }: { tp: Template; allow: ReturnType<typeof can>; onRegister: () => void; onStatus: () => void }) {
  const t = useTranslations("whatsapp");
  const locale = useLocale();
  const L = useWaLabels();
  const [open, setOpen] = useState(false);
  return (
    <li className="px-4 py-3 sm:px-5" data-template={`${tp.purpose}:${tp.language}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-2">
          <span className="min-w-[88px] font-semibold text-ink">{L.lang(tp.language)}</span>
          {tp.registered ? <Tag tone="blue">{L.tplStatus(tp.status)}</Tag> : <Tag tone="grey">{t("templates.notRegistered")}</Tag>}
          {tp.usable ? <Tag tone="green">{t("templates.usable")}</Tag> : <Tag tone="amber">{t("templates.notUsable")}: {L.tplProblem(tp.problem)}</Tag>}
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant="ghost" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? t("hideText") : t("showText")}</Button>
          {allow.registerTemplate && !tp.registered && <Button size="sm" variant="secondary" onClick={onRegister}>{t("templates.register")}</Button>}
          {allow.metaStatus && tp.registered && <Button size="sm" variant="dangerGhost" onClick={onStatus}>{t("templates.metaStatus")}</Button>}
        </span>
      </div>
      {tp.registered && (
        <p className="mt-1 text-[12.5px] text-muted">
          {t("templates.metaName")}: <Code>{tp.meta_name}</Code> · {t("templates.metaLang")}: <Code>{tp.meta_language_code}</Code>
          {tp.approved_at && <> · {t("wording.approvedBy", { id: tp.approved_by ?? "", time: pkDateTime(tp.approved_at, locale) })}</>}
        </p>
      )}
      {open && (
        <div className="mt-2 rounded-[10px] bg-page px-3 py-2.5">
          <p className="mb-1.5 text-[11.5px] font-bold uppercase tracking-[.4px] text-[#8A5300]">{t("draft")}</p>
          <p dir="auto" className="whitespace-pre-wrap text-[13px] text-ink">{tp.draft_text}</p>
          <p className="mt-2 text-[12px] text-muted">{t("templates.variables")}: {tp.variables.map((v, i) => <span key={v}><Code>{`{{${i + 1}}}`}</Code> = {v}{i < tp.variables.length - 1 ? ", " : ""}</span>)}</p>
        </div>
      )}
    </li>
  );
}

export function TemplatesTab({ roles }: { roles: Role[] }) {
  const t = useTranslations("whatsapp");
  const L = useWaLabels();
  const err = useErrorText();
  const te = useTranslations("errors");
  const allow = can(roles);
  const q = useTemplates(true);
  const act = useWhatsAppActions();
  const [reg, setReg] = useState<Template | null>(null);
  const [form, setForm] = useState({ meta_name: "", meta_language_code: "" });
  const [status, setStatus] = useState<Template | null>(null);
  const [event, setEvent] = useState<string>(META_CHOICES[0]);
  const [banner, setBanner] = useState<Banner>(null);
  const rows = useMemo(() => q.data ?? [], [q.data]);
  const groups = useMemo(() => {
    const m = new Map<string, Template[]>();
    for (const r of rows) m.set(r.purpose, [...(m.get(r.purpose) ?? []), r]);
    return [...m.entries()];
  }, [rows]);
  const problem = reg ? registerProblem(reg, form) : null;

  function openRegister(tp: Template) {
    setForm({ meta_name: tp.meta_name ?? tp.default_meta_name, meta_language_code: tp.meta_language_code ?? tp.allowed_language_codes[0] ?? "" });
    setReg(tp);
  }
  async function register() {
    if (!reg || problem) return;
    try {
      await act.register.mutateAsync({ purpose: reg.purpose, language: reg.language, meta_name: form.meta_name, meta_language_code: form.meta_language_code,
        approved_text: reg.draft_text, version: reg.current_version });
      setBanner({ tone: "info", text: `${L.tplPurpose(reg.purpose)} · ${L.lang(reg.language)} · ${t("templates.registerDone")}` });
    } catch (e) {
      setBanner({ tone: "danger", text: err(e) });
      if (e instanceof ApiError && e.code === "version_changed") q.refetch();
    }
    setReg(null);
  }
  async function recordStatus() {
    if (!status?.meta_name || !status.meta_language_code) return;
    const isCategory = event === "MARKETING";
    try {
      const r = await act.metaStatus.mutateAsync({ meta_name: status.meta_name, meta_language_code: status.meta_language_code,
        event: isCategory ? null : event, new_category: isCategory ? event : null });
      setBanner({ tone: "info", text: t("templates.metaDone", { n: r.switched_off ?? 0 }) });
    } catch (e) { setBanner({ tone: "danger", text: err(e) }); }
    setStatus(null);
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <div className="flex flex-col gap-3 p-4 sm:p-5">
          <p className="text-[13.5px] text-ink-2">{t("templates.intro")}</p>
          {!allow.registerTemplate && <p className="text-[12.5px] text-muted">{t("templates.adminOnly")}</p>}
          <RefreshBar updatedAt={q.dataUpdatedAt} onRefresh={() => q.refetch()} busy={q.isFetching} auto={false} />
          <BannerView banner={banner} />
        </div>
      </Card>
      {q.isError ? <Card><LoadError error={q.error} onRetry={() => q.refetch()} /></Card>
        : q.isPending ? <Skeleton className="h-40" />
        : !groups.length ? <Card><EmptyState title={t("wording.empty")} /></Card>
        : <div className="grid gap-4 xl:grid-cols-2">{groups.map(([purpose, list]) => (
          <Card key={purpose} data-template-purpose={purpose}>
            <div className="flex flex-wrap items-center gap-2 px-4 pt-4 sm:px-5">
              <h3 className="font-bold text-navy-900">{L.tplPurpose(purpose)}</h3>
              <Code>{list[0].wording_key}</Code>
              {list[0].needs_legal_review && <Tag tone="amber"><Scale className="me-1 size-3.5" aria-hidden />{t("wording.legal")}</Tag>}
            </div>
            <ul className="mt-2 divide-y divide-line border-t border-line">
              {list.map((tp) => <TemplateRow key={tp.language} tp={tp} allow={allow} onRegister={() => openRegister(tp)} onStatus={() => { setEvent(META_CHOICES[0]); setStatus(tp); }} />)}
            </ul>
          </Card>
        ))}</div>}

      <CheckedConfirm open={!!reg} title={t("templates.registerTitle")} confirmLabel={t("templates.registerConfirm")}
        box={t("templates.confirmText")} needed={t("templates.confirmNeeded")} loading={act.register.isPending}
        warning={t("cannotUndo")} onCancel={() => setReg(null)} onConfirm={register}>
        {reg && (
          <div className="flex flex-col gap-3">
            <p>{t("templates.registerText")}</p>
            <p className="text-[12.5px]">{L.tplPurpose(reg.purpose)} · {L.lang(reg.language)}</p>
            <div className="max-h-40 overflow-y-auto rounded-[10px] bg-page px-3 py-2">
              <p dir="auto" className="whitespace-pre-wrap text-[13px]">{reg.draft_text}</p>
            </div>
            <Field label={t("templates.metaName")} dir="ltr" value={form.meta_name} maxLength={128}
              error={problem === "bad_name" ? te("bad_name") : undefined}
              onChange={(e) => setForm({ ...form, meta_name: e.target.value.trim() })} />
            <Select label={t("templates.metaLang")} value={form.meta_language_code} onChange={(e) => setForm({ ...form, meta_language_code: e.target.value })}>
              {reg.allowed_language_codes.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
            {problem === "bad_language_pair" && <p role="alert" className="text-[12.5px] font-medium text-[#B42318]">{te("bad_language_pair")}</p>}
          </div>
        )}
      </CheckedConfirm>

      <CheckedConfirm open={!!status} title={t("templates.metaTitle")} confirmLabel={t("templates.metaConfirm")} danger
        loading={act.metaStatus.isPending} warning={t("cannotUndo")} onCancel={() => setStatus(null)} onConfirm={recordStatus}>
        {status && (
          <div className="flex flex-col gap-3">
            <p>{t("templates.metaText")}</p>
            <p className="text-[12.5px]"><Code>{status.meta_name}</Code> · <Code>{status.meta_language_code}</Code></p>
            <Select label={t("templates.event")} value={event} onChange={(e) => setEvent(e.target.value)}>
              {META_CHOICES.map((ev) => <option key={ev} value={ev}>{t(`templates.events.${ev}`)}</option>)}
            </Select>
          </div>
        )}
      </CheckedConfirm>
    </div>
  );
}
