import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ShieldCheck } from "lucide-react";
import { devSignInEnabled } from "@/lib/server/config";
import { currentSession } from "@/lib/server/session";
import { LogoMark } from "@/components/brand/Logo";
import { DoctorIllustration } from "@/components/brand/DoctorIllustration";
import { SignInForm } from "@/components/pages/SignInForm";
import { Alert } from "@/components/ui/Feedback";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const t = await getTranslations({ locale: (await params).locale, namespace: "signIn" });
  return { title: t("pageTitle") };
}

export default async function SignInPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ expired?: string }> }) {
  const { locale } = await params;
  const expired = (await searchParams).expired === "1";
  setRequestLocale(locale);
  const s = await currentSession().catch(() => null);
  if (s && s.expiresAt * 1000 > Date.now()) redirect(`/${locale}/dashboard`);
  const t = await getTranslations("signIn");
  const ta = await getTranslations("app");
  const enabled = devSignInEnabled();
  return (
    <div className="min-h-dvh grid lg:grid-cols-[1fr_1.1fr]">
      <div className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-navy-900 via-navy-800 to-navy-700 p-12 text-white">
        <div className="flex items-center gap-3"><LogoMark size={40} /><span className="ltr-text text-[20px] font-extrabold">MediCore AI</span></div>
        <div className="mx-auto"><DoctorIllustration height={340} flip={locale === "ur"} label={ta("doctorIllustration")} /></div>
        <p className="flex items-center gap-2 text-[13px] text-white/70"><ShieldCheck className="size-4 text-sky-400" aria-hidden />{t("secure")}</p>
      </div>
      <main className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-[440px]">
          <div className="lg:hidden flex items-center gap-3 mb-8"><LogoMark /><span className="ltr-text text-[18px] font-extrabold text-navy-900">MediCore AI</span></div>
          <span className="inline-flex rounded-full bg-[#FFF1D6] px-3 py-1 text-[12px] font-bold text-[#8A5300]">{t("devBadge")}</span>
          <h1 className="title-font mt-4 text-[28px] font-extrabold tracking-[-0.6px] text-navy-900">{t("title")}</h1>
          <p className="mt-1.5 text-[14.5px] text-muted">{t("subtitle")}</p>
          {expired && <Alert tone="info" className="mt-5">{t("expired")}</Alert>}
          <div className="mt-7">
            {enabled ? <SignInForm locale={locale} /> : <Alert tone="warn">{t("devOff")}</Alert>}
          </div>
        </div>
      </main>
    </div>
  );
}
