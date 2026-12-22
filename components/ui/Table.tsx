import type { ReactNode } from "react";
import { ScrollRegion } from "./ScrollRegion";

export function Table({ caption, label, head, children }: { caption?: ReactNode; label: string; head: ReactNode[]; children: ReactNode }) {
  return (
    <ScrollRegion label={label}>
      <table className="w-full text-[14px]">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr className="border-b border-line">
            {head.map((h, i) => (
              <th key={i} scope="col" className="px-5 py-3 text-start text-[12px] font-semibold uppercase tracking-[.4px] text-muted whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </ScrollRegion>
  );
}
export function Td({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <td className={`px-5 py-3.5 align-middle ${className}`}>{children}</td>;
}
