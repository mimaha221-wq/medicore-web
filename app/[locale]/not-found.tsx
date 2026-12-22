import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LogoMark } from "@/components/brand/Logo";

export default async function NotFound() {
  const t = await getTranslations("errors");
  return (
    <main className="min-h-dvh grid place-items-center px-6 text-center">
      <div className="flex flex-col items-center gap-3">
        <LogoMark size={44} />
        <h1 className="title-font text-[24px] font-extrabold text-navy-900">{t("notFoundTitle")}</h1>
        <p className="text-muted">{t("notFoundText")}</p>
        <Link href="/" className="mt-2 inline-flex h-11 items-center rounded-[10px] bg-blue-600 px-4 font-semibold text-white">{t("backHome")}</Link>
      </div>
    </main>
  );
}
