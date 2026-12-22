import { navTitle } from "@/lib/server/meta";
import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CalendarCheck, Headset } from "lucide-react";
import { WelcomeBanner } from "@/components/brand/WelcomeBanner";
import { DashboardScreen } from "@/components/dashboard/DashboardScreen";
import { requireSession } from "@/lib/server/auth";
import { topRole } from "@/lib/shared/roles";
import { formatLongDate, greetingKey } from "@/lib/ui/format";
import type { Locale } from "@/i18n/routing";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) { return navTitle(params, "dashboard"); }

export default async function DashboardPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const s = await requireSession(locale);
  const t = await getTranslations();
  const now = new Date();
  const btn = "inline-flex h-11 items-center gap-2 rounded-[10px] px-4 text-[14px] font-semibold";
  return (
    <div className="flex flex-col gap-6">
      <WelcomeBanner
        rtl={locale === "ur"}
        doctorLabel={t("app.doctorIllustration")}
        dateLine={formatLongDate(now, locale)}
        title={t(`dashboard.${greetingKey(now)}`)}
        text={t("dashboard.bannerText")}
        actions={<>
          <Link href={`/${locale}/appointments`} className={`${btn} bg-blue-600 text-white hover:bg-blue-700`}><CalendarCheck className="size-4" aria-hidden />{t("nav.appointments")}</Link>
          <Link href={`/${locale}/handovers`} className={`${btn} bg-white/80 text-blue-600 border border-blue-100 hover:bg-white`}><Headset className="size-4" aria-hidden />{t("nav.handovers")}</Link>
        </>}
        meta={<>{t("topbar.signedInAs")} <span className="ltr-text">{s.staffId}</span> · {t(`roles.${topRole(s.roles)}`)}</>}
      />
      <DashboardScreen roles={s.roles} />
    </div>
  );
}
