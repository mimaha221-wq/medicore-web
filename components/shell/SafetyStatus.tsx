"use client";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ShieldCheck, Lock } from "lucide-react";
import { api, SESSION } from "@/lib/api/client";
import { unwrap } from "@/lib/api/errors";

// Shows the real state of the live switches (read-only). The backend lets
// only supervisors and admins read them, so receptionists see a note instead.
export function SafetyStatus({ canRead }: { canRead: boolean }) {
  const t = useTranslations("safety");
  const sending = useQuery({
    queryKey: ["whatsapp", "sending"], enabled: canRead, refetchInterval: 30_000,
    queryFn: async () => unwrap(await api.GET("/api/v1/hospitals/{hospital_id}/whatsapp/sending", { params: { path: SESSION } })),
  });
  const reminders = useQuery({
    queryKey: ["whatsapp", "reminders"], enabled: canRead, refetchInterval: 30_000,
    queryFn: async () => unwrap(await api.GET("/api/v1/hospitals/{hospital_id}/whatsapp/reminders", { params: { path: SESSION } })),
  });
  const row = (label: string, on: boolean | undefined) => (
    <li className="flex items-center justify-between gap-2">
      <span>{label}</span>
      {on === undefined ? <span className="skeleton h-3 w-8 opacity-30" /> : (
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${on ? "bg-[#E3F5EC] text-[#067647]" : "bg-white/10 text-white/80"}`}>
          <span className={`size-1.5 rounded-full ${on ? "bg-[#12B76A]" : "bg-white/50"}`} />{on ? t("on") : t("off")}
        </span>
      )}
    </li>
  );
  return (
    <div className="rounded-[14px] bg-white/[.06] border border-white/10 p-3.5 text-[12.5px] text-white/80">
      <p className="flex items-center gap-1.5 font-bold text-white mb-2"><ShieldCheck className="size-4 text-sky-400" aria-hidden />{t("title")}</p>
      {!canRead ? <p>{t("supervisorOnly")}</p>
        : sending.isError || reminders.isError ? <p>{t("unavailable")}</p>
        : <ul className="space-y-1.5">{row(t("sending"), sending.data?.enabled)}{row(t("reminders"), reminders.data?.enabled)}</ul>}
      <p className="mt-2.5 flex items-start gap-1.5 text-[11.5px] text-white/60"><Lock className="size-3 mt-0.5 shrink-0" aria-hidden />{t("lockedNote")}</p>
    </div>
  );
}
