"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { WifiOff } from "lucide-react";

// Shown while the browser reports no network. It only informs: nothing is queued
// or retried in the background, so no change is sent later without the person knowing.
export function OfflineBanner() {
  const t = useTranslations("app");
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);
  if (!offline) return null;
  return (
    <div role="status" data-testid="offline-banner"
      className="mb-4 flex items-start gap-2.5 rounded-[12px] border border-[#F3B8B2] bg-[#FEF3F2] px-3.5 py-3 text-[13.5px] font-medium text-[#7A271A]">
      <WifiOff className="mt-0.5 size-4 shrink-0" aria-hidden />{t("offline")}
    </div>
  );
}
