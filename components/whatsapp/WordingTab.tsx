"use client";
import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Search, ShieldAlert, Scale } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { EmptyState, Skeleton } from "@/components/ui/Feedback";
import { pkDateTime } from "@/lib/handovers/logic";
import {
  can, filterWording, groupWording, LANGS, NO_WORDING_FILTER, previewParts, translatedNote, wordingCounts,
  type Wording, type WordingFilter,
} from "@/lib/whatsapp/logic";
import { useWhatsAppActions, useWording } from "@/lib/whatsapp/api";
import { ApiError } from "@/lib/api/errors";
import type { Role } from "@/lib/shared/roles";
import { Code, Tag, useWaLabels } from "./Chips";
import { BannerView, CheckedConfirm, LoadError, RefreshBar, useErrorText, type Banner } from "./Shared";

export function Preview({ lines }: { lines: string[] }) {
  const t = useTranslations("whatsapp");
  return (
    <div className="mt-2 rounded-[10px] bg-page px-3 py-2.5">
      <p className="mb-1.5 text-[11.5px] font-bold uppercase tracking-[.4px] text-[#8A5300]">{t("draft")}</p>
      <ul className="flex flex-col gap-2">
        {lines.map((l, i) => {
          const p = previewParts(l);
          return (
            <li key={i} className="text-[13px]">
              {p.part && <Code>{p.part}</Code>}
              <p dir="auto" className="whitespace-pre-wrap text-ink">{p.text}</p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Row({ w, allow, onApprove, onRevoke }: { w: Wording; allow: ReturnType<typeof can>; onApprove: () => void; onRevoke: () => void }) {
  const t = useTranslations("whatsapp");
  const locale = useLocale();
  const L = useWaLabels();
  const [open, setOpen] = useState(false);
  return (
    <li className="px-4 py-3 sm:px-5" data-wording={`${w.wording_key}:${w.language}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex flex-wrap items-center gap-2">
          <span className="min-w-[88px] font-semibold text-ink">{L.lang(w.language)}</span>
          {w.approved ? <Tag tone="green">{t("wording.approved")}</Tag> : <Tag tone="grey">{t("wording.notApproved")}</Tag>}
          <span className="text-[12px] text-muted">{t("wording.version")} <Code title={w.current_version}>{w.current_version.slice(0, 12)}…</Code></span>
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant="ghost" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? t("hideText") : t("showText")}</Button>
          {allow.approveWording && !w.approved && <Button size="sm" variant="secondary" onClick={onApprove}>{t("wording.approve")}</Button>}
          {allow.revokeWording && w.approved && <Button size="sm" variant="dangerGhost" onClick={onRevoke}>{t("wording.revoke")}</Button>}
        </span>
      </div>
      {w.approved && w.approved_at && (
        <p className="mt-1 text-[12.5px] text-muted">{t("wording.approvedBy", { id: w.approved_by ?? "", time: pkDateTime(w.approved_at, locale) })}</p>
      )}
      {open && <Preview lines={w.preview} />}
    </li>
  );
}

export function WordingTab({ roles }: { roles: Role[] }) {
  const t = useTranslations("whatsapp");
  const L = useWaLabels();
  const err = useErrorText();
  const allow = can(roles);
  const q = useWording(true);
  const act = useWhatsAppActions();
  const [f, setF] = useState<WordingFilter>(NO_WORDING_FILTER);
  const [approving, setApproving] = useState<Wording | null>(null);
  const [revoking, setRevoking] = useState<Wording | null>(null);
  const [banner, setBanner] = useState<Banner>(null);
  const rows = useMemo(() => q.data ?? [], [q.data]);
  const groups = groupWording(filterWording(rows, f));
  const c = wordingCounts(rows);

  async function approve() {
    const w = approving;
    if (!w) return;
    // CheckedConfirm only calls this once the legal-review box is ticked (where the backend needs it).
    try {
      await act.approve.mutateAsync({ wording_key: w.wording_key, language: w.language, version: w.current_version, legal_review_confirmed: w.needs_legal_review });
      setBanner({ tone: "info", text: `${w.wording_key} · ${L.lang(w.language)} · ${t("wording.approveDone")}` });
    } catch (e) {
      setBanner({ tone: "danger", text: err(e) });
      if (e instanceof ApiError && e.code === "version_changed") q.refetch();
    }
    setApproving(null);
  }
  async function revoke() {
    const w = revoking;
    if (!w) return;
    try {
      await act.revoke.mutateAsync({ wording_key: w.wording_key, language: w.language });
      setBanner({ tone: "info", text: `${w.wording_key} · ${L.lang(w.language)} · ${t("wording.revokeDone")}` });
    } catch (e) { setBanner({ tone: "danger", text: err(e) }); }
    setRevoking(null);
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <div className="flex flex-col gap-3 p-4 sm:p-5">
          <p className="text-[13.5px] text-ink-2">{t("wording.intro")}</p>
          {!allow.approveWording && <p className="text-[12.5px] text-muted">{t("wording.adminOnly")}</p>}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="col-span-2 flex flex-col gap-1.5 md:col-span-1">
              <label htmlFor="wording-q" className="text-[13px] font-semibold text-navy-900">{t("wording.search")}</label>
              <div className="relative">
                <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
                <input id="wording-q" dir="ltr" value={f.q} maxLength={48} onChange={(e) => setF({ ...f, q: e.target.value })}
                  className="h-11 w-full rounded-[10px] border border-line bg-white ps-10 pe-3 text-[14px] focus:outline-none focus:ring-4 focus:ring-blue-100 focus:border-blue-600" />
              </div>
            </div>
            <Select label={t("wording.status")} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as WordingFilter["status"] })}>
              <option value="">{t("wording.all")}</option>
              <option value="approved">{t("wording.approved")}</option>
              <option value="not_approved">{t("wording.notApproved")}</option>
            </Select>
            <Select label={t("wording.kind")} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as WordingFilter["kind"] })}>
              <option value="">{t("wording.all")}</option>
              <option value="safety">{t("wording.safety")}</option>
              <option value="legal">{t("wording.legal")}</option>
            </Select>
            <Select label={t("wording.language")} value={f.lang} onChange={(e) => setF({ ...f, lang: e.target.value as WordingFilter["lang"] })}>
              <option value="">{t("wording.all")}</option>
              {LANGS.map((l) => <option key={l} value={l}>{L.lang(l)}</option>)}
            </Select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] font-semibold text-ink-2" role="status" data-testid="wording-counts">
              {q.data ? t("wording.counts", c) : ""}
            </p>
            <RefreshBar updatedAt={q.dataUpdatedAt} onRefresh={() => q.refetch()} busy={q.isFetching} auto={false} />
          </div>
          <BannerView banner={banner} />
        </div>
      </Card>

      {q.isError ? <Card><LoadError error={q.error} onRetry={() => q.refetch()} /></Card>
        : q.isPending ? <Skeleton className="h-40" />
        : !groups.length ? <Card><EmptyState title={t("wording.empty")} /></Card>
        : <div className="grid gap-4 xl:grid-cols-2" data-testid="wording-groups">{groups.map((g) => {
          const first = g.rows[0];
          return (
            <Card key={g.key} data-wording-key={g.key}>
              <div className="flex flex-wrap items-center gap-2 px-4 pt-4 sm:px-5">
                <Code>{g.key}</Code>
                {first.safety_critical && <Tag tone="red"><ShieldAlert className="me-1 size-3.5" aria-hidden />{t("wording.safety")}</Tag>}
                {first.needs_legal_review && <Tag tone="amber"><Scale className="me-1 size-3.5" aria-hidden />{t("wording.legal")}</Tag>}
              </div>
              {translatedNote(first)
                ? <p data-testid="wording-note" className="px-4 pt-1 text-start text-[12.5px] text-muted sm:px-5">{t("wording.safetyNote")}</p>
                : first.note && <p dir="ltr" className="px-4 pt-1 text-start text-[12.5px] text-muted sm:px-5">{first.note}</p>}
              <ul className="mt-2 divide-y divide-line border-t border-line">
                {g.rows.map((w) => <Row key={w.language} w={w} allow={allow} onApprove={() => setApproving(w)} onRevoke={() => setRevoking(w)} />)}
              </ul>
            </Card>
          );
        })}</div>}

      <CheckedConfirm open={!!approving} title={t("wording.approveTitle")} confirmLabel={t("wording.approveConfirm")}
        box={approving?.needs_legal_review ? t("wording.legalBox") : undefined} needed={t("wording.legalNeeded")}
        loading={act.approve.isPending} danger={approving?.safety_critical}
        warning={approving?.safety_critical ? t("wording.safetyWarn") : undefined}
        onCancel={() => setApproving(null)} onConfirm={approve}>
        {approving && (
          <>
            <p>{t("wording.approveText", { lang: L.lang(approving.language) })}</p>
            <p className="mt-2 text-[12.5px]"><Code>{approving.wording_key}</Code> · {t("wording.version")} <Code>{approving.current_version}</Code></p>
            <div className="max-h-48 overflow-y-auto"><Preview lines={approving.preview} /></div>
          </>
        )}
      </CheckedConfirm>
      <CheckedConfirm open={!!revoking} title={t("wording.revokeTitle")} confirmLabel={t("wording.revokeConfirm")} danger
        loading={act.revoke.isPending} onCancel={() => setRevoking(null)} onConfirm={revoke}>
        {revoking && (
          <>
            <p>{t("wording.revokeText")}</p>
            <p className="mt-2 text-[12.5px]"><Code>{revoking.wording_key}</Code> · {L.lang(revoking.language)}</p>
          </>
        )}
      </CheckedConfirm>
    </div>
  );
}
