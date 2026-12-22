import { getTranslations } from "next-intl/server";

// The browser tab title in the page's own language (F7; titles were English only).
export async function navTitle(params: Promise<{ locale: string }>, key: string) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "nav" });
  return { title: t(key) };
}
