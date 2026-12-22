"use client";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { MessageCircle, UserRound, Languages, ShieldCheck, Info, Check, Minus, ArrowUpRight } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";
import { LockedToggle } from "@/components/ui/LockedToggle";
import { Alert, Skeleton } from "@/components/ui/Feedback";
import { StatusChip } from "@/components/ui/StatusChip";
import { LockedButton } from "@/components/whatsapp/Chips";
import { useReminders, useSending } from "@/lib/whatsapp/api";
import { usePolicies } from "@/lib/settings/api";
import { minutesLeft, ROLE_MATRIX } from "@/lib/settings/logic";
import { pkDateTime } from "@/lib/handovers/logic";
import { ApiError } from "@/lib/api/errors";
import { hasRole, ROLES, topRole, type Role } from "@/lib/shared/roles";
import { cn } from "@/lib/ui/cn";

const linkCls = "inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-white px-3 text-[13px] font-semibold text-navy-900 hover:bg-blue-50";

function Fact({ label, children, testId }: { label: string; children: React.ReactNode; testId?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5" data-testid={testId}>
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="text-[14px] font-semibold text-ink">{children}</dd>
    </div>
  );
}

/** WhatsApp and reminder settings: read only here; changes stay on the WhatsApp agent screen (F3). */
export function WhatsAppSettingsCard() {
  const t = useTranslations("settings.whatsapp");
  const te = useTranslations("errors");
  const locale = useLocale();
  const sending = useSending(true);
  const reminders = useReminders(true);
  const s = sending.data, r = reminders.data;
  const err = sending.error ?? reminders.error;
  return (
    <Card id="whatsapp" aria-busy={sending.isPending || reminders.isPending}>
      <CardHeader title={t("title")} subtitle={t("subtitle")} icon={<MessageCircle className="size-[18px]" aria-hidden />} />
      <div className="px-5 pb-5 pt-4">
        {err ? <Alert tone="danger">{te(err instanceof ApiError ? err.key : "generic")}</Alert>
          : !s || !r ? <div className="space-y-2"><Skeleton className="h-12" /><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
          : (
            <>
              <div className="grid gap-3 lg:grid-cols-3" data-testid="wa-switches">
                <LockedToggle label={t("sending")} on={s.enabled} note={s.ready ? t("ready") : t("notReady", { n: s.missing.length })} onLabel={t("on")} offLabel={t("off")} />
                <LockedToggle label={t("reminders")} on={r.enabled} note={r.ready ? t("ready") : t("notReady", { n: r.missing.length })} onLabel={t("on")} offLabel={t("off")} />
                <LockedToggle label={t("fallback")} on={r.english_template_fallback} note={t("fallbackNote")} onLabel={t("on")} offLabel={t("off")} />
              </div>
              <dl className="mt-4 divide-y divide-line rounded-[12px] border border-line px-4">
                <Fact label={t("evening")} testId="wa-evening"><bdi dir="ltr">{r.evening_time}</bdi></Fact>
                <Fact label={t("quiet")} testId="wa-quiet"><bdi dir="ltr">{r.quiet_start} – {r.quiet_end}</bdi></Fact>
                <Fact label={t("lastChange")}>
                  {s.changed_at ? <span className="ltr-text">{s.changed_by} · {pkDateTime(s.changed_at, locale)}</span> : <span className="font-normal text-muted">{t("never")}</span>}
                </Fact>
              </dl>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <LockedButton label={t("turnOn")} />
                <Link className={linkCls} href={`/${locale}/whatsapp?tab=overview`}>{t("openOverview")}<ArrowUpRight className="size-3.5 rtl:-scale-x-100" aria-hidden /></Link>
                <Link className={linkCls} href={`/${locale}/whatsapp?tab=reminders`}>{t("openTiming")}<ArrowUpRight className="size-3.5 rtl:-scale-x-100" aria-hidden /></Link>
              </div>
              <p className="mt-3 text-[12.5px] text-muted">{t("whereToChange")}</p>
            </>
          )}
      </div>
    </Card>
  );
}

export function AccessCard({ roles, staffId, expiresAt }: { roles: Role[]; staffId: string; expiresAt: number }) {
  const t = useTranslations("settings.access");
  const tr = useTranslations("roles");
  const locale = useLocale();
  const mine = topRole(roles);
  // "Minutes left" uses the browser clock after the page is shown (the server and the browser
  // could otherwise disagree on the minute and React would report a mismatch), and stays current.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return (
    <Card id="access">
      <CardHeader title={t("title")} subtitle={t("subtitle")} icon={<UserRound className="size-[18px]" aria-hidden />} />
      <div className="px-5 pb-5 pt-4">
        <dl className="divide-y divide-line rounded-[12px] border border-line px-4">
          <Fact label={t("staffId")} testId="access-staff"><bdi dir="ltr">{staffId}</bdi></Fact>
          <Fact label={t("role")} testId="access-role"><StatusChip tone="confirmed">{tr(mine)}</StatusChip></Fact>
          <Fact label={t("session")} testId="access-session">
            <span>{pkDateTime(new Date(expiresAt * 1000).toISOString(), locale)} {now !== null && <span className="font-normal text-muted">· {t("minutesLeft", { n: minutesLeft(expiresAt, now) })}</span>}</span>
          </Fact>
        </dl>
        <h3 className="mt-5 mb-2 text-[13.5px] font-bold text-navy-900">{t("matrixTitle")}</h3>
        <ScrollRegion label={t("matrixTitle")} className="relative rounded-[12px] border border-line">
          <table className="w-full text-[13.5px]" data-testid="role-matrix">
            <caption className="sr-only">{t("matrixTitle")}</caption>
            <thead>
              <tr className="border-b border-line bg-page">
                <th scope="col" className="px-4 py-2.5 text-start text-[12px] font-semibold text-muted">{t("action")}</th>
                {ROLES.map((r) => (
                  <th key={r} scope="col" className={cn("px-2 py-2.5 text-center text-[12px] font-semibold sm:px-3", r === mine ? "text-blue-600" : "text-muted")}>
                    {tr(r)}{r === mine && <span className="sr-only"> ({t("you")})</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {ROLE_MATRIX.map((m) => (
                <tr key={m.key}>
                  <th scope="row" className="px-3 py-2.5 text-start font-medium text-ink-2 sm:px-4">{t(`matrix.${m.key}`)}</th>
                  {ROLES.map((r) => (
                    <td key={r} className={cn("px-2 py-2.5 text-center sm:px-3", r === mine && "bg-ice/60")}>
                      {hasRole([r], m.min)
                        ? <Check className="mx-auto size-4 text-[#067647]" aria-label={t("yes")} />
                        : <Minus className="mx-auto size-4 text-[#98A2B3]" aria-label={t("no")} />}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
        <p className="mt-3 text-[12.5px] text-muted">{t("matrixNote")}</p>
      </div>
    </Card>
  );
}

export function RegionCard() {
  const t = useTranslations("settings.region");
  const locale = useLocale();
  const opt = (l: "en" | "ur", label: string) => (
    <Link href={`/${l}/settings#region`} aria-current={l === locale ? "true" : undefined} lang={l}
      className={cn("inline-flex h-10 items-center rounded-[10px] border px-4 text-[14px] font-semibold",
        l === locale ? "border-blue-600 bg-blue-600 text-white" : "border-line bg-white text-navy-900 hover:bg-blue-50")}>{label}</Link>
  );
  return (
    <Card id="region">
      <CardHeader title={t("title")} subtitle={t("subtitle")} icon={<Languages className="size-[18px]" aria-hidden />} />
      <div className="px-5 pb-5 pt-4">
        <p className="mb-2 text-[13px] font-semibold text-navy-900">{t("language")}</p>
        <div className="flex flex-wrap gap-2" data-testid="language-options">{opt("en", "English")}{opt("ur", "اردو")}</div>
        <p className="mt-2 text-[12.5px] text-muted">{t("languageNote")}</p>
        <dl className="mt-4 divide-y divide-line rounded-[12px] border border-line px-4">
          <Fact label={t("timeZone")}>{t("timeZoneValue")}</Fact>
          <Fact label={t("dates")}>{t("datesValue")}</Fact>
          <Fact label={t("patientLanguages")}>{t("patientLanguagesValue")}</Fact>
        </dl>
        <p className="mt-3 text-[12.5px] text-muted">{t("regionNote")}</p>
      </div>
    </Card>
  );
}

type SwitchRow = { name: string; on: boolean | null };

export function SystemCard({ roles, lockOn }: { roles: Role[]; lockOn: boolean }) {
  const t = useTranslations("settings.system");
  const te = useTranslations("errors");
  const sup = hasRole(roles, "supervisor");
  const policies = usePolicies();
  const sending = useSending(sup);
  const reminders = useReminders(sup);
  const rows: SwitchRow[] = [
    { name: "MEDICORE_WHATSAPP_ENABLED", on: sending.data ? sending.data.global_enabled : null },
    { name: "MEDICORE_REMINDERS_ENABLED", on: reminders.data ? reminders.data.global_enabled : null },
    { name: "MEDICORE_ENGLISH_TEMPLATE_FALLBACK_ALLOWED", on: reminders.data ? reminders.data.fallback_allowed : null },
    { name: "MEDICORE_BOOKING_AGENT_ENABLED", on: null },
    { name: "MEDICORE_WHATSAPP_ALLOW_REAL_META", on: null },
  ];
  const reported = new Set(["MEDICORE_WHATSAPP_ENABLED", "MEDICORE_REMINDERS_ENABLED", "MEDICORE_ENGLISH_TEMPLATE_FALLBACK_ALLOWED"]);
  return (
    <Card id="system">
      <CardHeader title={t("title")} subtitle={t("subtitle")} icon={<ShieldCheck className="size-[18px]" aria-hidden />} />
      <div className="px-5 pb-5 pt-4">
        <dl className="divide-y divide-line rounded-[12px] border border-line px-4">
          <Fact label={t("backend")} testId="system-backend">
            {policies.isPending ? <Skeleton className="h-4 w-24" />
              : policies.isError ? <StatusChip tone="red">{te(policies.error instanceof ApiError ? policies.error.key : "generic")}</StatusChip>
              : <StatusChip tone="ok">{t("connected")}</StatusChip>}
          </Fact>
          <Fact label={t("lock")} testId="system-lock">
            {lockOn ? <StatusChip tone="ok">{t("lockOn")}</StatusChip> : <StatusChip tone="red">{t("lockOff")}</StatusChip>}
          </Fact>
        </dl>
        <h3 className="mt-5 mb-2 text-[13.5px] font-bold text-navy-900">{t("switchesTitle")}</h3>
        {!sup ? <p className="text-[13px] text-muted">{t("supervisorOnly")}</p> : (
          <ul className="divide-y divide-line rounded-[12px] border border-line" data-testid="system-switches">
            {rows.map((r) => (
              <li key={r.name} data-switch={r.name} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                <bdi dir="ltr" className="font-mono text-[12.5px] text-ink-2 [overflow-wrap:anywhere]">{r.name}</bdi>
                {!reported.has(r.name) ? <span className="text-[12.5px] text-muted">{t("notReported")}</span>
                  : r.on === null ? (sending.isError || reminders.isError ? <span className="text-[12.5px] text-[#B42318]">{t("couldNotLoad")}</span> : <Skeleton className="h-4 w-12" />)
                  : <StatusChip tone={r.on ? "red" : "done"}>{r.on ? t("on") : t("off")}</StatusChip>}
              </li>
            ))}
          </ul>
        )}
        <h3 className="mt-5 mb-2 text-[13.5px] font-bold text-navy-900">{t("protectionsTitle")}</h3>
        <ul className="list-disc space-y-1 ps-5 text-[13px] text-ink-2">
          {(["cookie", "token", "csrf", "tenant", "roles", "audit"] as const).map((k) => <li key={k}>{t(`protections.${k}`)}</li>)}
        </ul>
      </div>
    </Card>
  );
}

export function NotAvailableCard() {
  const t = useTranslations("settings.notAvailable");
  return (
    <aside id="notAvailable" className="rounded-[14px] border border-line bg-white p-5 text-[13px] text-muted">
      <p className="mb-2 flex items-center gap-1.5 text-[14px] font-bold text-navy-900"><Info className="size-4" aria-hidden />{t("title")}</p>
      <ul className="list-disc space-y-1.5 ps-5" data-testid="not-available">
        {(["profile", "staff", "departments", "signIn", "notifications", "audit", "calendar"] as const).map((k) => <li key={k}>{t(k)}</li>)}
      </ul>
    </aside>
  );
}
