import type { ReactNode } from "react";

export function KpiCard({ label, value, icon, note, accent = "blue" }:
  { label: ReactNode; value: ReactNode; icon: ReactNode; note?: ReactNode; accent?: "blue" | "amber" | "teal" }) {
  const tint = { blue: "bg-ice text-blue-600", amber: "bg-[#FFF1D6] text-[#8A5300]", teal: "bg-[#E1F3F7] text-[#0B6577]" }[accent];
  return (
    <div className="rounded-[16px] border border-line bg-white p-5 shadow-card">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-semibold text-muted">{label}</span>
        <span className={`grid size-9 place-items-center rounded-[10px] ${tint}`}>{icon}</span>
      </div>
      <p className="mt-3 text-[30px] font-extrabold tracking-[-1px] text-navy-900 ltr-text tabular inline-block">{value}</p>
      {note && <p className="mt-1 text-[12px] text-muted">{note}</p>}
    </div>
  );
}
