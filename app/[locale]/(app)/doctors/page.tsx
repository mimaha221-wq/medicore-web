import { navTitle } from "@/lib/server/meta";
import { Suspense } from "react";
import { setRequestLocale } from "next-intl/server";
import { DoctorsScreen } from "@/components/doctors/DoctorsScreen";
import { requireSession } from "@/lib/server/auth";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) { return navTitle(params, "doctors"); }

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const s = await requireSession(locale);
  // Only the roles reach the browser (to hide what a role cannot do); the backend checks every call.
  return <Suspense><DoctorsScreen roles={s.roles} /></Suspense>;
}
