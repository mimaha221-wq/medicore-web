"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { CalendarCog, Pencil, Plus, Lock } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Sheet } from "@/components/ui/Sheet";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { LockedToggle } from "@/components/ui/LockedToggle";
import { Alert, EmptyState, ErrorState, Skeleton } from "@/components/ui/Feedback";
import { CheckedConfirm } from "@/components/whatsapp/Shared";
import { Tag } from "@/components/whatsapp/Chips";
import { ApiError } from "@/lib/api/errors";
import { usePolicies, useSavePolicy } from "@/lib/settings/api";
import {
  bodyFor, canEditRules, changes, DEPT_CODE_MAX, deptCodeProblem, formFrom, formProblems, POLICY_NUMBERS, sortPolicies,
  type NumberKey, type Policy, type PolicyBody, type PolicyForm,
} from "@/lib/settings/logic";
import type { Role } from "@/lib/shared/roles";

type Editing = { mode: "edit"; policy: Policy } | { mode: "add"; base: Policy } | null;

export function BookingRulesCard({ roles }: { roles: Role[] }) {
  const t = useTranslations("settings.booking");
  const tc = useTranslations("common");
  const te = useTranslations("errors");
  const q = usePolicies();
  const save = useSavePolicy();
  const admin = canEditRules(roles);
  const [editing, setEditing] = useState<Editing>(null);
  const [form, setForm] = useState<PolicyForm | null>(null);
  const [code, setCode] = useState("");
  const [confirm, setConfirm] = useState<PolicyBody | null>(null);
  const [banner, setBanner] = useState<{ tone: "info" | "danger"; text: string } | null>(null);

  const rows = q.data ? sortPolicies(q.data) : [];
  const hospital = rows.find((p) => !p.department_code) ?? null;
  const num = (key: NumberKey, v: number) => t(`units.${key}`, { n: v });

  function open(e: NonNullable<Editing>) {
    setBanner(null); setCode("");
    setForm(formFrom(e.mode === "edit" ? e.policy : e.base));
    setEditing(e);
  }
  const problems = form ? formProblems(form) : {};
  const codeProblem = editing?.mode === "add" ? deptCodeProblem(code, rows) : null;
  const before = editing?.mode === "edit" ? editing.policy : null;
  const draft = editing && form && !Object.keys(problems).length && !codeProblem
    ? bodyFor(editing.mode === "edit" ? editing.policy : editing.base, form, editing.mode === "edit" ? editing.policy.department_code ?? null : code)
    : null;
  const diff = draft ? changes(before, draft) : [];

  async function submit(body: PolicyBody) {
    try {
      const out = await save.mutateAsync(body);
      setEditing(null); setForm(null);
      setBanner({ tone: "info", text: t("saved", { scope: out.department_code ?? t("hospitalWide") }) });
    } catch (e) {
      const notFound = e instanceof ApiError && e.status === 404 && body.department_code;
      setBanner({ tone: "danger", text: notFound ? t("deptNotFound", { code: body.department_code! }) : te(e instanceof ApiError ? e.key : "generic") });
      setEditing(null); setForm(null);
    } finally {
      setConfirm(null);
    }
  }

  return (
    <Card id="booking" aria-busy={q.isPending}>
      <CardHeader title={t("title")} subtitle={t("subtitle")} icon={<CalendarCog className="size-[18px]" aria-hidden />}
        action={admin && hospital ? <Button size="sm" variant="secondary" icon={<Plus className="size-3.5" aria-hidden />} onClick={() => open({ mode: "add", base: hospital })}>{t("addDept")}</Button> : undefined} />
      <div className="px-5 pb-5 pt-4">
        {banner && <Alert tone={banner.tone} className="mb-4">{banner.text}</Alert>}
        <div className="mb-4 grid gap-3 md:grid-cols-2">
          <LockedToggle label={t("approval")} on={hospital?.approval_required ?? true} note={t("approvalNote")} onLabel={t("on")} offLabel={t("off")} />
          <LockedToggle label={t("autoConfirm")} on={hospital?.auto_confirm_enabled ?? false} note={t("autoConfirmNote")} onLabel={t("on")} offLabel={t("off")} />
        </div>
        <p className="mb-4 flex items-start gap-1.5 text-[12.5px] text-muted"><Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />{t("pilotLock")}</p>
        {q.isPending ? <div className="space-y-2"><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
          : q.isError ? <ErrorState title={t("loadError")} text={te(q.error instanceof ApiError ? q.error.key : "generic")}
              action={<Button size="sm" variant="secondary" onClick={() => q.refetch()}>{te("retry")}</Button>} />
          : !rows.length ? <EmptyState title={t("empty")} />
          : (
            <ul className="grid gap-3 xl:grid-cols-2" data-testid="policy-list">
              {rows.map((p) => (
                <li key={p.department_id ?? "hospital"} data-policy={p.department_code ?? "hospital"} className="rounded-[14px] border border-line p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="flex flex-wrap items-center gap-2 text-[14.5px] font-bold text-navy-900">
                      {p.department_code ? <><span>{t("department")}</span><bdi dir="ltr" className="font-mono text-[13px]">{p.department_code}</bdi></> : t("hospitalWide")}
                      {!p.approval_required && <Tag tone="amber">{t("noApproval")}</Tag>}
                      {p.auto_confirm_enabled && <Tag tone="amber">{t("autoConfirmOn")}</Tag>}
                    </p>
                    {admin && <Button size="sm" variant="ghost" icon={<Pencil className="size-3.5" aria-hidden />} onClick={() => open({ mode: "edit", policy: p })}
                      aria-label={t("editAria", { scope: p.department_code ?? t("hospitalWide") })}>{t("edit")}</Button>}
                  </div>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                    {POLICY_NUMBERS.map(({ key }) => (
                      <div key={key}>
                        <dt className="text-[12px] text-muted">{t(`fields.${key}`)}</dt>
                        <dd className="mt-0.5 text-[14px] font-semibold text-ink tabular" data-field={key}>{num(key, p[key])}</dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ul>
          )}
        <p className="mt-4 text-[12.5px] text-muted">{t("deptNote")}</p>
        {!admin && <p className="mt-1 text-[12.5px] text-muted">{t("adminOnly")}</p>}
      </div>

      <Sheet open={!!editing} onClose={() => { setEditing(null); setForm(null); }} closeLabel={tc("close")}
        title={editing?.mode === "add" ? t("addTitle") : t("editTitle", { scope: before?.department_code ?? t("hospitalWide") })}
        subtitle={t("editSubtitle")}
        footer={<div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => { setEditing(null); setForm(null); }}>{tc("cancel")}</Button>
          <Button disabled={!draft || (editing?.mode === "edit" && !diff.length)} onClick={() => draft && setConfirm(draft)}>{t("review")}</Button>
        </div>}>
        {editing && form && (
          <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (draft) setConfirm(draft); }}>
            {editing.mode === "add" && (
              <>
                <Field label={t("deptCode")} hint={t("deptCodeHint")} maxLength={DEPT_CODE_MAX} dir="ltr" autoComplete="off" value={code}
                  onChange={(e) => setCode(e.target.value)}
                  error={code && codeProblem ? t(`codeProblems.${codeProblem}`) : undefined} />
                <Alert tone="warn">{t("addWarn")}</Alert>
              </>
            )}
            {POLICY_NUMBERS.map(({ key, min, max }) => (
              <Field key={key} label={t(`fields.${key}`)} hint={t(`hints.${key}`, { min, max })} type="number" inputMode="numeric" dir="ltr"
                min={min} max={max} name={key} value={form[key]}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                error={problems[key] ? t("range", { min, max }) : undefined} />
            ))}
            <div className="grid gap-2">
              <LockedToggle label={t("approval")} on={(editing.mode === "edit" ? editing.policy : editing.base).approval_required} note={t("lockedInEditor")} onLabel={t("on")} offLabel={t("off")} />
              <LockedToggle label={t("autoConfirm")} on={(editing.mode === "edit" ? editing.policy : editing.base).auto_confirm_enabled} note={t("lockedInEditor")} onLabel={t("on")} offLabel={t("off")} />
            </div>
            {editing.mode === "edit" && !diff.length && <p className="text-[12.5px] text-muted">{t("noChanges")}</p>}
            <button type="submit" hidden aria-hidden tabIndex={-1} />
          </form>
        )}
      </Sheet>

      {editing?.mode === "add" ? (
        <CheckedConfirm open={!!confirm} title={t("confirmAddTitle", { code: confirm?.department_code ?? "" })} confirmLabel={t("saveRules")}
          box={t("addBox")} needed={t("addNeeded")} warning={t("addWarn")} loading={save.isPending}
          onCancel={() => setConfirm(null)} onConfirm={() => confirm && submit(confirm)}>
          <ChangeList body={confirm} before={null} />
        </CheckedConfirm>
      ) : (
        <ConfirmDialog open={!!confirm} title={t("confirmTitle", { scope: before?.department_code ?? t("hospitalWide") })} confirmLabel={t("saveRules")}
          cancelLabel={tc("cancel")} loading={save.isPending} onCancel={() => setConfirm(null)} onConfirm={() => confirm && submit(confirm)}>
          <ChangeList body={confirm} before={before} />
          <p className="mt-3 text-[13px] text-muted">{t("auditNote")}</p>
        </ConfirmDialog>
      )}
    </Card>
  );
}

function ChangeList({ body, before }: { body: PolicyBody | null; before: Policy | null }) {
  const t = useTranslations("settings.booking");
  if (!body) return null;
  const rows = changes(before, body);
  return (
    <ul className="space-y-1.5 text-[13.5px]" data-testid="policy-changes">
      {rows.map((c) => (
        <li key={c.key} className="flex flex-wrap justify-between gap-2">
          <span className="text-ink-2">{t(`fields.${c.key}`)}</span>
          <span className="font-semibold text-navy-900 tabular">
            {c.from !== null ? t("fromTo", { from: t(`units.${c.key}`, { n: c.from }), to: t(`units.${c.key}`, { n: c.to }) }) : t(`units.${c.key}`, { n: c.to })}
          </span>
        </li>
      ))}
    </ul>
  );
}
