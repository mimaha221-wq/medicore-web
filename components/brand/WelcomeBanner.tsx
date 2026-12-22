import type { ReactNode } from "react";
import { CalendarDays } from "lucide-react";
import { DoctorIllustration } from "./DoctorIllustration";

export function WelcomeBanner({ dateLine, title, text, meta, actions, chips, rtl, doctorLabel }: {
  dateLine: ReactNode; title: ReactNode; text: ReactNode; meta?: ReactNode;
  actions?: ReactNode; chips?: ReactNode; rtl: boolean; doctorLabel: string;
}) {
  return (
    <section className="relative overflow-hidden rounded-[20px] border border-blue-100 bg-gradient-to-br from-[#F2F7FF] via-[#EAF2FE] to-[#DCEBFD] flex flex-wrap items-end justify-between gap-2 min-h-[236px]">
      <div aria-hidden className="pointer-events-none absolute -top-24 end-48 size-72 rounded-full bg-white/50 blur-2xl" />
      <div className="relative flex-[1_1_380px] self-center flex flex-col gap-3 px-6 py-7 sm:px-8">
        <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#1D5FC4]">
          <CalendarDays className="size-4" aria-hidden />{dateLine}
        </span>
        <h1 className="title-font text-[30px] sm:text-[34px] font-extrabold tracking-[-0.8px] text-navy-900 leading-tight">{title}</h1>
        <p className="text-[15px] leading-relaxed text-ink-2 max-w-[560px]">{text}</p>
        {actions && <div className="flex flex-wrap gap-2.5">{actions}</div>}
        {chips && <div className="flex flex-wrap gap-2 mt-1">{chips}</div>}
        {meta && <span className="text-[12px] text-muted">{meta}</span>}
      </div>
      <div className="relative flex-[0_1_320px] hidden sm:flex justify-center self-end">
        <DoctorIllustration height={240} flip={rtl} label={doctorLabel} />
      </div>
    </section>
  );
}
