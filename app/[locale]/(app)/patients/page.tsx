import { navTitle } from "@/lib/server/meta";
import { Suspense } from "react";
import { setRequestLocale } from "next-intl/server";
import { PatientsScreen } from "@/components/patients/PatientsScreen";
import { requireSession } from "@/lib/server/auth";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) { return navTitle(params, "patients"); }

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const s = await requireSession(locale);
  // Only the roles reach the browser (never the token).
  return <Suspense><PatientsScreen roles={s.roles} /></Suspense>;
}
