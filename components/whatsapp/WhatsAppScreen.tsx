"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Lock, Info } from "lucide-react";
import { PageHeader } from "@/components/ui/Card";
import { visibleTabs, type Tab } from "@/lib/whatsapp/logic";
import type { Role } from "@/lib/shared/roles";
import { cn } from "@/lib/ui/cn";
import { OverviewTab } from "./OverviewTab";
import { UnsentTab } from "./UnsentTab";
import { WordingTab } from "./WordingTab";
import { TemplatesTab } from "./TemplatesTab";
import { RemindersTab } from "./RemindersTab";
import { AlertsTab } from "./AlertsTab";

export function WhatsAppScreen({ roles }: { roles: Role[] }) {
  const t = useTranslations("whatsapp");
  const tabs = visibleTabs(roles);
  const [tab, setTab] = useState<Tab>(tabs[0]);

  // ?tab=… opens a section directly (only one the role may see).
  useEffect(() => {
    const want = new URLSearchParams(window.location.search).get("tab");
    if (want && (tabs as string[]).includes(want)) setTab(want as Tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function choose(k: Tab) {
    setTab(k);
    const u = new URL(window.location.href);
    u.searchParams.set("tab", k);
    window.history.replaceState(null, "", u.toString());
  }

  return (
    <div>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <div role="note" className="mb-5 flex items-start gap-2.5 rounded-[12px] border border-[#F7DFAE] bg-[#FFF8EB] px-3.5 py-3 text-[13.5px] font-medium text-[#8A5300]">
        <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />{t("lockBanner")}
      </div>
      <div role="tablist" aria-label={t("tabs.label")} className="mb-5 flex max-w-full gap-1 overflow-x-auto border-b border-line">
        {tabs.map((k) => (
          <button key={k} id={`tab-${k}`} role="tab" type="button" aria-selected={tab === k} aria-controls={`panel-${k}`}
            onClick={() => choose(k)}
            className={cn("-mb-px h-11 shrink-0 whitespace-nowrap border-b-2 px-3.5 text-[14px] font-semibold transition-colors",
              tab === k ? "border-blue-600 text-blue-600" : "border-transparent text-ink-2 hover:text-navy-900")}>
            {t(`tabs.${k}`)}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "overview" && <OverviewTab roles={roles} />}
        {tab === "unsent" && <UnsentTab roles={roles} />}
        {tab === "wording" && <WordingTab roles={roles} />}
        {tab === "templates" && <TemplatesTab roles={roles} />}
        {tab === "reminders" && <RemindersTab roles={roles} />}
        {tab === "alerts" && <AlertsTab roles={roles} />}
      </div>
      <aside className="mt-6 rounded-[14px] border border-line bg-white p-4 text-[13px] text-muted">
        <p className="mb-1.5 flex items-center gap-1.5 font-bold text-navy-900"><Info className="size-4" aria-hidden />{t("notAvailable.title")}</p>
        <ul className="list-disc space-y-1 ps-5">
          <li>{t("notAvailable.conversations")}</li>
          <li>{t("notAvailable.history")}</li>
          <li>{t("notAvailable.audit")}</li>
        </ul>
      </aside>
    </div>
  );
}
