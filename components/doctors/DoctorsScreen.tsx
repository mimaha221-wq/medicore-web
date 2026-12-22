"use client";
import { useCallback, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { CircleSlash, Stethoscope, Building2 } from "lucide-react";
import { Card, CardHeader, PageHeader } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/Feedback";
import { DoctorPicker } from "./DoctorPicker";
import { ScheduleCard } from "./ScheduleCard";
import { LeaveCard } from "./LeaveCard";
import { SittingCancelCard } from "./SittingCancelCard";
import { ClosuresCard } from "./ClosuresCard";
import { UUID_RE } from "@/lib/doctors/logic";
import type { Role } from "@/lib/shared/roles";
import { cn } from "@/lib/ui/cn";

type Tab = "schedules" | "closures";

// Doctors & schedules (F6). Uses only existing routes: timetables, leave, sitting
// cancellation and hospital closures. There is no doctor or department list route.
export function DoctorsScreen({ roles }: { roles: Role[] }) {
  const t = useTranslations("doctors");
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const tab: Tab = sp.get("tab") === "closures" ? "closures" : "schedules";
  const docParam = sp.get("doctor");
  const doctorId = docParam && UUID_RE.test(docParam) ? docParam : null;
  const [known, setKnown] = useState<{ id: string; name: string }[]>([]);
  const onKnown = useCallback((d: { id: string; name: string }[]) => setKnown(d), []);
  const name = known.find((d) => d.id === doctorId)?.name;

  function setParams(p: Record<string, string | undefined>) {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(p)) v ? next.set(k, v) : next.delete(k);
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <div role="tablist" aria-label={t("title")} className="flex max-w-full self-start overflow-x-auto rounded-[12px] bg-white p-1 shadow-card">
        {([["schedules", Stethoscope], ["closures", Building2]] as const).map(([k, Icon]) => (
          <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setParams({ tab: k === "schedules" ? undefined : k })}
            className={cn("flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-[9px] px-3 text-[13.5px] font-semibold",
              tab === k ? "bg-ice text-navy-900" : "text-muted hover:text-navy-900")}>
            <Icon className="size-4" aria-hidden />{t(`tabs.${k}`)}
          </button>
        ))}
      </div>

      {tab === "schedules" ? (
        <>
          <Card>
            <CardHeader title={t("picker.title")} subtitle={doctorId ? (name ?? t("picker.selected")) : t("picker.subtitle")} icon={<Stethoscope className="size-[18px]" aria-hidden />} />
            <div className="px-5 pb-5 pt-4">
              <DoctorPicker value={doctorId} onChange={(id) => setParams({ doctor: id ?? undefined })} onKnown={onKnown} />
            </div>
          </Card>
          {doctorId ? (
            <div className="grid min-w-0 gap-5 [&>*]:min-w-0 xl:grid-cols-2" data-doctor={doctorId}>
              <div className="xl:col-span-2"><ScheduleCard doctorId={doctorId} roles={roles} /></div>
              <LeaveCard doctorId={doctorId} roles={roles} />
              <SittingCancelCard doctorId={doctorId} roles={roles} />
            </div>
          ) : (
            <Card className="p-6"><EmptyState title={t("noDoctor")} text={t("noDoctorText")} icon={<Stethoscope className="size-5" />} /></Card>
          )}
        </>
      ) : (
        <ClosuresCard roles={roles} />
      )}

      <Card className="flex items-start gap-3 p-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[#EEF1F5] text-[#475467]"><CircleSlash className="size-4" aria-hidden /></span>
        <div className="text-[13px]" data-testid="doctors-not-available">
          <p className="font-bold text-navy-900">{t("notAvailable.title")}</p>
          <p className="text-ink-2">{t("notAvailable.items")}</p>
          <p className="text-muted">{t("notAvailable.note")}</p>
        </div>
      </Card>
    </div>
  );
}
