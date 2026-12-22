"use client";
import { useTranslations } from "next-intl";
import { Lock } from "lucide-react";
import { PageHeader } from "@/components/ui/Card";
import { SettingsCard as HandoverSettingsCard } from "@/components/handovers/SettingsCard";
import { visibleSections } from "@/lib/settings/logic";
import type { Role } from "@/lib/shared/roles";
import { BookingRulesCard } from "./BookingRulesCard";
import { AccessCard, NotAvailableCard, RegionCard, SystemCard, WhatsAppSettingsCard } from "./StatusCards";

export function SettingsScreen({ roles, staffId, expiresAt, lockOn }: { roles: Role[]; staffId: string; expiresAt: number; lockOn: boolean }) {
  const t = useTranslations("settings");
  const sections = visibleSections(roles);
  const has = (k: string) => (sections as string[]).includes(k);
  return (
    <div>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <div role="note" className="mb-5 flex items-start gap-2.5 rounded-[12px] border border-[#F7DFAE] bg-[#FFF8EB] px-3.5 py-3 text-[13.5px] font-medium text-[#8A5300]">
        <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />{t("lockBanner")}
      </div>
      <div className="grid gap-6 lg:grid-cols-[210px_minmax(0,1fr)]">
        <nav aria-label={t("sectionsLabel")} className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <ul className="flex max-w-full gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible" data-testid="settings-nav">
            {sections.map((k) => (
              <li key={k} className="shrink-0">
                <a href={`#${k}`} className="block whitespace-nowrap rounded-[10px] px-3 py-2 text-[13.5px] font-semibold text-ink-2 hover:bg-ice hover:text-navy-900 border border-line bg-white lg:border-transparent lg:bg-transparent">
                  {t(`sections.${k}`)}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex min-w-0 flex-col gap-6">
          {has("booking") && <BookingRulesCard roles={roles} />}
          {has("handovers") && <div id="handovers" className="scroll-mt-24"><HandoverSettingsCard roles={roles} /></div>}
          {has("whatsapp") && <WhatsAppSettingsCard />}
          {has("access") && <AccessCard roles={roles} staffId={staffId} expiresAt={expiresAt} />}
          {has("region") && <RegionCard />}
          {has("system") && <SystemCard roles={roles} lockOn={lockOn} />}
          {has("notAvailable") && <NotAvailableCard />}
        </div>
      </div>
    </div>
  );
}
