import { setRequestLocale } from "next-intl/server";
import { AppShell } from "@/components/shell/AppShell";
import { requireSession } from "@/lib/server/auth";
import { hospitalDisplayName } from "@/lib/server/config";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const s = await requireSession(locale);
  const name = hospitalDisplayName();
  // Only non-secret facts reach the browser: never the token.
  return (
    <AppShell staffId={s.staffId} roles={s.roles} hospitalName={locale === "ur" ? name.ur : name.en}>
      {children}
    </AppShell>
  );
}
