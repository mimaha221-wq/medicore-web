import { navTitle } from "@/lib/server/meta";
import { setRequestLocale } from "next-intl/server";
import { SettingsScreen } from "@/components/settings/SettingsScreen";
import { requireSession } from "@/lib/server/auth";
import { enableSwitchesAllowed } from "@/lib/server/config";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) { return navTitle(params, "settings"); }

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const s = await requireSession(locale);
  // Only roles, the staff id and the session end time reach the browser (never the token).
  // lockOn = the server's enable-switch lock is active (MEDICORE_WEB_ALLOW_ENABLE_SWITCHES is not "true").
  return <SettingsScreen roles={s.roles} staffId={s.staffId} expiresAt={s.expiresAt} lockOn={!enableSwitchesAllowed()} />;
}
