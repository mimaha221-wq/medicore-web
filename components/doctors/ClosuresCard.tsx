"use client";
import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Building2, Plus, Trash2 } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Alert, EmptyState, ErrorState, Skeleton } from "@/components/ui/Feedback";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ConfirmDangerDialog } from "@/components/ui/ConfirmDangerDialog";
import { useClosures } from "@/lib/dashboard/api";
import { useClosureActions } from "@/lib/doctors/api";
import { canEdit, closureBody, closureProblems, LIMITS, sortClosures, type Affected, type Closure, type ClosureForm } from "@/lib/doctors/logic";
import { dateLabel, pktDate } from "@/lib/appointments/logic";
import { ApiError } from "@/lib/api/errors";
import type { Role } from "@/lib/shared/roles";

const EMPTY: ClosureForm = { from: "", to: "", nameEn: "", nameUr: "", depts: "", cancel: false };

// Hospital closures (public holidays, whole-hospital or by department). Read: everyone;
// add/remove: supervisor. "Also cancel affected bookings" cannot be undone.
export function ClosuresCard({ roles }: { roles: Role[] }) {
  const t = useTranslations("doctors.closures");
  const tc = useTranslations("common");
  const te = useTranslations("errors");
  const locale = useLocale();
  const q = useClosures();
  const { add, remove } = useClosureActions();
  const sup = canEdit(roles, "closure");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState<ClosureForm>(EMPTY);
  const [tried, setTried] = useState(false);
  const [danger, setDanger] = useState(false);
  const [removing, setRemoving] = useState<Closure | null>(null);
  const [result, setResult] = useState<{ affected: Affected | null | undefined; from: string } | null>(null);
  const [removed, setRemoved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const problems = closureProblems(form);
  const err = (k: keyof ClosureForm) => (tried && problems[k] ? t(`problems.${problems[k]}`, { len: LIMITS.closureName }) : undefined);
  const set = (p: Partial<ClosureForm>) => setForm({ ...form, ...p });
  const today = pktDate();
  const name = (c: Closure) => (locale === "ur" && c.name_ur ? c.name_ur : c.name_en);
  const range = (c: Closure) => c.starts_on === c.ends_on ? dateLabel(c.starts_on, locale, { day: "numeric", month: "long", year: "numeric" })
    : `${dateLabel(c.starts_on, locale, { day: "numeric", month: "short" })} – ${dateLabel(c.ends_on, locale, { day: "numeric", month: "short", year: "numeric" })}`;

  async function send() {
    setError(null);
    try {
      const r = await add.mutateAsync(closureBody(form));
      setResult({ affected: r.affected, from: form.from }); setAdding(false); setForm(EMPTY); setTried(false);
    } catch (e) {
      setError(e instanceof ApiError && e.status === 404 ? t("unknownDept") : te(e instanceof ApiError ? e.key : "generic"));
    }
    setDanger(false);
  }
  function submit() {
    setTried(true); setResult(null); setRemoved(false);
    if (Object.keys(problems).length) return;
    if (form.cancel) setDanger(true); else send();
  }
  async function doRemove() {
    if (!removing) return;
    setError(null);
    try { await remove.mutateAsync(removing.id); setRemoved(true); setResult(null); }
    catch (e) { setError(te(e instanceof ApiError ? e.key : "generic")); }
    setRemoving(null);
  }
  const rows = sortClosures(q.data ?? [], today);
  return (
    <Card>
      <CardHeader title={t("title")} subtitle={t("subtitle")} icon={<Building2 className="size-[18px]" aria-hidden />}
        action={sup && !adding ? <Button size="sm" variant="secondary" icon={<Plus className="size-4" aria-hidden />} onClick={() => { setAdding(true); setResult(null); setRemoved(false); }}>{t("add")}</Button> : undefined} />
      <div className="flex flex-col gap-4 px-5 pb-5 pt-4" data-testid="closures-card">
        {result && (
          <Alert tone={result.affected?.cancelled ? "warn" : "info"}>
            <span data-testid="closure-result">{t("added", { count: result.affected?.count ?? 0, cancelled: result.affected?.cancelled ?? 0 })}</span>{" "}
            {(result.affected?.count ?? 0) > 0 && <Link className="font-semibold underline" href={`/${locale}/appointments?date=${result.from}`}>{t("openDay")}</Link>}
          </Alert>
        )}
        {removed && <Alert tone="info">{t("removed")}</Alert>}
        {error && <Alert tone="danger">{error}</Alert>}
        {q.isPending ? <Skeleton className="h-16" />
          : q.isError ? <ErrorState title={t("loadError")} text={te(q.error instanceof ApiError ? q.error.key : "generic")} action={<Button size="sm" variant="secondary" onClick={() => q.refetch()}>{te("retry")}</Button>} />
          : !rows.length ? <EmptyState title={t("empty")} text={t("emptyText")} />
          : (
            <ul className="divide-y divide-line rounded-[12px] border border-line" data-testid="closure-list">
              {rows.map((c) => (
                <li key={c.id} data-row={c.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-[13.5px]">
                  <span className="min-w-0">
                    <bdi className="block font-semibold text-navy-900">{name(c)}</bdi>
                    <span className="block text-[12.5px] text-muted">
                      {range(c)} · {c.department_ids.length ? t("departments", { n: c.department_ids.length }) : t("wholeHospital")}
                      {c.ends_on < today && <> · {t("past")}</>}
                    </span>
                  </span>
                  {sup && <Button size="sm" variant="ghost" icon={<Trash2 className="size-4" aria-hidden />} onClick={() => setRemoving(c)} aria-label={t("removeLabel", { name: name(c) })}>{t("remove")}</Button>}
                </li>
              ))}
            </ul>
          )}

        {sup && adding && (
          <form className="grid gap-3 rounded-[14px] border border-blue-100 bg-[#FAFCFF] p-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); submit(); }} data-testid="closure-form" noValidate>
            <p className="text-[14px] font-bold text-navy-900 sm:col-span-2">{t("addTitle")}</p>
            <Field label={t("from")} type="date" dir="ltr" value={form.from} onChange={(e) => set({ from: e.target.value })} error={err("from")} />
            <Field label={t("to")} type="date" dir="ltr" value={form.to} onChange={(e) => set({ to: e.target.value })} error={err("to")} />
            <Field label={t("nameEn")} dir="ltr" maxLength={LIMITS.closureName} value={form.nameEn} onChange={(e) => set({ nameEn: e.target.value })} error={err("nameEn")} />
            <Field label={t("nameUr")} dir="rtl" lang="ur" maxLength={LIMITS.closureName} value={form.nameUr} onChange={(e) => set({ nameUr: e.target.value })} error={err("nameUr")} hint={t("optional")} />
            <Field className="sm:col-span-2" label={t("depts")} dir="ltr" value={form.depts} onChange={(e) => set({ depts: e.target.value })} error={err("depts")} hint={t("deptsHint")} />
            <label className="flex items-start gap-2 rounded-[10px] border border-[#F3B8B2] bg-[#FEF3F2] px-3 py-2.5 text-[13.5px] sm:col-span-2">
              <input type="checkbox" className="mt-0.5 size-4 accent-[#D92D20]" checked={form.cancel} onChange={(e) => set({ cancel: e.target.checked })} data-testid="closure-cancel-bookings" />
              <span><b className="text-[#B42318]">{t("cancelBookings")}</b><span className="block text-[12.5px] text-ink-2">{t("cancelBookingsHint")}</span></span>
            </label>
            <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
              <Button type="button" variant="secondary" onClick={() => { setAdding(false); setTried(false); setForm(EMPTY); }}>{tc("cancel")}</Button>
              <Button type="submit" variant={form.cancel ? "danger" : "primary"} loading={add.isPending && !danger}>{form.cancel ? t("saveAndCancel") : t("save")}</Button>
            </div>
          </form>
        )}
        {!sup && <p className="text-[12.5px] text-muted">{t("supervisorOnly")}</p>}
      </div>
      <ConfirmDangerDialog open={danger} title={t("dangerTitle")} expected={form.from} confirmLabel={t("saveAndCancel")} loading={add.isPending}
        onCancel={() => setDanger(false)} onConfirm={send}>
        <p>{t("dangerText")}</p>
      </ConfirmDangerDialog>
      <ConfirmDialog open={!!removing} title={t("removeTitle")} confirmLabel={t("remove")} cancelLabel={tc("cancel")} danger loading={remove.isPending}
        onCancel={() => setRemoving(null)} onConfirm={doRemove}>
        {removing && <p>{t("removeText", { name: name(removing) })}</p>}
      </ConfirmDialog>
    </Card>
  );
}
