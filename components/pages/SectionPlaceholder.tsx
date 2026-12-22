import { getTranslations } from "next-intl/server";
import { Construction, CircleSlash } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/Card";
import { SECTION_INFO } from "@/lib/ui/nav";

export async function SectionPlaceholder({ section }: { section: keyof typeof SECTION_INFO }) {
  const t = await getTranslations();
  const info = SECTION_INFO[section];
  return (
    <>
      <PageHeader title={t(`nav.${section}`)} />
      <Card className="p-8">
        {info.step ? (
          <div className="flex flex-col items-center text-center gap-3">
            <span className="grid size-14 place-items-center rounded-full bg-ice text-blue-600"><Construction className="size-6" aria-hidden /></span>
            <p className="text-[16px] font-bold text-navy-900">{info.step === "later" ? t("placeholder.buildsLater") : t("placeholder.buildsIn", { step: info.step })}</p>
            <div className="mt-2 w-full max-w-xl text-start">
              <p className="text-[12px] font-semibold uppercase tracking-[.5px] text-muted mb-2">{t("placeholder.uses")}</p>
              <ul className="rounded-[12px] border border-line divide-y divide-line">
                {info.routes.map((r) => <li key={r} dir="ltr" className="px-4 py-2.5 font-mono text-[12.5px] text-ink-2 text-left">{r}</li>)}
              </ul>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center gap-3">
            <span className="grid size-14 place-items-center rounded-full bg-[#EEF1F5] text-[#475467]"><CircleSlash className="size-6" aria-hidden /></span>
            <p className="text-[16px] font-bold text-navy-900">{t("placeholder.notAvailable")}</p>
            <p className="max-w-md text-[14px] text-muted">{t("placeholder.noApi")}</p>
          </div>
        )}
      </Card>
    </>
  );
}
