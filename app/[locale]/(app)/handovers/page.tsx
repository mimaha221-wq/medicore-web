import { navTitle } from "@/lib/server/meta";
import { setRequestLocale } from "next-intl/server";
import { HandoversScreen } from "@/components/handovers/HandoversScreen";
import { requireSession } from "@/lib/server/auth";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) { return navTitle(params, "handovers"); }

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const s = await requireSession(locale);
  // Only the roles and staff id reach the browser (the staff id is already shown in the top bar);
  // the backend checks the role and the claim on every call.
  return <HandoversScreen roles={s.roles} staffId={s.staffId} />;
}
