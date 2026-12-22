"use client";
import { useLocale, useTranslations } from "next-intl";
import { CalendarDays, Clock, Headset, Phone, Check, X, Plus } from "lucide-react";
import { Button, IconButton } from "@/components/ui/Button";
import { Card, CardHeader, PageHeader } from "@/components/ui/Card";
import { StatusChip, APPOINTMENT_STATUSES, STATUS_TONE, SOURCES, SOURCE_TONE } from "@/components/ui/StatusChip";
import { Field } from "@/components/ui/Field";
import { Alert, EmptyState, ErrorState, Skeleton } from "@/components/ui/Feedback";
import { KpiCard } from "@/components/ui/Kpi";
import { Table, Td } from "@/components/ui/Table";
import { LockedToggle } from "@/components/ui/LockedToggle";
import { WelcomeBanner } from "@/components/brand/WelcomeBanner";

const SWATCHES = [
  ["Navy 900", "#0A1A3A"], ["Navy 800", "#11264D"], ["Navy 700", "#1C3767"], ["Clinical blue", "#1D63D6"],
  ["Sky", "#6FB1F2"], ["Ice", "#EAF2FE"], ["Blue 100", "#D6E6FD"], ["Page", "#F3F7FD"],
  ["Ink", "#0F1B33"], ["Muted", "#54627C"], ["Line", "#E2E9F3"], ["White", "#FFFFFF"],
] as const;

// Sample rows for layout only (no backend data is shown in the gallery).
const ROWS = [
  { time: "09:00", patient: "Sample patient 1", doctor: "Dr. Sample A", status: "confirmed", source: "ai_agent" },
  { time: "09:20", patient: "Sample patient 2", doctor: "Dr. Sample A", status: "pending_approval", source: "ai_agent" },
  { time: "10:00", patient: "Sample patient 3", doctor: "Dr. Sample B", status: "completed", source: "walk_in" },
  { time: "10:40", patient: "Sample patient 4", doctor: "Dr. Sample C", status: "cancelled_by_patient", source: "staff" },
] as const;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader title={title} />
      <div className="p-5">{children}</div>
    </Card>
  );
}

export function Gallery() {
  const t = useTranslations();
  const g = useTranslations("gallery");
  const locale = useLocale();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={g("title")} subtitle={g("subtitle")} />

      <Section title={g("banner")}>
        <WelcomeBanner rtl={locale === "ur"} doctorLabel={t("app.doctorIllustration")}
          dateLine={<span className="ltr-text">16 Dec 2026</span>} title={t("dashboard.afternoon")} text={t("dashboard.bannerText")}
          actions={<><Button icon={<Check className="size-4" />}>{t("common.approve")}</Button><Button variant="secondary" icon={<Headset className="size-4" />}>{t("nav.handovers")}</Button></>} />
      </Section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Section title={g("colours")}>
          <ul className="grid grid-cols-3 sm:grid-cols-4 gap-3">
            {SWATCHES.map(([name, hex]) => (
              <li key={hex} className="rounded-[12px] border border-line overflow-hidden">
                <span className="block h-14" style={{ background: hex }} />
                <span className="block px-2.5 py-2 text-[12px]"><b className="block text-navy-900 ltr-text">{name}</b><span className="ltr-text text-muted">{hex}</span></span>
              </li>
            ))}
          </ul>
        </Section>
        <Section title={g("type")}>
          <div className="flex flex-col gap-3">
            <p className="title-font text-[34px] font-extrabold tracking-[-0.8px] text-navy-900">{t("dashboard.morning")}</p>
            <p className="title-font text-[26px] font-extrabold text-navy-900">{t("nav.appointments")}</p>
            <p className="text-[15px] font-bold text-navy-900">{t("dashboard.connectionTitle")}</p>
            <p className="text-[14px] text-ink-2">{t("dashboard.bannerText")}</p>
            <p className="text-[12.5px] text-muted">{g("fieldHint")}</p>
            <p className="text-[13px] text-muted ltr-text">Plus Jakarta Sans · Noto Naskh Arabic · Noto Nastaliq Urdu</p>
          </div>
        </Section>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Section title={g("buttons")}>
          <div className="flex flex-wrap gap-3 items-center">
            <Button icon={<Plus className="size-4" />}>{g("primary")}</Button>
            <Button variant="secondary">{g("secondary")}</Button>
            <Button variant="ghost">{g("ghost")}</Button>
            <Button variant="danger" icon={<X className="size-4" />}>{g("danger")}</Button>
            <Button disabled>{g("disabled")}</Button>
            <Button loading>{t("common.loading")}</Button>
            <Button size="sm" variant="secondary">{t("common.viewAll")}</Button>
            <IconButton label={t("nav.appointments")}><CalendarDays className="size-5" /></IconButton>
          </div>
        </Section>
        <Section title={g("chips")}>
          <div className="flex flex-wrap gap-2">
            {APPOINTMENT_STATUSES.map((s) => <StatusChip key={s} tone={STATUS_TONE[s]}>{t(`status.${s}`)}</StatusChip>)}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {SOURCES.map((s) => <StatusChip key={s} tone={SOURCE_TONE[s]} dot={false}>{t(`source.${s}`)}</StatusChip>)}
            <StatusChip tone="emg">{g("alertDanger").split(":")[0]}</StatusChip>
          </div>
        </Section>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Section title={g("fields")}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={g("fieldLabel")} hint={g("fieldHint")} icon={<Phone className="size-4" />} inputMode="tel" dir="ltr" placeholder="0300 1234567" />
            <Field label={g("fieldLabel")} error={g("fieldError")} icon={<Phone className="size-4" />} inputMode="tel" dir="ltr" defaultValue="0300 12" />
          </div>
        </Section>
        <Section title={g("switches")}>
          <div className="flex flex-col gap-3">
            <LockedToggle label={g("sendingSwitch")} on={false} note={g("sendingSwitchNote")} onLabel={t("safety.on")} offLabel={t("safety.off")} />
            <LockedToggle label={t("safety.reminders")} on={false} note={t("safety.lockedNote")} onLabel={t("safety.on")} offLabel={t("safety.off")} />
          </div>
        </Section>
      </div>

      <Section title={g("feedback")}>
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="flex flex-col gap-3">
            <Alert tone="info">{g("alertInfo")}</Alert>
            <Alert tone="warn">{g("alertWarn")}</Alert>
            <Alert tone="danger">{g("alertDanger")}</Alert>
          </div>
          <div className="rounded-[12px] border border-line"><EmptyState title={g("emptyTitle")} text={g("emptyText")} /></div>
          <div className="rounded-[12px] border border-line"><ErrorState title={t("errors.title")} text={g("errorText")} action={<Button size="sm" variant="secondary">{t("errors.retry")}</Button>} /></div>
        </div>
        <div className="mt-4 grid gap-2 max-w-md"><Skeleton className="h-5 w-2/3" /><Skeleton /><Skeleton className="w-5/6" /></div>
      </Section>

      <Section title={g("kpi")}>
        <div className="grid gap-4 sm:grid-cols-3">
          <KpiCard label={g("kpiToday")} value="128" icon={<CalendarDays className="size-[18px]" />} note={g("kpiNote")} />
          <KpiCard label={g("kpiPending")} value="7" accent="amber" icon={<Clock className="size-[18px]" />} note={g("kpiNote")} />
          <KpiCard label={g("kpiHandovers")} value="3" accent="teal" icon={<Headset className="size-[18px]" />} note={g("kpiNote")} />
        </div>
      </Section>

      <Card>
        <CardHeader title={g("table")} subtitle={g("sampleNote")} />
        <div className="mt-3">
          <Table caption={g("table")} label={g("table")} head={[g("time"), g("patient"), g("doctor"), g("sourceCol"), g("status")]}>
            {ROWS.map((r) => (
              <tr key={r.time} className="hover:bg-blue-50/60">
                <Td className="font-bold text-navy-900"><span className="ltr-text tabular">{r.time}</span></Td>
                <Td><span className="ltr-text">{r.patient}</span></Td>
                <Td className="text-ink-2"><span className="ltr-text">{r.doctor}</span></Td>
                <Td><StatusChip tone={SOURCE_TONE[r.source]} dot={false}>{t(`source.${r.source}`)}</StatusChip></Td>
                <Td><StatusChip tone={STATUS_TONE[r.status]}>{t(`status.${r.status}`)}</StatusChip></Td>
              </tr>
            ))}
          </Table>
        </div>
      </Card>
    </div>
  );
}
