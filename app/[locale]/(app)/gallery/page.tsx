import { navTitle } from "@/lib/server/meta";
import { setRequestLocale } from "next-intl/server";
import { Gallery } from "@/components/pages/Gallery";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) { return navTitle(params, "gallery"); }
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return <Gallery />;
}
