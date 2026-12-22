import { navTitle } from "@/lib/server/meta";
import { setRequestLocale } from "next-intl/server";
import { SectionPlaceholder } from "@/components/pages/SectionPlaceholder";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) { return navTitle(params, "reports"); }

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return <SectionPlaceholder section="reports" />;
}
