import { navTitle } from "@/lib/server/meta";
import { setRequestLocale } from "next-intl/server";
import { WhatsAppScreen } from "@/components/whatsapp/WhatsAppScreen";
import { requireSession } from "@/lib/server/auth";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) { return navTitle(params, "whatsapp"); }

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const s = await requireSession(locale);
  // Only the roles reach the browser; the backend checks the role on every call.
  return <WhatsAppScreen roles={s.roles} />;
}
